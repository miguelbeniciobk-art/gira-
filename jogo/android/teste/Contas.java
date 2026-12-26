package br.linhagens;

/** Confere Angulos refazendo a matriz de rotação do W3C (Z-X'-Y''). */
public class Contas {
    public static void main(String[] x) {
        double pior = 0;
        for (int a = 0; a < 360; a += 17) for (int b = -175; b < 180; b += 13) for (int g = -85; g < 90; g += 11) {
            double A = Math.toRadians(a), B = Math.toRadians(b), G = Math.toRadians(g), cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B), cG = Math.cos(G), sG = Math.sin(G);
            float[] m = { (float) (cA * cG - sA * sB * sG), (float) (-cB * sA), (float) (cG * sA * sB + cA * sG), (float) (cG * sA + cA * sB * sG), (float) (cA * cB), (float) (sA * sG - cA * cG * sB), (float) (-cB * sG), (float) sB, (float) (cB * cG) };
            double[] r = Angulos.de(m); pior = Math.max(pior, Math.max(Math.abs(r[1] - b), Math.max(Math.abs(r[2] - g), Math.min(Math.abs(r[0] - a), 360 - Math.abs(r[0] - a)))));
        }
        System.out.println(pior < 0.5 ? "certo" : "erro de " + pior);
    }
}
