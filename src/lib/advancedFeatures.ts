import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';

export const REMOTE_CAMERAS_URL = 'https://https://githubusercontent.com/da6764/speed-sentinel-tw/main/data/speed_cameras.json';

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

export interface TripRecord {
  id: string;
  startTime: string;
  endTime: string;
  distanceKm: number;
  maxSpeed: number;
  avgSpeed: number;
  cameraPassedCount: number;
  overspeedAlertCount: number;
}

const TRIPS_KEY = '@speed_sentinel_trips_v1';

export function updateSectionSpeed(state: SectionSpeedState, deltaMeters: number, nowMs: number): SectionSpeedState {
  if (!state.active) return state;
  const traveled = Math.min(state.totalDistanceMeters, state.traveledMeters + deltaMeters);
  const elapsedHours = Math.max((nowMs - state.startTimeMs) / 3600000, 0.0001);
  const avgSpeed = Math.round((traveled / 1000) / elapsedHours);
  const totalAllowedHours = (state.totalDistanceMeters / 1000) / state.speedLimit;
  const remainingHours = totalAllowedHours - elapsedHours;
  const remainingKm = Math.max(0, (state.totalDistanceMeters - traveled) / 1000);
  const recommended = remainingHours <= 0.0005
    ? Math.max(30, state.speedLimit - 20)
    : Math.min(state.speedLimit + 5, Math.max(30, Math.floor(remainingKm / remainingHours)));
  return { ...state, traveledMeters: traveled, currentAvgSpeed: avgSpeed, recommendedMaxSpeed: recommended };
}

export async function saveTripRecord(record: TripRecord): Promise<void> {
  const raw = await AsyncStorage.getItem(TRIPS_KEY);
  const list: TripRecord[] = raw ? JSON.parse(raw) : [];
  list.unshift(record);
  await AsyncStorage.setItem(TRIPS_KEY, JSON.stringify(list.slice(0, 50)));
}

export async function getTripRecords(): Promise<TripRecord[]> {
  const raw = await AsyncStorage.getItem(TRIPS_KEY);
  return raw ? JSON.parse(raw) : [];
}

export function speakWarning(text: string) {
  Speech.stop();
  Speech.speak(text, { language: 'zh-TW', rate: 1.05 });
}
