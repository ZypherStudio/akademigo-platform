package com.knowza.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.util.Calendar;

/**
 * Native Android home screen widget with Duolingo-style reactive Knowza Bear:
 * dynamically changes mascot expression and message based on streak, daily progress, freeze, and hour of day.
 */
public class KnowzaWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "KnowzaWidgetPrefs";
    public static final String KEY_STREAK = "streak";
    public static final String KEY_XP = "xp";
    public static final String KEY_LEVEL = "level";
    public static final String KEY_COURSE_TITLE = "courseTitle";
    public static final String KEY_PROGRESS_PCT = "progressPct";
    public static final String KEY_COMPLETED_COUNT = "completedCount";
    public static final String KEY_TOTAL_COUNT = "totalCount";
    public static final String KEY_TODAY_DONE = "todayDone";
    public static final String KEY_STREAK_FREEZE = "streakFreeze";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateWidgetView(context, appWidgetManager, appWidgetId);
        }
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName componentName = new ComponentName(context, KnowzaWidgetProvider.class);
        int[] widgetIds = manager.getAppWidgetIds(componentName);
        if (widgetIds != null && widgetIds.length > 0) {
            for (int appWidgetId : widgetIds) {
                updateWidgetView(context, manager, appWidgetId);
            }
        }
    }

    private static void updateWidgetView(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId
    ) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        int streak = prefs.getInt(KEY_STREAK, 0);
        int xp = prefs.getInt(KEY_XP, 0);
        int level = prefs.getInt(KEY_LEVEL, 1);
        String courseTitle = prefs.getString(KEY_COURSE_TITLE, "Knowza");
        int progressPct = Math.max(0, Math.min(100, prefs.getInt(KEY_PROGRESS_PCT, 0)));
        int completedCount = Math.max(0, prefs.getInt(KEY_COMPLETED_COUNT, 0));
        int totalCount = Math.max(0, prefs.getInt(KEY_TOTAL_COUNT, 0));
        boolean todayDone = prefs.getBoolean(KEY_TODAY_DONE, false);
        int streakFreeze = prefs.getInt(KEY_STREAK_FREEZE, 0);

        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        int mascotDrawable;
        String moodMessage;

        if (todayDone && hour >= 22) {
            mascotDrawable = R.drawable.knowza_widget_sleeping;
            moodMessage = "\uD83D\uDE34 Bug\u00fcn tamam, iyi uykular \u015fampiyon!";
        } else if (todayDone) {
            mascotDrawable = R.drawable.knowza_widget_happy;
            moodMessage = "\uD83C\uDF89 Harikas\u0131n! G\u00fcnl\u00fck serin g\u00fcvende!";
        } else if (hour >= 21) {
            mascotDrawable = R.drawable.knowza_widget_melting;
            moodMessage = "\uD83E\uDEE0 Seri eriyor! Gece yar\u0131s\u0131na az kald\u0131!";
        } else if (hour >= 17) {
            mascotDrawable = R.drawable.knowza_widget_angry;
            moodMessage = "\uD83D\uDE20 Ak\u015fam oldu! H\u00e2l\u00e2 test \u00e7\u00f6zmedin mi?";
        } else if (streakFreeze > 0 && streak > 0) {
            mascotDrawable = R.drawable.knowza_widget_frozen;
            moodMessage = "\uD83E\uDDCA Buz koruman haz\u0131r ama ay\u0131c\u0131k bekliyor!";
        } else if (hour >= 11) {
            mascotDrawable = R.drawable.knowza_widget_pleading;
            moodMessage = "\uD83E\uDD7A 3 dakikan var m\u0131? Hadi 1 test \u00e7\u00f6zelim!";
        } else {
            mascotDrawable = R.drawable.knowza_widget_happy;
            moodMessage = "\u2600\uFE0F G\u00fcnayd\u0131n! \u0130lk testini \u00e7\u00f6z, serini yak!";
        }

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.knowza_widget);
        views.setImageViewResource(R.id.widget_logo, mascotDrawable);
        views.setTextViewText(R.id.widget_mood_message, moodMessage);
        views.setTextViewText(R.id.widget_streak, "\uD83D\uDD25 " + streak + " G\u00fcn");
        views.setTextViewText(R.id.widget_course_title, courseTitle != null ? courseTitle : "Knowza");
        views.setTextViewText(R.id.widget_xp_level, "Sv. " + level + " \u2022 " + xp + " XP");
        views.setProgressBar(R.id.widget_progress_bar, 100, progressPct, false);
        views.setTextViewText(
            R.id.widget_progress_text,
            "\u0130lerleme: %" + progressPct + " (" + completedCount + "/" + totalCount + " ders)"
        );

        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
