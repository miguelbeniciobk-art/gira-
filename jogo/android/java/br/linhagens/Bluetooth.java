package br.linhagens;

import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import br.linhagens.rede.Rede;
import br.linhagens.rede.Texto;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Semaphore;

/** Jogo por aproximação: RFCOMM com pareamento. A conversa em si é a mesma do Wi-Fi, em Rede. */
final class Bluetooth {
    private static final UUID SERVICO = UUID.fromString("6f0c1a52-21c4-4d7e-9b1e-21a1f0c7e021");
    private static final String CONNECT = "android.permission.BLUETOOTH_CONNECT", SCAN = "android.permission.BLUETOOTH_SCAN", ADVERTISE = "android.permission.BLUETOOTH_ADVERTISE", LOCAL = "android.permission.ACCESS_FINE_LOCATION", LOCAL2 = "android.permission.ACCESS_COARSE_LOCATION";
    private static final int RECEBER = 1, PROCURAR = 2, LIGAR = 10, VISIVEL = 20;
    private final Tela tela; private final Rede rede; private final BluetoothAdapter ap = BluetoothAdapter.getDefaultAdapter();
    private volatile BluetoothServerSocket porta; private BroadcastReceiver ouvinte;

    Bluetooth(Tela t, Rede r) { tela = t; rede = r; }
    boolean existe() { return ap != null; }
    private void sala(String erro) { tela.avisa(erro == null ? "{\"t\":\"bt\",\"ok\":true}" : "{\"t\":\"bt\",\"ok\":false,\"m\":\"" + erro + "\"}"); }
    private void falha(int pedido, String m) { if (pedido == RECEBER) sala(m); else tela.avisa("{\"t\":\"btErro\",\"m\":\"" + m + "\"}"); }

    /* 1. aparelho, 2. permissão, 3. Bluetooth ligado, 4. ação */
    void recebe() { comeca(RECEBER); }
    void procura() { comeca(PROCURAR); }
    private void comeca(int pedido) {
        if (ap == null) { falha(pedido, "sembt"); return; }
        List<String> faltam = new ArrayList<String>();
        String[] quer = Build.VERSION.SDK_INT >= 31 ? (pedido == RECEBER ? new String[] { CONNECT, ADVERTISE } : new String[] { CONNECT, SCAN }) : pedido == PROCURAR ? new String[] { LOCAL, LOCAL2 } : new String[0];
        for (String q : quer) if (tela.checkSelfPermission(q) != PackageManager.PERMISSION_GRANTED) faltam.add(q);
        if (faltam.isEmpty()) liga(pedido); else tela.requestPermissions(faltam.toArray(new String[0]), pedido);
    }
    void permissao(int pedido, int[] r) {
        if (pedido != RECEBER && pedido != PROCURAR) return;
        boolean ok = r.length > 0; for (int x : r) if (x != PackageManager.PERMISSION_GRANTED) ok = false;
        // Até o Android 11, sem localização ainda dá para listar os já pareados.
        if (ok || Build.VERSION.SDK_INT < 31) liga(pedido); else falha(pedido, "negado");
    }
    private void liga(int pedido) {
        try { if (ap.isEnabled()) age(pedido); else tela.startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), LIGAR + pedido); }
        catch (RuntimeException e) { falha(pedido, "negado"); }
    }
    void resposta(int p, int r) {
        if (p == LIGAR + RECEBER || p == LIGAR + PROCURAR) { if (r == Activity.RESULT_OK) age(p - LIGAR); else falha(p - LIGAR, "desligado"); }
        // Recusar ficar visível não impede: aparelhos já pareados ainda entram.
    }
    private void age(int pedido) { try { if (pedido == RECEBER) abre(); else lista(); } catch (RuntimeException e) { falha(pedido, "negado"); } catch (IOException e) { falha(pedido, "bt"); } }

    private void abre() throws IOException {
        if (!rede.aberta()) return; fechaPorta();
        final BluetoothServerSocket s = ap.listenUsingRfcommWithServiceRecord("O Reino da Conquista", SERVICO); porta = s; final Semaphore vagas = new Semaphore(3);
        Thread t = new Thread("bluetooth") { @Override public void run() {
            while (porta == s) {
                final BluetoothSocket c; try { c = s.accept(); } catch (IOException e) { break; }
                if (!vagas.tryAcquire()) { fecha(c); continue; }
                Thread u = new Thread("bt-conversa") { @Override public void run() { try { rede.atende(c.getInputStream(), c.getOutputStream(), c, "bt " + c.getRemoteDevice().getAddress()); } catch (Exception e) { /* caiu */ } finally { fecha(c); vagas.release(); } } };
                u.setDaemon(true); u.start();
            }
        } };
        t.setDaemon(true); t.start(); sala(null);
        tela.startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE).putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 300), VISIVEL);
    }
    private static void fecha(BluetoothSocket c) { try { c.close(); } catch (IOException e) { /* já fechado */ } }

    private void achei(BluetoothDevice d, boolean par) { tela.avisa("{\"t\":\"btAchei\",\"mac\":" + Texto.aspas(d.getAddress()) + ",\"par\":" + par + ",\"nome\":" + Texto.aspas(Texto.nome(d.getName())) + "}"); }
    private void lista() {
        paraBusca();
        for (BluetoothDevice d : ap.getBondedDevices()) achei(d, true);
        ouvinte = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
            if (BluetoothAdapter.ACTION_DISCOVERY_FINISHED.equals(i.getAction())) { paraBusca(); tela.avisa("{\"t\":\"procurou\"}"); return; }
            BluetoothDevice d = i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
            try { if (d != null && d.getName() != null && d.getBondState() != BluetoothDevice.BOND_BONDED) achei(d, false); } catch (RuntimeException e) { /* permissão retirada no meio */ }
        } };
        IntentFilter f = new IntentFilter(BluetoothDevice.ACTION_FOUND); f.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED); tela.registerReceiver(ouvinte, f);
        if (!ap.startDiscovery()) { paraBusca(); tela.avisa("{\"t\":\"procurou\"}"); }
    }
    private void paraBusca() {
        if (ouvinte != null) { try { tela.unregisterReceiver(ouvinte); } catch (RuntimeException e) { /* já saiu */ } ouvinte = null; }
        try { if (ap != null) ap.cancelDiscovery(); } catch (RuntimeException e) { /* sem permissão: não havia busca */ }
    }

    void entra(final String mac, final String cod, final String ficha) {
        final int v = rede.novaTentativa();
        if (ap == null || !BluetoothAdapter.checkBluetoothAddress(mac)) { rede.fechou(v); return; }
        tela.runOnUiThread(new Runnable() { @Override public void run() { paraBusca(); } });
        Thread t = new Thread("bt-convidado") { @Override public void run() {
            BluetoothSocket c = null;
            try { c = ap.getRemoteDevice(mac).createRfcommSocketToServiceRecord(SERVICO); c.connect(); rede.entra(v, c.getInputStream(), c.getOutputStream(), c, cod, ficha); }
            catch (Exception e) { if (c != null) fecha(c); rede.fechou(v); }
        } };
        t.setDaemon(true); t.start();
    }
    private void fechaPorta() { BluetoothServerSocket s = porta; porta = null; if (s != null) try { s.close(); } catch (IOException e) { /* já fechada */ } }
    void fecha() { fechaPorta(); tela.runOnUiThread(new Runnable() { @Override public void run() { paraBusca(); } }); }
}
