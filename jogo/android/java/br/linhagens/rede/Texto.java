package br.linhagens.rede;

/** Base64 e JSON mínimos, para não depender da versão do Android. */
public final class Texto {
    private static final String A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    private Texto() { }
    static String base64(byte[] d) {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < d.length; i += 3) {
            int n = (d[i] & 255) << 16 | (i + 1 < d.length ? (d[i + 1] & 255) << 8 : 0) | (i + 2 < d.length ? d[i + 2] & 255 : 0);
            s.append(A.charAt(n >> 18 & 63)).append(A.charAt(n >> 12 & 63)).append(i + 1 < d.length ? A.charAt(n >> 6 & 63) : '=').append(i + 2 < d.length ? A.charAt(n & 63) : '=');
        }
        return s.toString();
    }
    /** Texto entre aspas, seguro dentro de JSON e de JavaScript. */
    public static String aspas(String t) {
        StringBuilder s = new StringBuilder("\"");
        for (int i = 0; i < t.length(); i++) {
            char c = t.charAt(i);
            if (c == '"' || c == '\\') s.append('\\').append(c);
            else if (c < 32 || c == '<' || c == 0x2028 || c == 0x2029 || Character.isSurrogate(c)) s.append(String.format(java.util.Locale.ROOT, "\\u%04x", (int) c));
            else s.append(c);
        }
        return s.append('"').toString();
    }
    /** Nome de aparelho recebido de fora: só letras, números, espaço, ponto e hífen. */
    public static String nome(String t) { String s = (t == null ? "" : t).replaceAll("[^\\p{L}\\p{N} .\\-]", "").trim(); return s.isEmpty() ? "Aparelho" : s.length() > 24 ? s.substring(0, 24) : s; }
}
