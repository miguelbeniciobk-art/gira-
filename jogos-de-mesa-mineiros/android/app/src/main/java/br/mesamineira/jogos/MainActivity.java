package br.mesamineira.jogos;

import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MesaWifiPlugin.class);
        super.onCreate(savedInstanceState);
        // Carta na mão não combina com tela apagando, e a mesa Wi-Fi depende do app aberto.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
