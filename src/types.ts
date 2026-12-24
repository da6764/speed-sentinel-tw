export const CAMERA_TYPES = [
  '固定測速',
  '區間測速',
  '科技執法-未依標線轉彎',
  '科技執法-未禮讓行人',
] as const;

export type CameraType = (typeof CAMERA_TYPES)[number];

export type VehicleMode = 'car' | 'moto';

/** 測試用測速／科技執法點。座標為路段概略位置，不是主管機關公告點位。 */
export type Camera = {
  id: string;
  name: string;
  longitude: number;
  latitude: number;
  speedLimit: number;
  /** 行進方向，0 為北，90 為東，180 為南，270 為西。 */
  direction: number;
  type: CameraType;
};

export type PlanId = 'monthly' | 'yearly';

export type Entitlement = {
  isVip: boolean;
  source: 'none' | 'trial' | 'revenuecat';
  plan: PlanId | null;
  trialEndsAt: number | null;
  trialUsed: boolean;
};

export type Fix = {
  latitude: number;
  longitude: number;
  /** 公尺／秒。未知時為 null。 */
  speedMps: number | null;
  /** 0–360。未知時為 null。 */
  heading: number | null;
  accuracy: number | null;
  simulated: boolean;
};
