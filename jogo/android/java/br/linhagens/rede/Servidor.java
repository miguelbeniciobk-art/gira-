package br.linhagens.rede;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.Semaphore;

/** HTTP mínimo: entrega o jogo em "/" e a conversa em "/ws". Nada mais é servido. */
final class Servidor extends Thread {
    static final int PORTA = 48021, MAX_CABECALHO = 8192, MAX_CONEXOES = 24, POR_IP = 10, ESPERA = 20000, MAX_ENVIO = 180000;
    private final ServerSocket tomada; private final Sala sala; private final Rede.Pagina pagina;
    private final Semaphore vagas = new Semaphore(MAX_CONEXOES);
    private final Map<String, Integer> abertas = new HashMap<String, Integer>(); // conexões por aparelho: um só não toma a sala

    Servidor(Sala sala, Rede.Pagina pagina, int porta) throws IOException {
        super("servidor"); setDaemon(true); this.sala = sala; this.pagina = pagina;
        ServerSocket s = new ServerSocket(); s.setReuseAddress(true);
        try { s.bind(new InetSocketAddress(porta), 16); }
        catch (IOException e) { s.close(); s = new ServerSocket(0, 16); } // porta ocupada: usa outra livre
        tomada = s; start();
    }
    int porta() { return tomada.getLocalPort(); }
    void fecha() { try { tomada.close(); } catch (IOException e) { /* já fechada */ } }

    @Override public void run() {
        while (!tomada.isClosed()) {
            final Socket c;
            try { c = tomada.accept(); } catch (IOException e) { if (tomada.isClosed()) return; continue; }
            if (!vagas.tryAcquire()) { fecha(c); continue; }
            final String ip = c.getInetAddress().getHostAddress();
            if (!conta(ip, 1)) { vagas.release(); fecha(c); continue; }
            Thread t = new Thread("conexao") {
                @Override public void run() { try { atende(c); } catch (Exception e) { /* conexão ruim: só descarta */ } finally { Servidor.fecha(c); conta(ip, -1); vagas.release(); } }
            };
            t.setDaemon(true); t.start();
        }
    }
    private boolean conta(String ip, int n) {
        synchronized (abertas) { Integer v = abertas.get(ip); int x = (v == null ? 0 : v) + n; if (x > POR_IP) return false; if (x <= 0) abertas.remove(ip); else abertas.put(ip, x); return true; }
    }
    private static void fecha(Socket c) { try { c.close(); } catch (IOException e) { /* já fechada */ } }

    private static String linhas(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream(); int fim = 0; long limite = System.nanoTime() + 10000000000L;
        while (fim < 4) {
            int c = in.read();
            if (c < 0 || b.size() >= MAX_CABECALHO || System.nanoTime() > limite) throw new IOException("cabeçalho");
            b.write(c); fim = c == (fim % 2 == 0 ? '\r' : '\n') ? fim + 1 : c == '\r' ? 1 : 0;
        }
        return b.toString("ISO-8859-1");
    }
    private static void responde(OutputStream o, String estado, String corpo) throws IOException {
        byte[] d = corpo.getBytes(Quadros.UTF8);
        o.write(("HTTP/1.1 " + estado + "\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: " + d.length + "\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes("ISO-8859-1"));
        o.write(d); o.flush();
    }

    private void atende(Socket c) throws Exception {
        c.setSoTimeout(8000); c.setTcpNoDelay(true);
        InputStream in = new BufferedInputStream(c.getInputStream()); OutputStream out = c.getOutputStream();
        String[] ls = linhas(in).split("\r\n"), pedido = ls[0].split(" ");
        Map<String, String> h = new HashMap<String, String>();
        for (int i = 1; i < ls.length; i++) { int p = ls[i].indexOf(':'); if (p > 0) h.put(ls[i].substring(0, p).trim().toLowerCase(Locale.ROOT), ls[i].substring(p + 1).trim()); }
        if (pedido.length != 3 || !pedido[0].equals("GET")) { responde(out, "405 Method Not Allowed", "Só GET."); return; }
        String caminho = pedido[1].split("\\?")[0];
        if (caminho.equals("/ws")) { conversa(c, in, out, h); return; }
        if (!caminho.equals("/")) { responde(out, "404 Not Found", "Nada aqui."); return; }
        InputStream p = pagina.abre(); final Socket s = c;
        // A espera do soquete não vale para escrita: sem este vigia, quem não lê a página prenderia a vaga.
        Thread vigia = new Thread("vigia") { @Override public void run() { try { Thread.sleep(MAX_ENVIO); Servidor.fecha(s); } catch (InterruptedException e) { /* página entregue */ } } };
        vigia.setDaemon(true); vigia.start();
        try {
            c.setSoTimeout(60000);
            out.write(("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\nConnection: close\r\n\r\n").getBytes("ISO-8859-1"));
            byte[] b = new byte[16384]; int n; while ((n = p.read(b)) > 0) out.write(b, 0, n);
            out.flush(); c.shutdownOutput();
        } finally { vigia.interrupt(); p.close(); }
    }

    static String aceite(String chave) throws Exception {
        return Texto.base64(MessageDigest.getInstance("SHA-1").digest((chave + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes("ISO-8859-1")));
    }

    private void conversa(final Socket c, InputStream in, OutputStream out, Map<String, String> h) throws Exception {
        String chave = h.get("sec-websocket-key"), up = h.get("upgrade"), origem = h.get("origin");
        if (chave == null || chave.length() > 64 || up == null || !up.equalsIgnoreCase("websocket") || !"13".equals(h.get("sec-websocket-version"))) { responde(out, "400 Bad Request", "WebSocket esperado."); return; }
        // Só a página servida por esta sala, o arquivo aberto do aparelho ou o app (sem Origin) podem conversar.
        if (origem != null && !origem.equals("null") && !origem.equals("file://") && !origem.equals("http://" + h.get("host"))) { responde(out, "403 Forbidden", "Origem recusada."); return; }
        out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + aceite(chave) + "\r\n\r\n").getBytes("ISO-8859-1")); out.flush();
        final DataInputStream d = new DataInputStream(in);
        Carteiro elo = new Carteiro(out, c, true, false);
        try { atendeElo(sala, elo, c.getInetAddress().getHostAddress(), new Leitor() { @Override public String le() throws IOException { return Quadros.leWs(d, c.getOutputStream(), true, Sala.MAX_PEDIDO); } }, new Runnable() { @Override public void run() { try { c.setSoTimeout(ESPERA); } catch (IOException e) { /* segue com o limite curto */ } } }); }
        finally { elo.corta(); }
    }

    interface Leitor { String le() throws IOException; }
    /** Conversa de uma conexão, comum a Wi-Fi e Bluetooth: apresenta-se, depois só repassa texto. */
    static void atendeElo(Sala sala, Elo elo, String origem, Leitor leitor, Runnable aoEntrar) {
        String nao;
        try { nao = sala.entra(leitor.le(), origem, elo); } catch (IOException e) { return; }
        if (nao != null) { elo.manda("NAO " + nao); elo.fecha(); try { Thread.sleep(300); } catch (InterruptedException e) { /* fecha já */ } return; }
        aoEntrar.run(); Sala.Ritmo ritmo = new Sala.Ritmo();
        try { String t; while ((t = leitor.le()) != null && ritmo.ok()) sala.recebe(elo, t); } catch (IOException e) { /* caiu */ }
        finally { sala.saiu(elo); }
    }
}
