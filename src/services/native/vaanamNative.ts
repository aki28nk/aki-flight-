import { Capacitor, registerPlugin } from '@capacitor/core';

export interface WidgetPayload {
  route: string;
  price: string;
  status: string;
  updated: string;
}

export interface UpdateInfo {
  available: boolean;
  latestVersion?: string;
  currentVersion?: string;
  releaseUrl?: string;
  apkUrl?: string;
  name?: string;
  notes?: string;
  error?: string;
}

interface VaanamNativePlugin {
  updateWidget(options: { data: string }): Promise<void>;
  showLiveNotification(options: { title: string; body: string; bigText?: string }): Promise<{ shown: boolean; reason?: string }>;
  clearLiveNotification(): Promise<void>;
  getAppVersion(): Promise<{ versionName: string; versionCode: number }>;
  checkForUpdate(options: { repo: string; currentVersion: string }): Promise<UpdateInfo>;
  openUrl(options: { url: string }): Promise<void>;
  requestNotificationPermission(): Promise<{ granted: boolean }>;
}

const Native = registerPlugin<VaanamNativePlugin>('VaanamNative');

export const isNativeAndroid = (): boolean => Capacitor.getPlatform() === 'android';

export async function updateHomeWidget(payload: WidgetPayload): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await Native.updateWidget({ data: JSON.stringify(payload) });
  } catch {
    // ignore
  }
}

export async function showLiveTrackingNotification(title: string, body: string, bigText?: string): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await Native.requestNotificationPermission();
    await Native.showLiveNotification({ title, body, bigText: bigText ?? body });
  } catch {
    // ignore
  }
}

export async function clearLiveTrackingNotification(): Promise<void> {
  if (!isNativeAndroid()) return;
  try { await Native.clearLiveNotification(); } catch { /* ignore */ }
}

export async function getAppVersion(): Promise<{ versionName: string; versionCode: number } | null> {
  if (!isNativeAndroid()) return null;
  try { return await Native.getAppVersion(); } catch { return null; }
}

export async function checkForAppUpdate(repo = 'aki28nk/Vaanam', currentVersion = '1.0.0'): Promise<UpdateInfo> {
  if (!isNativeAndroid()) {
    return { available: false, error: 'Update checks are available in the Android app.' };
  }
  try {
    return await Native.checkForUpdate({ repo, currentVersion });
  } catch (e) {
    return { available: false, error: e instanceof Error ? e.message : 'Update check failed' };
  }
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;
  if (isNativeAndroid()) {
    try { await Native.openUrl({ url }); return; } catch { /* fallback */ }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
