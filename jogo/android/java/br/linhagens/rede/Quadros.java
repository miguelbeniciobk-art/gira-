package br.linhagens.rede;

import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.security.SecureRandom;

/** Leitura e escrita dos quadros WebSocket (RFC 6455) e dos quadros simples do Bluetooth. */
final class Quadros {
    static final Charset UTF8 = Charset.forName("UTF-8");
    private static final SecureRandom ACASO = new SecureRandom();
    private Quadros() { }

    static String texto(byte[] b) throws IOException {
        try {
            return UTF8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(b)).toString();
        } catch (CharacterCodingException e) { throw new IOException("texto inválido"); }
    }

    /** Próxima mensagem de texto, ou null se o outro lado encerrou. Responde pings em saida. */
    static String leWs(DataInputStream in, OutputStream saida, boolean deCliente, int max) throws IOException {
        ByteArrayOutputStream msg = null;
        while (true) {
            int a = in.readUnsignedByte(), b = in.readUnsignedByte(), op = a & 15;
            boolean fim = (a & 128) != 0, mascara = (b & 128) != 0;
            if ((a & 112) != 0 || mascara != deCliente) throw new IOException("quadro inválido");
            long n = b & 127;
            if (op >= 8 && (n > 125 || !fim)) throw new IOException("controle inválido");
            if (n == 126) n = in.readUnsignedShort(); else if (n == 127) n = in.readLong();
            if (n < 0 || n + (msg == null ? 0 : msg.size()) > max) throw new IOException("mensagem grande demais");
            byte[] k = new byte[4];
            if (mascara) in.readFully(k);
            byte[] d = new byte[(int) n];
            in.readFully(d);
            if (mascara) for (int i = 0; i < d.length; i++) d[i] ^= k[i & 3];
            if (op == 8) return null;
            if (op == 9) { escreveWs(saida, 10, d, !deCliente); continue; }
            if (op == 10) continue;
            if (op == 1) { if (msg != null) throw new IOException("sequência inválida"); msg = new ByteArrayOutputStream(); }
            else if (op != 0 || msg == null) throw new IOException("só texto");
            msg.write(d);
            if (fim) return texto(msg.toByteArray());
        }
    }

    static void escreveWs(OutputStream saida, int op, byte[] d, boolean mascara) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream(d.length + 14);
        int m = mascara ? 128 : 0;
        o.write(128 | op);
        if (d.length < 126) o.write(m | d.length);
        else if (d.length < 65536) { o.write(m | 126); o.write(d.length >> 8); o.write(d.length); }
        else { o.write(m | 127); for (int i = 7; i >= 0; i--) o.write((int) ((long) d.length >> (8 * i))); }
        if (mascara) {
            byte[] k = new byte[4]; ACASO.nextBytes(k); o.write(k);
            byte[] c = d.clone(); for (int i = 0; i < c.length; i++) c[i] ^= k[i & 3];
            o.write(c);
        } else o.write(d);
        synchronized (saida) { saida.write(o.toByteArray()); saida.flush(); }
    }

    static String leSimples(DataInputStream in, int max) throws IOException {
        int n = in.readInt();
        if (n < 0 || n > max) throw new IOException("mensagem grande demais");
        byte[] d = new byte[n]; in.readFully(d); return texto(d);
    }

    static void escreveSimples(OutputStream saida, String t) throws IOException {
        byte[] d = t.getBytes(UTF8), o = new byte[d.length + 4];
        for (int i = 0; i < 4; i++) o[i] = (byte) (d.length >> (24 - 8 * i));
        System.arraycopy(d, 0, o, 4, d.length);
        synchronized (saida) { saida.write(o); saida.flush(); }
    }
}
