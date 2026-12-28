package br.linhagens.rede;

import java.io.Closeable;
import java.io.IOException;
import java.io.OutputStream;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.atomic.AtomicBoolean;

/** Envia em uma linha própria, para nunca travar quem chama. Fila cheia derruba a conexão. */
final class Carteiro extends Thread implements Elo {
    private static final String FIM = new String("fim");
    private final ArrayBlockingQueue<String> fila = new ArrayBlockingQueue<String>(64);
    private final OutputStream saida; private final Closeable tomada; private final boolean ws, cliente;
    private final AtomicBoolean fechado = new AtomicBoolean();

    Carteiro(OutputStream saida, Closeable tomada, boolean ws, boolean cliente) {
        super("carteiro"); setDaemon(true);
        this.saida = saida; this.tomada = tomada; this.ws = ws; this.cliente = cliente; start();
    }
    @Override public void manda(String t) { if (!fechado.get() && !fila.offer(t)) corta(); }
    /** Fecha depois de enviar o que já estava na fila. */
    @Override public void fecha() { if (!fila.offer(FIM)) corta(); }
    void corta() { if (fechado.compareAndSet(false, true)) { interrupt(); try { tomada.close(); } catch (IOException e) { /* já fechada */ } } }
    @Override public void run() {
        try {
            while (true) {
                String t = fila.take();
                if (t == FIM) { if (ws) Quadros.escreveWs(saida, 8, new byte[0], cliente); break; }
                if (ws) Quadros.escreveWs(saida, 1, t.getBytes(Quadros.UTF8), cliente); else Quadros.escreveSimples(saida, t);
            }
        } catch (Exception e) { /* conexão perdida: quem lê percebe */ }
        corta();
    }
}
