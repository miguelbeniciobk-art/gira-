package br.mesamineira.jogos;

import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.math.BigInteger;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.SocketException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Abre a mesa Wi-Fi neste celular e diz em que endereço os outros a encontram. */
@CapacitorPlugin(name = "MesaWifi")
public class MesaWifiPlugin extends Plugin {

    private static final int FIRST_PORT = 8765;
    private static final int LAST_PORT = 8775;

    private MesaServer server;

    @PluginMethod
    public synchronized void start(PluginCall call) {
        close();
        List<String> ips = lanAddresses();
        String key = new BigInteger(128, new SecureRandom()).toString(16);
        for (int port = FIRST_PORT; port <= LAST_PORT; port++) {
            MesaServer candidate = new MesaServer(port, key, ips, path -> getContext().getAssets().open("public/" + path));
            try {
                candidate.open();
            } catch (IOException e) {
                candidate.shutdown(); // porta ocupada: tenta a próxima
                continue;
            }
            server = candidate;
            keepAwake(true);
            JSObject out = new JSObject();
            out.put("ips", new JSArray(ips));
            out.put("port", port);
            out.put("key", key);
            call.resolve(out);
            return;
        }
        call.reject("Não consegui abrir a mesa neste celular. Feche outros aplicativos e tente de novo.");
    }

    @PluginMethod
    public synchronized void stop(PluginCall call) {
        close();
        call.resolve();
    }

    /** Convidado sentado numa mesa de outro celular. */
    @PluginMethod
    public void hold(PluginCall call) {
        keepAwake(true);
        call.resolve();
    }

    @PluginMethod
    public void addresses(PluginCall call) {
        JSObject out = new JSObject();
        out.put("ips", new JSArray(lanAddresses()));
        call.resolve(out);
    }

    /** Quanto a câmera ocupa de cada lado, na medida que a página usa. */
    @PluginMethod
    public void cutout(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(getActivity().getWindow().getDecorView());
            Insets cut = insets == null ? Insets.NONE : insets.getInsets(WindowInsetsCompat.Type.displayCutout());
            float density = getContext().getResources().getDisplayMetrics().density;
            // Em pé, o Android já reserva a faixa da câmera.
            boolean landscape = getContext().getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
            JSObject out = new JSObject();
            out.put("left", landscape ? Math.round(cut.left / density) : 0);
            out.put("right", landscape ? Math.round(cut.right / density) : 0);
            call.resolve(out);
        });
    }

    /** Vira a tela mesmo com a rotação automática do aparelho desligada. */
    @PluginMethod
    public void rotate(PluginCall call) {
        boolean landscape = Boolean.TRUE.equals(call.getBoolean("landscape", true));
        getActivity().runOnUiThread(() -> {
            getActivity().setRequestedOrientation(
                landscape ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
            );
            call.resolve();
        });
    }

    @Override
    protected synchronized void handleOnDestroy() {
        close();
    }

    private void close() {
        if (server != null) server.shutdown();
        server = null;
        keepAwake(false);
    }

    private void keepAwake(boolean on) {
        try {
            MesaAbertaService.set(getContext(), on);
        } catch (RuntimeException e) {
            // O aparelho não deixou: a mesa funciona do mesmo jeito, só não resiste ao app fechado.
        }
    }

    /** Endereços do Wi-Fi ou do roteador do próprio aparelho; dados móveis e VPN ficam de fora. */
    private static List<String> lanAddresses() {
        List<String> found = new ArrayList<>();
        try {
            for (NetworkInterface net : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                String name = net.getName();
                if (!net.isUp() || net.isLoopback() || net.isPointToPoint() || name.startsWith("rmnet") || name.startsWith("ccmni")) continue;
                for (InetAddress address : Collections.list(net.getInetAddresses())) {
                    if (!(address instanceof Inet4Address) || !address.isSiteLocalAddress()) continue;
                    if (name.startsWith("wlan")) found.add(0, address.getHostAddress());
                    else found.add(address.getHostAddress());
                }
            }
        } catch (SocketException e) {
            // Sem rede: devolve a lista vazia e a tela avisa.
        }
        return found;
    }
}
