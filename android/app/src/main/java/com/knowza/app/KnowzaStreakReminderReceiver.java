package com.knowza.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import java.util.Calendar;

/**
 * Native Android Duolingo-style lock-screen & status-bar notification scheduler.
 * Fires daily at 20:00 (stern reminder) and 22:30 (melting streak warning) ONLY if today's lesson isn't completed yet.
 */
public class KnowzaStreakReminderReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ID = "knowza_streak_channel";
    public static final String ACTION_EVENING_REMINDER = "com.knowza.app.ACTION_EVENING_REMINDER";
    public static final String ACTION_MELTING_REMINDER = "com.knowza.app.ACTION_MELTING_REMINDER";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();

        if (Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            scheduleDailyReminders(context);
            return;
        }

        SharedPreferences prefs = context.getSharedPreferences(
            KnowzaWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        boolean todayDone = prefs.getBoolean(KnowzaWidgetProvider.KEY_TODAY_DONE, false);
        int streak = prefs.getInt(KnowzaWidgetProvider.KEY_STREAK, 0);

        // Always reschedule tomorrow's alarm
        scheduleDailyReminders(context);

        if (todayDone) {
            return; // User already completed today's goal — don't nag!
        }

        if (ACTION_MELTING_REMINDER.equals(action)) {
            postBearNotification(
                context,
                1002,
                "\uD83E\uDEE0 Seri eriyor! Gece yar\u0131s\u0131na az kald\u0131!",
                streak > 0
                    ? "\uD83D\uDD25 " + streak + " g\u00fcnl\u00fck eme\u011fin yanmak \u00fczere! Kurtarmak i\u00e7in hemen 1 k\u0131sa test \u00e7\u00f6z."
                    : "G\u00fcn bitmeden ilk testini \u00e7\u00f6z, serini ba\u015flat \u015fampiyon!",
                R.drawable.knowza_widget_melting
            );
        } else {
            postBearNotification(
                context,
                1001,
                "\uD83D\uDE20 Ay\u0131c\u0131\u011f\u0131n kollar\u0131n\u0131 ba\u011flad\u0131 bekliyor...",
                streak > 0
                    ? "3 dakikan yok mu? \uD83D\uDD25 " + streak + " g\u00fcnl\u00fck serini korumak i\u00e7in tek 1 test yeter!"
                    : "Bug\u00fcnk\u00fc 5 soruluk h\u0131zl\u0131 antrenman\u0131n haz\u0131r, hadi ba\u015flayal\u0131m!",
                R.drawable.knowza_widget_angry
            );
        }
    }

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Knowza Seri & Ders Hat\u0131rlat\u0131c\u0131s\u0131",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("G\u00fcnl\u00fck seri ve ders tekrar hat\u0131rlat\u0131c\u0131lar\u0131");
            nm.createNotificationChannel(channel);
        }
    }

    public static void postBearNotification(
        Context context,
        int notifId,
        String title,
        String body,
        int largeDrawableRes
    ) {
        ensureChannel(context);
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPending = PendingIntent.getActivity(
            context,
            notifId,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Bitmap largeIcon = BitmapFactory.decodeResource(context.getResources(), largeDrawableRes);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setLargeIcon(largeIcon)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(contentPending);

        try {
            nm.notify(notifId, builder.build());
        } catch (SecurityException ignored) {
            // Permission not granted yet on Android 13+
        }
    }

    public static void scheduleDailyReminders(Context context) {
        ensureChannel(context);
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        scheduleOne(context, am, ACTION_EVENING_REMINDER, 2001, 20, 0);
        scheduleOne(context, am, ACTION_MELTING_REMINDER, 2002, 22, 30);
    }

    private static void scheduleOne(
        Context context,
        AlarmManager am,
        String action,
        int requestCode,
        int hourOfDay,
        int minute
    ) {
        Intent intent = new Intent(context, KnowzaStreakReminderReceiver.class);
        intent.setAction(action);
        PendingIntent pi = PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hourOfDay);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        try {
            am.setInexactRepeating(
                AlarmManager.RTC_WAKEUP,
                cal.getTimeInMillis(),
                AlarmManager.INTERVAL_DAY,
                pi
            );
        } catch (Exception ignored) {
            // Safe fallback on restricted OEM alarm policies
        }
    }
}
