import raw from './cameras.json';
import { CAMERA_TYPES, type Camera, type CameraType } from '../types';

function isCameraType(value: string): value is CameraType {
  return (CAMERA_TYPES as readonly string[]).includes(value);
}

function parseCameras(input: unknown): Camera[] {
  if (!Array.isArray(input)) {
    throw new Error('測速資料庫格式不正確');
  }

  const ids = new Set<string>();
  return input.map((item) => {
    if (!item || typeof item !== 'object') {
      throw new Error('測速點資料不完整');
    }
    const row = item as Record<string, unknown>;
    const camera: Camera = {
      id: String(row.id ?? ''),
      name: String(row.name ?? ''),
      longitude: Number(row.longitude),
      latitude: Number(row.latitude),
      speedLimit: Number(row.speedLimit),
      direction: Number(row.direction),
      type: String(row.type ?? '') as CameraType,
    };

    if (!camera.id || ids.has(camera.id)) {
      throw new Error(`測速點 id 無效或重複：${camera.id}`);
    }
    ids.add(camera.id);
    if (!camera.name) {
      throw new Error(`測速點 ${camera.id} 缺少名稱`);
    }
    if (!isCameraType(camera.type)) {
      throw new Error(`測速點 ${camera.id} 的類型無法辨識`);
    }
    if (
      !Number.isFinite(camera.latitude) ||
      camera.latitude < 21 ||
      camera.latitude > 26 ||
      !Number.isFinite(camera.longitude) ||
      camera.longitude < 119 ||
      camera.longitude > 123
    ) {
      throw new Error(`測速點 ${camera.id} 的座標超出台灣範圍`);
    }
    if (!Number.isFinite(camera.direction) || camera.direction < 0 || camera.direction > 360) {
      throw new Error(`測速點 ${camera.id} 的方向必須介於 0 到 360 度`);
    }
    if (!Number.isFinite(camera.speedLimit) || camera.speedLimit <= 0) {
      throw new Error(`測速點 ${camera.id} 的限速無效`);
    }
    return camera;
  });
}

export const cameras: Camera[] = parseCameras(raw);

export function cameraById(id: string): Camera {
  const camera = cameras.find((item) => item.id === id);
  if (!camera) {
    throw new Error(`找不到測速點 ${id}`);
  }
  return camera;
}
