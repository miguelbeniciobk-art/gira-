package br.linhagens.rede;

import java.io.Closeable;
import java.io.DataInputStream;
import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.security.SecureRandom;
import java.util.List;

/** Tudo de rede que não depende do Android. Eventos saem como JSON para a página. */
public final class Rede {
    public interface Saida { void evento(String json); }
    public interface Pagina { InputStream abre() throws IOException; }
    static final int MAX_ESTADO = 600000;
    private final Saida saida; private final Pagina pagina; private final String nome;
    private Sala sala; private Servidor servidor; private Descoberta descoberta; private Carteiro convidado; private int vez;

    public Rede(Saida s, Pagina p, String nome) { saida = s; pagina = p; this.nome = nome; }
    private void ev(String t) { saida.evento("{\"t\":\"" + t + "\"}"); }
    private void recusa(String m) { saida.evento("{\"t\":\"recusado\",\"m\":" + Texto.aspas(m) + "}"); }

    /* ---------- anfitrião ---------- */
    public synchronized void cria(int porta) {
        fechaSala();
        sala = new Sala(new Sala.Ouvinte() {
            @Override public void entrou() { ev("entrou"); }
            @Override public void recebeu(String t) { saida.evento("{\"t\":\"pedido\",\"d\":" + Texto.aspas(t) + "}"); }
            @Override public void saiu() { ev("saiu"); }
        });
        int p = 0;
        try { servidor = new Servidor(sala, pagina, porta); p = servidor.porta(); } catch (IOException e) { /* sem rede: resta o Bluetooth */ }
        if (p > 0) try { descoberta = new Descoberta(p, nome); } catch (IOException e) { /* entra pelo IP */ }
        StringBuilder ips = new StringBuilder(); for (String ip : Descoberta.ips()) ips.append(ips.length() > 0 ? "," : "").append(Texto.aspas(ip));
        saida.evento("{\"t\":\"criada\",\"cod\":\"" + sala.codigo + "\",\"porta\":" + p + ",\"ips\":[" + ips + "]}");
    }
    public void cria() { cria(Servidor.PORTA); }
    public synchronized boolean aberta() { return sala != null; }
    public synchronized void fechaSala() {
        if (descoberta != null) descoberta.fecha(); if (servidor != null) servidor.fecha(); if (sala != null) sala.fecha();
        descoberta = null; servidor = null; sala = null;
    }
    public synchronized void derruba() { if (sala != null) sala.derruba(); }
    public synchronized void libera() { if (sala != null) sala.libera(); }

    /** Atende um convidado por Bluetooth (ou qualquer par de fluxos). Bloqueia até a conversa acabar. */
    public void atende(InputStream in, OutputStream out, final Closeable tomada, String origem) {
        final Sala s; synchronized (this) { s = sala; }
        final Carteiro elo = new Carteiro(out, tomada, false, false);
        if (s == null) { elo.corta(); return; }
        final DataInputStream d = new DataInputStream(new BufferedInputStream(in));
        final boolean[] dentro = { false }; vigia(dentro, elo);
        Servidor.atendeElo(s, elo, origem, new Servidor.Leitor() { @Override public String le() throws IOException { return Quadros.leSimples(d, Sala.MAX_PEDIDO); } }, new Runnable() { @Override public void run() { synchronized (dentro) { dentro[0] = true; dentro.notify(); } } });
        elo.corta();
    }
    /** O fluxo do Bluetooth não tem tempo limite próprio: corta quem não se apresenta em 10 s. */
    private static void vigia(final boolean[] dentro, final Carteiro elo) {
        Thread t = new Thread("vigia") { @Override public void run() { synchronized (dentro) { if (!dentro[0]) try { dentro.wait(10000); } catch (InterruptedException e) { /* confere já */ } if (!dentro[0]) elo.corta(); } } };
        t.setDaemon(true); t.start();
    }

