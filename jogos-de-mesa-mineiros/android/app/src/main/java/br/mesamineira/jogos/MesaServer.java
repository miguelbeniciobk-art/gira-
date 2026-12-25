package br.mesamineira.jogos;

import fi.iki.elonen.NanoHTTPD;
import fi.iki.elonen.NanoWSD;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * A mesa dentro do celular: entrega o jogo pelo navegador e repassa mensagens entre
 * o dono e os convidados. Mesmo protocolo de server/relay.mjs. Não conhece as regras.
 */
public class MesaServer extends NanoWSD {

    /** Arquivos do app. No Android vêm dos assets do APK. */
    public interface Files {
        InputStream open(String path) throws IOException;
    }

    private static final int MAX_GUESTS = 8;
    private static final int MAX_MESSAGE = 64 * 1024;
    private static final int PING_SECONDS = 4;
    private static final long SILENCE_MS = 13_000;

    private final Files files;
    private final String key;
    private final List<String> ips;
    private final Map<String, Peer> guests = new ConcurrentHashMap<>();
    private final AtomicInteger nextId = new AtomicInteger(1);
    private final ScheduledExecutorService heartbeat = Executors.newSingleThreadScheduledExecutor();
    private volatile Peer host;

    public MesaServer(int port, String key, List<String> ips, Files files) {
        super(port);
        this.key = key;
        this.ips = ips;
        this.files = files;
    }

    public void open() throws IOException {
        start(0, false); // sem limite de silêncio na conexão: quem cuida é o ping
        heartbeat.scheduleWithFixedDelay(this::checkPeers, PING_SECONDS, PING_SECONDS, TimeUnit.SECONDS);
    }

    public void shutdown() {
        heartbeat.shutdownNow();
        stop();
    }

    private void checkPeers() {
        Peer h = host;
        if (h != null) h.check();
        for (Peer guest : guests.values()) guest.check();
    }

    @Override
    protected Response serveHttp(IHTTPSession session) {
        String path = session.getUri();
        try {
            if (path.equals("/mesa.json")) {
                JSONObject info = new JSONObject();
                info.put("mesa", true).put("open", host != null).put("ips", new JSONArray(ips)).put("port", getListeningPort());
                Response res = newFixedLengthResponse(Response.Status.OK, "application/json", info.toString());
                res.addHeader("Cache-Control", "no-store");
                return res;
            }
            if (path.contains("..")) throw new IOException("caminho inválido");
            String file = path.equals("/") ? "index.html" : path.substring(1);
            return newChunkedResponse(Response.Status.OK, mime(file), files.open(file));
        } catch (IOException | JSONException e) {
            return newFixedLengthResponse(Response.Status.NOT_FOUND, "text/plain; charset=utf-8", "Não encontrado");
        }
    }

    private static String mime(String file) {
        switch (file.substring(file.lastIndexOf('.') + 1)) {
            case "html": return "text/html; charset=utf-8";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "webmanifest": return "application/manifest+json";
            default: return "application/octet-stream";
        }
    }

    @Override
    protected WebSocket openWebSocket(IHTTPSession handshake) {
        Map<String, List<String>> q = handshake.getParameters();
        boolean asHost = "host".equals(first(q, "role"));
        return new Peer(handshake, asHost, asHost && key.equals(first(q, "key")));
    }

    private static String first(Map<String, List<String>> q, String name) {
        List<String> v = q.get(name);
        return v == null || v.isEmpty() ? null : v.get(0);
    }

    private void toHost(String from, String event, Object data) {
        Peer h = host;
        if (h == null) return;
        try {
            JSONObject msg = new JSONObject().put("from", from).put("event", event);
            if (data != null) msg.put("data", data);
            h.post(msg.toString());
        } catch (JSONException e) {
            // Só acontece com número inválido vindo do convidado: ignora a mensagem.
        }
    }

