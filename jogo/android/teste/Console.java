import br.linhagens.rede.Rede;
import java.io.*;

/** Roda a rede do aplicativo no computador. Comandos entram por linhas "nome<TAB>arg..."; eventos saem como JSON. */
public class Console {
    public static void main(final String[] a) throws Exception {
        final PrintStream fora = new PrintStream(new FileOutputStream(FileDescriptor.out), true, "UTF-8");
        Rede r = new Rede(new Rede.Saida() { public synchronized void evento(String j) { fora.println(j); } }, new Rede.Pagina() { public InputStream abre() throws IOException { return new FileInputStream(a[0]); } }, a[1]);
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, "UTF-8")); String l;
        while ((l = in.readLine()) != null) {
            String[] c = l.split("\t", -1);
            switch (c[0]) {
                case "cria": r.cria(Integer.parseInt(c[1])); break;
                case "manda": r.manda(c[1]); break;
                case "derruba": r.derruba(); break;
                case "libera": r.libera(); break;
                case "fechaSala": r.fechaSala(); break;
                case "procura": r.procura(); break;
                case "entra": r.entra(c[1], Integer.parseInt(c[2]), c[3], c[4]); break;
                case "saiDaSala": r.saiDaSala(); break;
                case "fluxo": fluxo(r, Integer.parseInt(c[1])); break;                       // imita o Bluetooth do anfitrião
                case "entraFluxo": entraFluxo(r, Integer.parseInt(c[1]), c[2], c[3]); break; // e o do convidado
                default: fora.println("{\"t\":\"erro\"}");
            }
        }
    }
    static void fluxo(final Rede r, final int porta) throws IOException {
        final java.net.ServerSocket s = new java.net.ServerSocket(porta);
        Thread t = new Thread() { public void run() { while (true) try { final java.net.Socket c = s.accept(); new Thread() { public void run() { try { r.atende(c.getInputStream(), c.getOutputStream(), c, "bt"); } catch (IOException e) { } } }.start(); } catch (IOException e) { return; } } };
        t.setDaemon(true); t.start();
    }
    static void entraFluxo(final Rede r, final int porta, final String cod, final String ficha) {
        final int v = r.novaTentativa();
        Thread t = new Thread() { public void run() { try { java.net.Socket c = new java.net.Socket("127.0.0.1", porta); r.entra(v, c.getInputStream(), c.getOutputStream(), c, cod, ficha); } catch (IOException e) { r.fechou(v); } } };
        t.setDaemon(true); t.start();
    }
}
