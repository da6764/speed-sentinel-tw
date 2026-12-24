import { useSyncExternalStore } from 'react';
import { getRadarSnapshot, subscribeRadar, type RadarSnapshot } from './radar';

export function useRadar(): RadarSnapshot {
  return useSyncExternalStore(subscribeRadar, getRadarSnapshot, getRadarSnapshot);
}
