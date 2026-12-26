package com.aki28nk.vaanam.nativebridge;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.aki28nk.vaanam.MainActivity;
import com.aki28nk.vaanam.R;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(
    name = "VaanamNative",
    permissions = {
        @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications")
    }
)
public class VaanamNativePlugin extends Plugin {
    public static final String PREFS = "vaanam_native";
    public static final String KEY_WIDGET_JSON = "widget_json";
    private static final String CHANNEL_ID = "vaanam_live_tracking";
    private static final int NOTIF_ID = 4107;

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33) {
            if (getPermissionState("notifications") != PermissionState.GRANTED) {
                requestPermissionForAlias("notifications", call, "permissionsCallback");
                return;
            }
        }
        JSObject ret = new JSObject();
        ret.put("granted", true);
        call.resolve(ret);
    }

    @PermissionCallback
    private void permissionsCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void updateWidget(PluginCall call) {
        String json = call.getString("data", "{}");
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_WIDGET_JSON, json).apply();
        VaanamWidgetProvider.updateAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void showLiveNotification(PluginCall call) {
        String title = call.getString("title", "Vaanam live tracking");
        String body = call.getString("body", "Tracking flights");
        String bigText = call.getString("bigText", body);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                JSObject ret = new JSObject();
                ret.put("shown", false);
                ret.put("reason", "permission");
                call.resolve(ret);
                return;
            }
        }

        createChannel();
        Intent intent = new Intent(getContext(), MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(getContext(), 0, intent, flags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(getContext(), CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(bigText))
                .setContentIntent(pi)
                .setOnlyAlertOnce(true)
                .setOngoing(false)
                .setAutoCancel(false)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setCategory(NotificationCompat.CATEGORY_STATUS);

        try {
            NotificationManagerCompat.from(getContext()).notify(NOTIF_ID, builder.build());
            JSObject ret = new JSObject();
            ret.put("shown", true);
            call.resolve(ret);
        } catch (SecurityException se) {
            JSObject ret = new JSObject();
            ret.put("shown", false);
            ret.put("reason", "security");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void clearLiveNotification(PluginCall call) {
        NotificationManagerCompat.from(getContext()).cancel(NOTIF_ID);
        call.resolve();
    }

    @PluginMethod
    public void getAppVersion(PluginCall call) {
        try {
            String versionName = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName;
            int versionCode = 0;
            if (android.os.Build.VERSION.SDK_INT >= 28) {
                versionCode = (int) getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).getLongVersionCode();
            } else {
                versionCode = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionCode;
            }
            JSObject ret = new JSObject();
            ret.put("versionName", versionName);
            ret.put("versionCode", versionCode);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void checkForUpdate(PluginCall call) {
        String repo = call.getString("repo", "aki28nk/Vaanam");
        String current = call.getString("currentVersion", "0.0.0");
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL("https://api.github.com/repos/" + repo + "/releases/latest");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setRequestProperty("Accept", "application/vnd.github+json");
                conn.setRequestProperty("User-Agent", "Vaanam-App");
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);
                int code = conn.getResponseCode();
                BufferedReader br = new BufferedReader(new InputStreamReader(code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream()));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
                br.close();
                if (code < 200 || code >= 300) {
                    JSObject ret = new JSObject();
                    ret.put("available", false);
                    ret.put("error", "HTTP " + code);
                    call.resolve(ret);
                    return;
                }
                JSONObject json = new JSONObject(sb.toString());
                String tag = json.optString("tag_name", "");
                String latest = tag.startsWith("v") ? tag.substring(1) : tag;
                String htmlUrl = json.optString("html_url", "https://github.com/" + repo + "/releases/latest");
                String name = json.optString("name", latest);
                String body = json.optString("body", "");
                String apkUrl = "";
                org.json.JSONArray assets = json.optJSONArray("assets");
                if (assets != null) {
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject a = assets.getJSONObject(i);
                        String n = a.optString("name", "");
                        if (n.endsWith(".apk")) { apkUrl = a.optString("browser_download_url", ""); break; }
                    }
                }
                boolean available = isNewer(latest, current);
                JSObject ret = new JSObject();
                ret.put("available", available);
                ret.put("latestVersion", latest);
                ret.put("currentVersion", current);
                ret.put("releaseUrl", htmlUrl);
                ret.put("apkUrl", apkUrl);
                ret.put("name", name);
                ret.put("notes", body);
                call.resolve(ret);
            } catch (Exception e) {
                JSObject ret = new JSObject();
                ret.put("available", false);
                ret.put("error", e.getMessage());
                call.resolve(ret);
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url", "");
        if (url.isEmpty()) { call.reject("Missing url"); return; }
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Live flight tracking", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("Shows tracked flight status updates");
            NotificationManager nm = getContext().getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(channel);
        }
    }

    private boolean isNewer(String latest, String current) {
        try {
            String[] l = latest.split("[^0-9]+");
            String[] c = current.split("[^0-9]+");
            int len = Math.max(l.length, c.length);
            for (int i = 0; i < len; i++) {
                int lv = i < l.length && !l[i].isEmpty() ? Integer.parseInt(l[i]) : 0;
                int cv = i < c.length && !c[i].isEmpty() ? Integer.parseInt(c[i]) : 0;
                if (lv > cv) return true;
                if (lv < cv) return false;
            }
            return false;
        } catch (Exception e) {
            return latest != null && !latest.isEmpty() && !latest.equals(current);
        }
    }
}
