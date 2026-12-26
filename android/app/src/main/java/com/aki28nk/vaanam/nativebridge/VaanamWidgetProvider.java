package com.aki28nk.vaanam.nativebridge;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import com.aki28nk.vaanam.MainActivity;
import com.aki28nk.vaanam.R;

import org.json.JSONObject;

public class VaanamWidgetProvider extends AppWidgetProvider {

    public static void updateAll(Context context) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        ComponentName cn = new ComponentName(context, VaanamWidgetProvider.class);
        int[] ids = mgr.getAppWidgetIds(cn);
        if (ids == null || ids.length == 0) return;
        Intent intent = new Intent(context, VaanamWidgetProvider.class);
        intent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        context.sendBroadcast(intent);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(VaanamNativePlugin.PREFS, Context.MODE_PRIVATE);
        String raw = prefs.getString(VaanamNativePlugin.KEY_WIDGET_JSON, "{}");
        String route = "No route selected";
        String price = "Open Vaanam";
        String status = "Tap to search flights and track live";
        String updated = "";
        try {
            JSONObject json = new JSONObject(raw);
            route = json.optString("route", route);
            price = json.optString("price", price);
            status = json.optString("status", status);
            updated = json.optString("updated", "");
        } catch (Exception ignored) {}

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.vaanam_widget);
            views.setTextViewText(R.id.widget_route, route);
            views.setTextViewText(R.id.widget_price, price);
            views.setTextViewText(R.id.widget_status, status);
            views.setTextViewText(R.id.widget_updated, updated.isEmpty() ? "Vaanam Flight Tracker" : updated);

            Intent intent = new Intent(context, MainActivity.class);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi = PendingIntent.getActivity(context, appWidgetId, intent, flags);
            views.setOnClickPendingIntent(R.id.widget_root, pi);

            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }
}
