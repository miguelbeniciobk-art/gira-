package br.linhagens;

/** Matriz de rotação do Android para alpha, beta e gamma em graus (W3C, ordem Z-X'-Y''). */
final class Angulos {
    private Angulos() { }
    static double[] de(float[] m) {
        double a, b, g;
        if (Math.abs(m[8]) > 1e-6) {
            if (m[8] > 0) { a = Math.atan2(-m[1], m[4]); b = Math.asin(lim(m[7])); g = Math.atan2(-m[6], m[8]); }
            else { a = Math.atan2(m[1], -m[4]); b = -Math.asin(lim(m[7])); b += b >= 0 ? -Math.PI : Math.PI; g = Math.atan2(m[6], -m[8]); }
        } else if (Math.abs(m[6]) > 1e-6) {
            if (m[6] > 0) { a = Math.atan2(-m[1], m[4]); b = Math.asin(lim(m[7])); g = -Math.PI / 2; }
            else { a = Math.atan2(m[1], -m[4]); b = -Math.asin(lim(m[7])); b += b >= 0 ? -Math.PI : Math.PI; g = -Math.PI / 2; }
        } else { a = Math.atan2(m[3], m[0]); b = m[7] > 0 ? Math.PI / 2 : -Math.PI / 2; g = 0; }
        a = Math.toDegrees(a); return new double[] { a < 0 ? a + 360 : a, Math.toDegrees(b), Math.toDegrees(g) };
    }
    private static double lim(double v) { return Math.max(-1, Math.min(1, v)); }
}
