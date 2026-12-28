package br.linhagens.rede;

/** Uma conexão de texto já aberta, por Wi-Fi ou Bluetooth. */
public interface Elo {
    void manda(String texto);
    void fecha();
}
