package br.mesamineira.jogos;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/**
 * Ligado só enquanto há mesa Wi-Fi. Sem ele, o Android congela o jogo segundos depois de a pessoa
 * sair para ver uma mensagem ou apagar a tela, e a mesa a dá como caída.
 */
public class MesaAbertaService extends Service {

    private static final String CHANNEL = "mesa";
    private static final long MAX_MS = 4 * 60 * 60 * 1000L;

    /** O Android derruba o app se o serviço for parado antes de mostrar o aviso: por isso ele mesmo se encerra. */
    private static volatile boolean wanted;
    private static volatile MesaAbertaService running;

    private PowerManager.WakeLock cpu;
    private WifiManager.WifiLock wifi;

    static void set(Context context, boolean on) {
        wanted = on;
        MesaAbertaService service = running;
        if (on) ContextCompat.startForegroundService(context, new Intent(context, MesaAbertaService.class));
        else if (service != null) service.stopSelf();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "Mesa por Wi-Fi", NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
        PendingIntent back = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification note = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_mesa)
            .setContentTitle("Você está numa mesa por Wi-Fi")
            .setContentText("Toque para voltar ao jogo")
            .setContentIntent(back)
            .setOngoing(true)
            .build();
        ServiceCompat.startForeground(this, 1, note, Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE : 0);
        running = this;
        if (!wanted) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (cpu == null) {
            cpu = ((PowerManager) getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mesa:jogo");
            cpu.acquire(MAX_MS);
            wifi = ((WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE)).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "mesa:wifi");
            wifi.acquire();
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        running = null;
        if (cpu != null && cpu.isHeld()) cpu.release();
        if (wifi != null && wifi.isHeld()) wifi.release();
    }

    @Override
    public void onTaskRemoved(Intent root) {
        stopSelf();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