    private class Peer extends WebSocket {
        private final boolean asHost;
        private final boolean allowed;
        /** Fila própria: um celular que sumiu do Wi-Fi não segura os outros. */
        private final ExecutorService out = Executors.newSingleThreadExecutor();
        private volatile String id;
        private volatile long lastSeen = System.nanoTime();

        Peer(IHTTPSession handshake, boolean asHost, boolean allowed) {
            super(handshake);
            this.asHost = asHost;
            this.allowed = allowed;
        }

        void post(String text) {
            run(() -> send(text));
        }

        private void run(IoTask task) {
            try {
                out.execute(() -> {
                    try {
                        task.run();
                    } catch (IOException e) {
                        drop();
                    }
                });
            } catch (RejectedExecutionException e) {
                // Conexão já encerrada.
            }
        }

        void check() {
            if (System.nanoTime() - lastSeen > SILENCE_MS * 1_000_000L) drop();
            else run(() -> ping(new byte[] {1}));
        }

        /** Derruba sem esperar resposta do outro lado. */
        private void drop() {
            gone();
            try {
                getHandshakeRequest().getInputStream().close();
            } catch (IOException e) {
                // Já estava fechada.
            }
        }

        /** Fecha com um código que o jogo entende; se o outro lado não responder, derruba. */
        private void reject(int code, String reason) {
            byte[] text = reason.getBytes(StandardCharsets.UTF_8);
            byte[] payload = new byte[text.length + 2];
            payload[0] = (byte) (code >> 8);
            payload[1] = (byte) code;
            System.arraycopy(text, 0, payload, 2, text.length);
            run(() -> sendFrame(new WebSocketFrame(WebSocketFrame.OpCode.Close, true, payload)));
            try {
                heartbeat.schedule(this::drop, 3, TimeUnit.SECONDS);
            } catch (RejectedExecutionException e) {
                drop();
            }
        }

        @Override
        protected void onOpen() {
            if (asHost) {
                if (!allowed) {
                    reject(4003, "mesa ocupada");
                    return;
                }
                Peer previous = host;
                host = this;
                if (previous == null) return;
                previous.reject(4000, "reconectado");
                // O dono voltou por outra conexão e não conhece mais ninguém: todos se reapresentam.
                for (Peer guest : guests.values()) guest.reject(4001, "mesa religada");
                return;
            }
            if (host == null) {
                reject(4004, "sem mesa");
                return;
            }
            if (guests.size() >= MAX_GUESTS) {
                reject(4005, "mesa cheia");
                return;
            }
            id = "c" + nextId.getAndIncrement();
            guests.put(id, this);
            toHost(id, "join", null);
        }

        @Override
        protected void onMessage(WebSocketFrame message) {
            lastSeen = System.nanoTime();
            String text = message.getTextPayload();
            if (text == null || text.length() > MAX_MESSAGE) return;
            try {
                JSONObject msg = new JSONObject(text);
                if (this == host) {
                    String to = msg.getString("to");
                    String data = msg.getJSONObject("data").toString();
                    if (to.equals("*")) for (Peer guest : guests.values()) guest.post(data);
                    else {
                        Peer guest = guests.get(to);
                        if (guest != null) guest.post(data);
                    }
                } else if (id != null) toHost(id, "msg", msg);
            } catch (JSONException e) {
                // Lixo na linha: ignora.
            }
        }

        private void gone() {
            out.shutdown();
            if (this == host) {
                host = null;
                for (Peer guest : guests.values()) guest.reject(4001, "mesa fechada");
            } else if (id != null && guests.remove(id) != null) toHost(id, "leave", null);
        }

        @Override
        protected void onClose(WebSocketFrame.CloseCode code, String reason, boolean initiatedByRemote) {
            gone();
        }

        @Override
        protected void onPong(WebSocketFrame pong) {
            lastSeen = System.nanoTime();
        }

        @Override
        protected void onException(IOException exception) {
            gone();
        }
    }

    private interface IoTask {
        void run() throws IOException;
    }
}
