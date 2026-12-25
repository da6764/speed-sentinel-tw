import { CAMERA_TYPES, type Camera, type CameraType } from '../types';
import raw from './cameras.json';

function isCameraType(value: string): value is CameraType {
  return (CAMERA_TYPES as readonly string[]).includes(value);
}

export function parseCameras(input: unknown): Camera[] {
  const list = Array.isArray(input) ? input : ((input as any)?.cameras || []);
  if (!Array.isArray(list)) {
    throw new Error('測速點資料格式錯誤');
  }

  const fallbackType = CAMERA_TYPES[0];
  const ids = new Set<string>();
  const result: Camera[] = [];

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = String(row.id ?? `cam_${result.length + 1}`);
    if (ids.has(id)) continue;

    let lat = Number(row.latitude ?? row.lat);
    let lng = Number(row.longitude ?? row.lng);
    if (lat > 100 && lng < 50) { const t = lat; lat = lng; lng = t; }
    if (!Number.isFinite(lat) || lat < 21 || lat > 26.5 || !Number.isFinite(lng) || lng < 118 || lng > 123) {
      continue;
    }

    let dir = Number(row.direction ?? row.heading ?? 0);
    if (!Number.isFinite(dir) || dir < 0 || dir > 360) dir = 0;

    let speed = Number(row.speedLimit ?? 50);
    if (!Number.isFinite(speed) || speed <= 0) speed = 50;

    const rawType = String(row.type ?? '');
    const type: CameraType = isCameraType(rawType) ? rawType : fallbackType;

    ids.add(id);
    result.push({
      id,
      name: String(row.name ?? row.address ?? '執法點'),
      longitude: lng,
      latitude: lat,
      speedLimit: speed,
      direction: dir,
      type,
    });
  }

  return result;
}

export const cameras: Camera[] = parseCameras(raw);

export function cameraById(id: string): Camera {
  const camera = cameras.find((item) => item.id === id);
  if (!camera) {
    throw new Error(`找不到測速點: ${id}`);
  }
  return camera;
}