    /* ---------- convidado ---------- */
    public void procura() {
        Thread t = new Thread("procura") { @Override public void run() {
            Descoberta.procura(new Descoberta.Achou() { @Override public void sala(String ip, int porta, String n) { saida.evento("{\"t\":\"achei\",\"ip\":" + Texto.aspas(ip) + ",\"porta\":" + porta + ",\"nome\":" + Texto.aspas(n) + "}"); } }); ev("procurou");
        } };
        t.setDaemon(true); t.start();
    }
    public synchronized void saiDaSala() { vez++; if (convidado != null) convidado.fecha(); convidado = null; }
    /** Número da tentativa: resultados de tentativas antigas são ignorados. */
    public synchronized int novaTentativa() { saiDaSala(); return vez; }
    public synchronized void manda(String t) { if (convidado != null) convidado.manda(t); else if (sala != null) sala.manda(t); }

    public void entra(final String ip, final int porta, final String cod, final String ficha) {
        final int v = novaTentativa();
        Thread t = new Thread("convidado") { @Override public void run() {
            Socket s = new Socket();
            try {
                s.connect(new InetSocketAddress(ip, porta), 6000); s.setTcpNoDelay(true); s.setSoTimeout(Servidor.ESPERA);
                InputStream in = new BufferedInputStream(s.getInputStream()); final OutputStream out = s.getOutputStream();
                byte[] k = new byte[16]; new SecureRandom().nextBytes(k); String chave = Texto.base64(k);
                out.write(("GET /ws HTTP/1.1\r\nHost: " + ip + ":" + porta + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: " + chave + "\r\n\r\n").getBytes("ISO-8859-1")); out.flush();
                String r = cabecalho(in);
                if (!r.startsWith("HTTP/1.1 101") || !r.contains(Servidor.aceite(chave))) throw new IOException("não é uma sala");
                final DataInputStream d = new DataInputStream(in);
                conversa(v, new Carteiro(out, s, true, true), cod, ficha, new Servidor.Leitor() { @Override public String le() throws IOException { return Quadros.leWs(d, out, false, MAX_ESTADO); } });
            } catch (Exception e) { try { s.close(); } catch (IOException f) { /* já fechada */ } fechou(v); }
        } };
        t.setDaemon(true); t.start();
    }
    private static String cabecalho(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder(); while (b.length() < 4096) { int c = in.read(); if (c < 0) break; b.append((char) c); if (b.length() > 3 && b.substring(b.length() - 4).equals("\r\n\r\n")) return b.toString(); } throw new IOException("resposta inválida");
    }
    /** Convidado por Bluetooth, com a conexão já aberta. Bloqueia até acabar. */
    public void entra(int v, InputStream in, OutputStream out, Closeable tomada, String cod, String ficha) {
        final DataInputStream d = new DataInputStream(new BufferedInputStream(in));
        conversa(v, new Carteiro(out, tomada, false, true), cod, ficha, new Servidor.Leitor() { @Override public String le() throws IOException { return Quadros.leSimples(d, MAX_ESTADO); } });
    }
    private void conversa(int v, Carteiro elo, String cod, String ficha, Servidor.Leitor leitor) {
        synchronized (this) { if (v != vez) { elo.corta(); return; } convidado = elo; }
        try {
            elo.manda("SALA " + cod + " " + ficha); String t = leitor.le();
            if (!"OK".equals(t)) { boolean meu; synchronized (this) { meu = v == vez; if (meu) convidado = null; } elo.corta(); if (meu) { if (t != null && t.matches("NAO [a-z]{1,12}")) recusa(t.substring(4)); else ev("fechado"); } return; }
            if (vale(v)) ev("aberto");
            while ((t = leitor.le()) != null) if (vale(v)) saida.evento("{\"t\":\"msg\",\"d\":" + Texto.aspas(t) + "}");
        } catch (IOException e) { /* caiu */ }
        elo.corta(); fechou(v);
    }
    private synchronized boolean vale(int v) { return v == vez; }
    public void fechou(int v) { synchronized (this) { if (v != vez) return; convidado = null; vez++; } ev("fechado"); }
    public synchronized void fecha() { saiDaSala(); fechaSala(); }
    static List<String> ips() { return Descoberta.ips(); }
}
