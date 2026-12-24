import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { PermissionsAndroid, Platform } from 'react-native';
import { cameraById, cameras } from '../data/cameras';
import type { Entitlement, Fix, VehicleMode } from '../types';
import { buildAlertMessage, rankCameras } from './alerts';
import { COOLDOWN_MS, LOCATION_TASK } from './constants';
import { destinationPoint } from './geo';
import {
  EMPTY_ENTITLEMENT,
  grantRevenueCatVip,
  loadEntitlement,
  startLocalTrial,
} from './entitlement';
import { purchasePlan, restorePurchases } from './revenuecat';
import { speakZh } from './speech';

const MODE_KEY = 'sentinel.mode.v1';
const COOLDOWN_KEY = 'sentinel.cooldown.v1';

export type RadarSnapshot = {
  ready: boolean;
  busy: boolean;
  running: boolean;
  mode: VehicleMode;
  speedKmh: number;
  heading: number | null;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  simulated: boolean;
  backgroundEnabled: boolean;
  statusText: string;
  lastMessage: string | null;
  lastMessageAt: number | null;
  vipSkipped: boolean;
  entitlement: Entitlement;
  error: string | null;
};

const listeners = new Set<() => void>();
const spokenAt = new Map<string, number>();

let snapshot: RadarSnapshot = {
  ready: false,
  busy: false,
  running: false,
  mode: 'car',
  speedKmh: 0,
  heading: null,
  latitude: null,
  longitude: null,
  accuracy: null,
  simulated: false,
  backgroundEnabled: false,
  statusText: '尚未啟動',
  lastMessage: null,
  lastMessageAt: null,
  vipSkipped: false,
  entitlement: EMPTY_ENTITLEMENT,
  error: null,
};

let webWatchId: number | null = null;
let nativeWatch: Location.LocationSubscription | null = null;
let bootPromise: Promise<void> | null = null;

type WebGeolocation = {
  geolocation?: {
    watchPosition: (
      success: (position: {
        coords: {
          latitude: number;
          longitude: number;
          speed: number | null;
          heading: number | null;
          accuracy: number | null;
        };
      }) => void,
      error: (err: { message: string }) => void,
      options?: { enableHighAccuracy?: boolean; maximumAge?: number; timeout?: number },
    ) => number;
    clearWatch: (id: number) => void;
  };
};

function commit(partial: Partial<RadarSnapshot>) {
  snapshot = { ...snapshot, ...partial };
  listeners.forEach((listener) => listener());
}

export function getRadarSnapshot(): RadarSnapshot {
  return snapshot;
}

