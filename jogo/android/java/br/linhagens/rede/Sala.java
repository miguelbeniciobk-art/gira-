package br.linhagens.rede;

import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Porta de entrada única da sala: código, um convidado só, limite de tentativas. Vale para Wi-Fi e Bluetooth. */
final class Sala {
    interface Ouvinte { void entrou(); void recebeu(String t); void saiu(); }
    static final int MAX_PEDIDO = 8192, ERROS_POR_ORIGEM = 5, ERROS_TOTAL = 30, MSG_POR_SEGUNDO = 40;
    static final long CASTIGO = 60000, JANELA_TOTAL = 300000;
    private static final Pattern OLA = Pattern.compile("SALA (\\d{4}) ([0-9a-f]{32})");
    final String codigo;
    private final Ouvinte ouvinte;
    private final Map<String, long[]> erros = new HashMap<String, long[]>();
    private int total; private long inicioTotal;
    private String ficha; private Elo atual; private boolean fechada;

    Sala(Ouvinte o) { ouvinte = o; codigo = String.format(java.util.Locale.ROOT, "%04d", new SecureRandom().nextInt(10000)); }

    /** null = entrou. Senão, o motivo da recusa. */
    synchronized String entra(String linha, String origem, Elo elo) {
        long agora = System.nanoTime() / 1000000L;
        if (fechada) return "fechada";
        if (agora - inicioTotal > JANELA_TOTAL) { total = 0; inicioTotal = agora; }
        if (erros.size() > 200) erros.clear();
        long[] e = erros.get(origem);
        if (e != null && agora - e[1] > CASTIGO) { erros.remove(origem); e = null; }
        Matcher m = OLA.matcher(linha == null ? "" : linha); boolean certo = m.matches() && m.group(1).equals(codigo);
        boolean volta = certo && ficha != null && ficha.equals(m.group(2)); // o convidado que caiu entra mesmo durante o castigo
        if (!volta && (total >= ERROS_TOTAL || (e != null && e[0] >= ERROS_POR_ORIGEM))) return "espera";
        if (!certo) {
            if (e == null) { e = new long[2]; erros.put(origem, e); }
            e[0]++; e[1] = agora; total++;
            return "codigo";
        }
        if (ficha != null && !ficha.equals(m.group(2))) return "cheia";
        ficha = m.group(2);
        Elo velho = atual; atual = elo;
        if (velho != null) { velho.fecha(); ouvinte.saiu(); }
        elo.manda("OK"); ouvinte.entrou();
        return null;
    }
    synchronized void recebe(Elo elo, String t) { if (elo == atual) ouvinte.recebeu(t); }
    synchronized void saiu(Elo elo) { if (elo == atual) { atual = null; ouvinte.saiu(); } }
    synchronized void manda(String t) { if (atual != null) atual.manda(t); }
    synchronized void derruba() { if (atual != null) atual.fecha(); }
    /** O convidado foi embora de vez: libera a vaga. */
    synchronized void libera() { ficha = null; derruba(); }
    synchronized void fecha() { fechada = true; if (atual != null) { atual.fecha(); atual = null; } }

    /** Contador de mensagens por segundo de uma conexão. */
    static final class Ritmo {
        private long s; private int n;
        boolean ok() { long a = System.nanoTime() / 1000000000L; if (a != s) { s = a; n = 0; } return ++n <= MSG_POR_SEGUNDO; }
    }
}
