import type { Camera, Entitlement, VehicleMode } from '../types';
import { evaluateApproach, type ApproachResult } from './geo';

export type RankedCamera = {
  camera: Camera;
  approach: ApproachResult;
  voiceLocked: boolean;
};

export function isTechCamera(camera: Camera): boolean {
  return camera.type.startsWith('科技執法');
}

export function voiceLocked(camera: Camera, entitlement: Entitlement): boolean {
  return isTechCamera(camera) && !entitlement.isVip;
}

export function rankCameras(
  vehicle: { latitude: number; longitude: number; heading: number | null },
  list: Camera[],
  entitlement: Entitlement,
): RankedCamera[] {
  return list
    .map((camera) => ({
      camera,
      approach: evaluateApproach(vehicle, camera),
      voiceLocked: voiceLocked(camera, entitlement),
    }))
    .sort((a, b) => a.approach.distanceM - b.approach.distanceM);
}

export function roundDistance(meters: number): number {
  if (meters >= 100) {
    return Math.round(meters / 50) * 50;
  }
  return Math.max(10, Math.round(meters / 10) * 10);
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${km >= 10 ? km.toFixed(0) : km.toFixed(1)} 公里`;
  }
  return `${Math.round(meters)} 公尺`;
}

export function headingLabel(degrees: number): string {
  const labels = [
    '北',
    '北北東',
    '東北',
    '東北東',
    '東',
    '東南東',
    '東南',
    '南南東',
    '南',
    '南南西',
    '西南',
    '西南西',
    '西',
    '西北西',
    '西北',
    '北北西',
  ];
  return labels[Math.round(degrees / 22.5) % 16];
}

export function buildAlertMessage(
  camera: Camera,
  distanceM: number,
  speedKmh: number,
  mode: VehicleMode,
): string {
  const distance = roundDistance(distanceM);
  const modePrefix = mode === 'moto' ? '機車模式。' : '';
  const limit =
    camera.speedLimit > 0 ? `限速${camera.speedLimit}公里` : '';
  const speeding =
    speedKmh > camera.speedLimit &&
    (camera.type === '固定測速' || camera.type === '區間測速');

  let body: string;
  if (camera.type === '固定測速') {
    body = `前方${distance}公尺，固定測速，${limit}`;
  } else if (camera.type === '區間測速' && camera.name.includes('終點')) {
    body = `前方${distance}公尺，區間測速終點，${limit}`;
  } else if (camera.type === '區間測速') {
    body = `前方${distance}公尺，區間測速，${limit}`;
  } else if (camera.type === '科技執法-未依標線轉彎') {
    body = `前方${distance}公尺，科技執法，未依標線轉彎`;
  } else {
    body = `前方${distance}公尺，科技執法，請禮讓行人`;
  }

  const caution = speeding ? '。您已超速，請減速' : '';
  return `${modePrefix}${body}${caution}。`;
}