export function subscribeRadar(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function effectiveMode(state: RadarSnapshot = snapshot): VehicleMode {
  if (state.mode === 'moto' && !state.entitlement.isVip) {
    return 'car';
  }
  return state.mode;
}

function speedToKmh(speedMps: number | null): number {
  if (speedMps == null || !Number.isFinite(speedMps) || speedMps < 0) {
    return 0;
  }
  return Math.round(speedMps * 3.6);
}

async function loadCooldowns() {
  const raw = await AsyncStorage.getItem(COOLDOWN_KEY);
  if (!raw) {
    return;
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, number>;
    const now = Date.now();
    for (const [id, at] of Object.entries(parsed)) {
      if (now - at < COOLDOWN_MS) {
        spokenAt.set(id, at);
      }
    }
  } catch {
    spokenAt.clear();
  }
}

async function persistCooldowns() {
  const now = Date.now();
  const payload: Record<string, number> = {};
  for (const [id, at] of spokenAt) {
    if (now - at < COOLDOWN_MS) {
      payload[id] = at;
    } else {
      spokenAt.delete(id);
    }
  }
  await AsyncStorage.setItem(COOLDOWN_KEY, JSON.stringify(payload));
}

export async function bootstrapRadar(): Promise<void> {
  if (!bootPromise) {
    bootPromise = (async () => {
      const [entitlement, mode] = await Promise.all([
        loadEntitlement(),
        AsyncStorage.getItem(MODE_KEY),
        loadCooldowns(),
      ]);
      commit({
        ready: true,
        entitlement,
        mode: mode === 'moto' ? 'moto' : 'car',
      });
    })();
  }
  await bootPromise;
}

export async function refreshEntitlement(): Promise<void> {
  commit({ entitlement: await loadEntitlement() });
}

export async function setVehicleMode(mode: VehicleMode): Promise<void> {
  if (mode === 'moto' && !snapshot.entitlement.isVip) {
    throw new Error('機車模式是 VIP 功能。');
  }
  await AsyncStorage.setItem(MODE_KEY, mode);
  commit({ mode });
  if (snapshot.running && snapshot.backgroundEnabled) {
    await restartBackgroundUpdates();
  }
}

export async function beginTrial(): Promise<void> {
  const entitlement = await startLocalTrial(snapshot.entitlement);
  commit({ entitlement, error: null });
}

export async function buyPlan(plan: 'monthly' | 'yearly'): Promise<void> {
  const result = await purchasePlan(plan);
  if (result.active && result.plan) {
    commit({ entitlement: await grantRevenueCatVip(result.plan), error: null });
  }
}

export async function restoreVip(): Promise<void> {
  const result = await restorePurchases();
  if (result.active && result.plan) {
    commit({ entitlement: await grantRevenueCatVip(result.plan), error: null });
    return;
  }
  throw new Error('找不到可還原的 VIP 訂閱。');
}

type SpeakOptions = {
  bypassCooldown?: boolean;
  bypassEntitlement?: boolean;
  audition?: boolean;
};

export async function ingestFix(fix: Fix, options: SpeakOptions = {}): Promise<string | null> {
  const entitlement = snapshot.entitlement.source === 'trial'
    ? await loadEntitlement()
    : snapshot.entitlement;
  if (entitlement !== snapshot.entitlement) {
    commit({ entitlement });
  }

  const speedKmh = speedToKmh(fix.speedMps);
  const mode = effectiveMode({ ...snapshot, entitlement });
  const ranked = rankCameras(fix, cameras, entitlement);
  const hits = ranked.filter((item) => item.approach.matched);

  let message: string | null = null;
  let vipSkipped = false;

  for (const hit of hits) {
    if (hit.voiceLocked && !options.bypassEntitlement) {
      vipSkipped = true;
      continue;
    }
    const last = spokenAt.get(hit.camera.id) ?? 0;
    if (!options.bypassCooldown && Date.now() - last < COOLDOWN_MS) {
      continue;
    }
    message = buildAlertMessage(hit.camera, hit.approach.distanceM, speedKmh, mode);
    if (options.audition) {
      message = `試聽。${message}`;
    }
    speakZh(message);
    if (!options.bypassCooldown) {
      spokenAt.set(hit.camera.id, Date.now());
      await persistCooldowns();
    }
    break;
  }

  commit({
    latitude: fix.latitude,
    longitude: fix.longitude,
    heading: fix.heading,
    accuracy: fix.accuracy,
    speedKmh,
    simulated: fix.simulated,
    entitlement,
    vipSkipped,
    lastMessage: message ?? snapshot.lastMessage,
    lastMessageAt: message ? Date.now() : snapshot.lastMessageAt,
  });

  return message;
}

export async function ingestLocations(locations: Location.LocationObject[]): Promise<void> {
  if (!snapshot.running) {
    return;
  }
  for (const location of locations) {
    await ingestFix({
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      speedMps: location.coords.speed,
      heading: location.coords.heading,
      accuracy: location.coords.accuracy,
      simulated: false,
    });
  }
}

function watchOptions(): Location.LocationOptions {
  return {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 1000,
    distanceInterval: 8,
  };
}

function taskOptions(): Location.LocationTaskOptions {
  return {
    ...watchOptions(),
    showsBackgroundLocationIndicator: true,
    pausesUpdatesAutomatically: false,
    activityType:
      effectiveMode() === 'moto'
        ? Location.ActivityType.OtherNavigation
        : Location.ActivityType.AutomotiveNavigation,
    foregroundService: {
      notificationTitle: '極速哨兵偵測中',
      notificationBody: '鎖屏或切換到導航時，仍會語音提醒前方測速與科技執法點',
      notificationColor: '#3DFFE8',
      killServiceOnDestroy: false,
    },
  };
}

async function restartBackgroundUpdates() {
  const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
  if (started) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  }
  await Location.startLocationUpdatesAsync(LOCATION_TASK, taskOptions());
}

