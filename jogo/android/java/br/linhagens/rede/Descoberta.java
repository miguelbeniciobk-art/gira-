package br.linhagens.rede;

import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.Inet4Address;
import java.net.SocketTimeoutException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Acha salas na mesma rede por UDP. A resposta traz porta e nome do aparelho, nunca o código. */
final class Descoberta extends Thread {
    static final int PORTA = 48022;
    private static final String PERGUNTA = "LINHAGENS21 QUEM";
    private static final Pattern RESPOSTA = Pattern.compile("LINHAGENS21 SALA (\\d{1,5}) (.{1,60})");
    private final DatagramSocket s; private final byte[] resposta;

    Descoberta(int portaSala, String nome) throws IOException {
        super("descoberta"); setDaemon(true); resposta = ("LINHAGENS21 SALA " + portaSala + " " + Texto.nome(nome)).getBytes(Quadros.UTF8);
        s = new DatagramSocket(null); s.setReuseAddress(true); s.setBroadcast(true); s.bind(new InetSocketAddress(PORTA)); start();
    }
    void fecha() { s.close(); }
    @Override public void run() {
        byte[] b = new byte[64]; long seg = 0; int n = 0;
        while (!s.isClosed()) try {
            DatagramPacket p = new DatagramPacket(b, b.length); s.receive(p);
            long a = System.nanoTime() / 1000000000L; if (a != seg) { seg = a; n = 0; }
            if (++n <= 20 && PERGUNTA.equals(new String(p.getData(), 0, p.getLength(), Quadros.UTF8))) s.send(new DatagramPacket(resposta, resposta.length, p.getSocketAddress()));
        } catch (IOException e) { if (!s.isClosed()) try { Thread.sleep(200); } catch (InterruptedException f) { return; } }
    }

    interface Achou { void sala(String ip, int porta, String nome); }
    /** Pergunta 3 vezes em cerca de 3 s. */
    static void procura(Achou achou) {
        DatagramSocket s = null;
        try {
            s = new DatagramSocket(); s.setBroadcast(true); s.setSoTimeout(1000); byte[] q = PERGUNTA.getBytes(Quadros.UTF8), b = new byte[128];
            List<InetAddress> alvos = new ArrayList<InetAddress>(); alvos.add(InetAddress.getByName("255.255.255.255"));
            for (InterfaceAddress a : enderecos()) if (a.getBroadcast() != null) alvos.add(a.getBroadcast());
            for (int v = 0; v < 3; v++) {
                for (InetAddress a : alvos) try { s.send(new DatagramPacket(q, q.length, a, PORTA)); } catch (IOException e) { /* rede sem broadcast */ }
                try {
                    for (int i = 0; i < 30; i++) {
                        DatagramPacket p = new DatagramPacket(b, b.length); s.receive(p);
                        Matcher m = RESPOSTA.matcher(new String(p.getData(), 0, p.getLength(), Quadros.UTF8));
                        if (m.matches()) { int porta = Integer.parseInt(m.group(1)); if (porta > 0 && porta < 65536) achou.sala(p.getAddress().getHostAddress(), porta, Texto.nome(m.group(2))); }
                    }
                } catch (SocketTimeoutException e) { /* próxima rodada */ }
            }
        } catch (IOException e) { /* sem rede */ } finally { if (s != null) s.close(); }
    }
    private static List<InterfaceAddress> enderecos() {
        List<InterfaceAddress> r = new ArrayList<InterfaceAddress>();
        try {
            for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!i.isUp() || i.isLoopback() || i.getName().startsWith("rmnet") || i.getName().startsWith("tun") || i.getName().startsWith("ccmni")) continue; // dados móveis e VPN não servem
                for (InterfaceAddress a : i.getInterfaceAddresses()) if (a.getAddress() instanceof Inet4Address) r.add(a);
            }
        } catch (IOException e) { /* sem rede */ }
        return r;
    }
    static List<String> ips() { List<String> r = new ArrayList<String>(); for (InterfaceAddress a : enderecos()) r.add(a.getAddress().getHostAddress()); return r; }
}
