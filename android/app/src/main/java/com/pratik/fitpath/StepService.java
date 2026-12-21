package com.pratik.fitpath;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.IBinder;

import androidx.core.app.NotificationCompat;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Counts steps with the phone's hardware step counter (TYPE_STEP_COUNTER) in a
 * foreground service, so counting continues with the screen off or the phone in a pocket.
 * Today's total is kept in SharedPreferences and survives app restarts and reboots.
 */
public class StepService extends Service implements SensorEventListener {

    static final String ACTION_STEPS = "com.pratik.fitpath.STEPS";
    private static final String PREFS = "fitpath_steps";
    private static final String CHANNEL = "fitpath_steps";
    private static final int NOTIFICATION_ID = 1001;

    private SensorManager sensorManager;
    private int lastShown = -1;

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
        Notification n = buildNotification(readToday(this));
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH);
            } else {
                startForeground(NOTIFICATION_ID, n);
            }
        } catch (Exception e) {
            // Permission missing (Android 14+ needs Physical activity allowed first): stop quietly.
            stopSelf();
            return;
        }
        sensorManager = (SensorManager) getSystemService(SENSOR_SERVICE);
        Sensor counter = sensorManager != null ? sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) : null;
        if (counter != null) {
            sensorManager.registerListener(this, counter, SensorManager.SENSOR_DELAY_NORMAL);
        } else {
            stopSelf();
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (sensorManager != null) sensorManager.unregisterListener(this);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event.sensor.getType() != Sensor.TYPE_STEP_COUNTER) return;
        long total = (long) event.values[0];            // steps since the phone was switched on
        SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
        String day = today();
        long last = p.getLong("last", -1);
        int steps = p.getInt("steps", 0);
        if (!day.equals(p.getString("day", day))) steps = 0;   // new day
        if (last >= 0) {
            long delta = total >= last ? total - last : total; // phone rebooted: counter restarted
            if (delta > 0 && delta < 30000) steps += (int) delta;
        }
        p.edit().putLong("last", total).putInt("steps", steps).putString("day", day).apply();

        Intent b = new Intent(ACTION_STEPS);
        b.setPackage(getPackageName());
        b.putExtra("today", steps);
        sendBroadcast(b);

        if (lastShown < 0 || Math.abs(steps - lastShown) >= 10) {
            lastShown = steps;
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIFICATION_ID, buildNotification(steps));
        }
    }

    static int readToday(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, MODE_PRIVATE);
        return today().equals(p.getString("day", "")) ? p.getInt("steps", 0) : 0;
    }

    static boolean hasSensor(Context c) {
        SensorManager sm = (SensorManager) c.getSystemService(SENSOR_SERVICE);
        return sm != null && sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null;
    }

    private static String today() {
        return new SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date());
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Step counter", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shows today's steps while FitPath counts them");
            ch.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private Notification buildNotification(int steps) {
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(getApplicationInfo().icon)
            .setContentTitle("FitPath")
            .setContentText(String.format(Locale.US, "%,d steps today", steps))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(pi)
            .build();
    }
}