export async function startDetection(): Promise<void> {
  if (snapshot.running || snapshot.busy) {
    return;
  }
  commit({ busy: true, error: null });
  try {
    if (Platform.OS === 'web') {
      const geolocation = (globalThis as WebGeolocation).geolocation;
      if (!geolocation) {
        throw new Error('此瀏覽器沒有定位功能。請用手機開啟，或到點位頁按模擬按鈕測試語音。');
      }
      webWatchId = geolocation.watchPosition(
        (position) => {
          void ingestFix({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            speedMps: position.coords.speed,
            heading: position.coords.heading,
            accuracy: position.coords.accuracy,
            simulated: false,
          });
        },
        (err) => {
          commit({ error: `無法取得定位：${err.message}` });
        },
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 12000 },
      );
      commit({
        running: true,
        backgroundEnabled: false,
        simulated: false,
        statusText: '偵測中（網頁只能在這個分頁前景運作）',
      });
      return;
    }

    const foreground = await Location.requestForegroundPermissionsAsync();
    if (foreground.status !== 'granted') {
      throw new Error('需要定位權限才能開始測速。請到系統設定允許位置。');
    }

    const background = await Location.requestBackgroundPermissionsAsync();
    const backgroundEnabled = background.status === 'granted';

    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    }

    commit({
      running: true,
      simulated: false,
      backgroundEnabled,
      statusText: '正在啟動定位…',
    });

    if (backgroundEnabled) {
      const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
      if (!started) {
        await Location.startLocationUpdatesAsync(LOCATION_TASK, taskOptions());
      }
    }

    nativeWatch?.remove();
    nativeWatch = await Location.watchPositionAsync(watchOptions(), (location) => {
      void ingestLocations([location]);
    });

    commit({
      statusText: backgroundEnabled
        ? '偵測中・鎖屏與導航切換仍會播報'
        : '偵測中・尚未允許背景定位',
      error: backgroundEnabled
        ? null
        : '目前只允許使用 App 時定位。若要在鎖屏或 Google 地圖導航時繼續播報，請把位置權限改成「一律允許」。',
    });
  } catch (error) {
    nativeWatch?.remove();
    nativeWatch = null;
    if (Platform.OS !== 'web') {
      const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
      if (started) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK);
      }
    }
    commit({
      running: false,
      backgroundEnabled: false,
      error: error instanceof Error ? error.message : '無法啟動偵測',
    });
  } finally {
    commit({ busy: false });
  }
}

export async function stopDetection(): Promise<void> {
  if (snapshot.busy) {
    return;
  }
  commit({ busy: true });
  try {
    if (webWatchId != null) {
      (globalThis as WebGeolocation).geolocation?.clearWatch(webWatchId);
      webWatchId = null;
    }
    nativeWatch?.remove();
    nativeWatch = null;
    if (Platform.OS !== 'web') {
      const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
      if (started) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK);
      }
    }
    commit({
      running: false,
      backgroundEnabled: false,
      statusText: '已停止',
    });
  } finally {
    commit({ busy: false });
  }
}

export async function simulateCamera(
  cameraId: string,
  options: { audition?: boolean } = {},
): Promise<string> {
  const camera = cameraById(cameraId);
  const approachFrom = destinationPoint(
    camera.latitude,
    camera.longitude,
    (camera.direction + 180) % 360,
    450,
  );
  const highway = camera.speedLimit >= 80;
  const message = await ingestFix(
    {
      latitude: approachFrom.latitude,
      longitude: approachFrom.longitude,
      speedMps: (highway ? camera.speedLimit + 8 : 42) / 3.6,
      heading: camera.direction,
      accuracy: 5,
      simulated: true,
    },
    {
      bypassCooldown: true,
      bypassEntitlement: options.audition === true,
      audition: options.audition === true,
    },
  );
  if (!message) {
    throw new Error('模擬位置沒有進入播報條件，請再試一次。');
  }
  commit({
    statusText: options.audition ? '已試聽科技執法語音' : '已模擬經過測速點',
  });
  return message;
}
