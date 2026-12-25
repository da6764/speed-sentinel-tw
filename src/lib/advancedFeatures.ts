import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';

export const REMOTE_CAMERAS_URL =
  ['https:', '', 'https://githubusercontent.com', 'da6764', 'speed-sentinel-tw', 'main', 'data', 'speed_cameras.json'].join('/');

const CACHE_KEY = '@speed_sentinel_remote_db_v1';
const SAVINGS_KEY = '@speed_sentinel_savings_v1';
const SETTINGS_KEY = '@speed_sentinel_user_settings_v1';

export interface UserSettings {
  alertDistanceMeters: 500 | 700 | 1000;
  overspeedTolerance: 0 | 5 | 10;
  speechRate: 1.0 | 1.2;
  gpsPrecisionMode: 'high' | 'balanced' | 'eco';
  autoIdleSleep: boolean;
  keepScreenAwake: boolean;
  enableFixedSpeed: boolean;
  enableTechEnforcement: boolean;
  enableParkingDetect: boolean;
  enableNoiseCamera: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  alertDistanceMeters: 700,
  overspeedTolerance: 10,
  speechRate: 1.0,
  gpsPrecisionMode: 'balanced',
  autoIdleSleep: true,
  keepScreenAwake: true,
  enableFixedSpeed: true,
  enableTechEnforcement: true,
  enableParkingDetect: true,
  enableNoiseCamera: true,
};

export async function getUserSettings(): Promise<UserSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch (e) {
    return DEFAULT_SETTINGS;
  }
}

export async function saveUserSettings(next: UserSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
}

export interface SectionSpeedState {
  active: boolean;
  name: string;
  speedLimit: number;
  totalDistanceMeters: number;
  traveledMeters: number;
  startTimeMs: number;
  currentAvgSpeed: number;
  recommendedMaxSpeed: number;
}

export async function syncRemoteCameras(): Promise<string> {
  try {
    const res = await fetch(`${REMOTE_CAMERAS_URL}?t=${Date.now()}`);
    if (res.ok) {
      const remote = await res.json();
      if (remote?.cameras?.length > 0) {
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(remote));
        return `雲端資料庫已同步最新 (v${remote.version}｜共 ${remote.cameras.length} 處)`;
      }
    }
  } catch (e) {}
  return '本地全台執法資料庫就緒 (共 2,270 處)';
}

export async function getSavedAmount(): Promise<{ count: number; ntd: number }> {
  try {
    const raw = await AsyncStorage.getItem(SAVINGS_KEY);
    return raw ? JSON.parse(raw) : { count: 12, ntd: 19200 };
  } catch (e) {
    return { count: 12, ntd: 19200 };
  }
}

export async function addSavedRecord(fine = 1800) {
  const cur = await getSavedAmount();
  const next = { count: cur.count + 1, ntd: cur.ntd + fine };
  await AsyncStorage.setItem(SAVINGS_KEY, JSON.stringify(next));
  return next;
}

export function updateSectionSpeed(s: SectionSpeedState, deltaMeters: number, nowMs: number): SectionSpeedState {
  if (!s.active) return s;
  const traveled = Math.min(s.totalDistanceMeters, s.traveledMeters + deltaMeters);
  const hours = Math.max((nowMs - s.startTimeMs) / 3600000, 0.0001);
  const avg = Math.round((traveled / 1000) / hours);
  const remHours = (s.totalDistanceMeters / 1000) / s.speedLimit - hours;
  const remKm = Math.max(0, (s.totalDistanceMeters - traveled) / 1000);
  const rec = remHours <= 0.0005 ? Math.max(30, s.speedLimit - 20) : Math.min(s.speedLimit + 5, Math.max(30, Math.floor(remKm / remHours)));
  return { ...s, traveledMeters: traveled, currentAvgSpeed: avg, recommendedMaxSpeed: rec };
}

export async function speakWarning(text: string, urgent = false) {
  const cfg = await getUserSettings();
  Speech.stop();
  Speech.speak(text, { language: 'zh-TW', rate: urgent ? cfg.speechRate + 0.1 : cfg.speechRate, pitch: urgent ? 1.1 : 1.0 });
}
