package com.ferrox.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/** Recibe los avisos del chat del equipo y los muestra como notificación (también con la app cerrada). */
public class FerroxMessagingService extends FirebaseMessagingService {
    static final String CHANNEL = "ferrox_chat";
    private static final int GROUP_ID = 7000;

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Chat, calendario y avisos del equipo", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Mensajes del chat, cotizaciones aceptadas y avisos de producción");
        ch.enableVibration(true);
        ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
        nm.createNotificationChannel(ch);
    }
    static void clearAll(Context c) { try { NotificationManagerCompat.from(c).cancelAll(); } catch (Exception e) { } }

    @Override
    public void onCreate() { MainActivity.initFirebase(this); super.onCreate(); }

    @Override
    public void onMessageReceived(RemoteMessage msg) {
        if (MainActivity.visible) return; // con la app abierta el aviso lo muestra la propia app
        Map<String, String> d = msg.getData();
        String title = d.get("title"), body = d.get("body");
        if (title == null && msg.getNotification() != null) { title = msg.getNotification().getTitle(); body = msg.getNotification().getBody(); }
        if (title == null) title = "Ferrox";
        ensureChannel(this);
        String tab = d.get("tab") != null ? d.get("tab") : "chat";
        Intent open = new Intent(this, MainActivity.class).putExtra("tab", tab).putExtra("hilo", d.get("hilo") != null ? d.get("hilo") : "")
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, (int) (System.currentTimeMillis() & 0xffff), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_ferrox)
                .setLargeIcon(BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher))
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setAutoCancel(true)
                .setColor(0xFFC8102E)
                .setContentIntent(pi);
        try {
            String id = d.get("chatId");
            if (id == null) id = d.get("key");
            NotificationManagerCompat.from(this).notify(id != null ? id.hashCode() : GROUP_ID, b.build());
        } catch (SecurityException e) { /* sin permiso de notificaciones */ }
    }

    @Override
    public void onNewToken(String token) { /* la app lo vuelve a registrar al abrirse */ }
}
