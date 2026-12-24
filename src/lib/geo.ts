const EARTH_RADIUS_M = 6_371_000;

export const ALERT_RADIUS_M = 600;
export const HEADING_TOLERANCE_DEG = 30;

export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

/** 兩點球面距離（公尺）。 */
export function haversineMeters(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
): number {
  const phiA = toRadians(latitudeA);
  const phiB = toRadians(latitudeB);
  const deltaPhi = toRadians(latitudeB - latitudeA);
  const deltaLambda = toRadians(longitudeB - longitudeA);
  const a =
    Math.sin(deltaPhi / 2) ** 2 +
    Math.cos(phiA) * Math.cos(phiB) * Math.sin(deltaLambda / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** 由 A 指向 B 的起始方位角，0–360。 */
export function bearingDegrees(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
): number {
  const phiA = toRadians(latitudeA);
  const phiB = toRadians(latitudeB);
  const deltaLambda = toRadians(longitudeB - longitudeA);
  const y = Math.sin(deltaLambda) * Math.cos(phiB);
  const x =
    Math.cos(phiA) * Math.sin(phiB) -
    Math.sin(phiA) * Math.cos(phiB) * Math.cos(deltaLambda);
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

/** 兩個航向的最小夾角，0–180。 */
export function angleDelta(headingA: number, headingB: number): number {
  const delta = Math.abs(headingA - headingB) % 360;
  return delta > 180 ? 360 - delta : delta;
}

export function destinationPoint(
  latitude: number,
  longitude: number,
  bearing: number,
  distanceM: number,
): { latitude: number; longitude: number } {
  const angular = distanceM / EARTH_RADIUS_M;
  const theta = toRadians(bearing);
  const phi = toRadians(latitude);
  const lambda = toRadians(longitude);
  const phi2 = Math.asin(
    Math.sin(phi) * Math.cos(angular) + Math.cos(phi) * Math.sin(angular) * Math.cos(theta),
  );
  const lambda2 =
    lambda +
    Math.atan2(
      Math.sin(theta) * Math.sin(angular) * Math.cos(phi),
      Math.cos(angular) - Math.sin(phi) * Math.sin(phi2),
    );
  return { latitude: toDegrees(phi2), longitude: toDegrees(lambda2) };
}

export type ApproachResult = {
  distanceM: number;
  bearing: number;
  sameDirection: boolean;
  ahead: boolean;
  matched: boolean;
};

/**
 * 車輛須在測速點 600 公尺內，測速點在車頭前方 ±30 度，
 * 且測速點紀錄的行進方向與車頭夾角也在 ±30 度內。
 */
export function evaluateApproach(
  vehicle: { latitude: number; longitude: number; heading: number | null },
  camera: { latitude: number; longitude: number; direction: number },
): ApproachResult {
  const distanceM = haversineMeters(
    vehicle.latitude,
    vehicle.longitude,
    camera.latitude,
    camera.longitude,
  );
  const bearing = bearingDegrees(
    vehicle.latitude,
    vehicle.longitude,
    camera.latitude,
    camera.longitude,
  );
  const heading = vehicle.heading;
  if (heading == null || heading < 0 || heading > 360) {
    return { distanceM, bearing, sameDirection: false, ahead: false, matched: false };
  }
  const sameDirection = angleDelta(heading, camera.direction) <= HEADING_TOLERANCE_DEG;
  const ahead = angleDelta(heading, bearing) <= HEADING_TOLERANCE_DEG;
  return {
    distanceM,
    bearing,
    sameDirection,
    ahead,
    matched: distanceM <= ALERT_RADIUS_M && sameDirection && ahead,
  };
}

export function runGeoSelfCheck(): void {
  const oneDegree = haversineMeters(25, 121, 26, 121);
  if (oneDegree < 110_000 || oneDegree > 112_000) {
    throw new Error(`緯度 1 度距離異常：${oneDegree}`);
  }
  if (haversineMeters(25, 121, 25, 121) > 0.001) {
    throw new Error('同一點距離應為 0');
  }
  if (angleDelta(10, 350) !== 20) {
    throw new Error(`夾角計算錯誤：${angleDelta(10, 350)}`);
  }
  if (angleDelta(0, 180) !== 180) {
    throw new Error('180 度夾角計算錯誤');
  }

  const ahead = destinationPoint(25, 121.5, 0, 450);
  const distance = haversineMeters(25, 121.5, ahead.latitude, ahead.longitude);
  if (Math.abs(distance - 450) > 5) {
    throw new Error(`向前投影距離異常：${distance}`);
  }
  const bearing = bearingDegrees(25, 121.5, ahead.latitude, ahead.longitude);
  if (angleDelta(bearing, 0) > 2) {
    throw new Error(`方位角異常：${bearing}`);
  }

  const matched = evaluateApproach(
    { latitude: 25, longitude: 121.5, heading: 8 },
    { latitude: ahead.latitude, longitude: ahead.longitude, direction: 350 },
  );
  if (!matched.matched) {
    throw new Error('同向且在前方的點位應觸發');
  }

  const behind = evaluateApproach(
    { latitude: 25, longitude: 121.5, heading: 180 },
    { latitude: ahead.latitude, longitude: ahead.longitude, direction: 180 },
  );
  if (behind.matched) {
    throw new Error('點位在車後時不應觸發');
  }

  const oppositeFlow = evaluateApproach(
    { latitude: 25, longitude: 121.5, heading: 0 },
    { latitude: ahead.latitude, longitude: ahead.longitude, direction: 180 },
  );
  if (oppositeFlow.matched) {
    throw new Error('對向車道不應觸發');
  }

  const far = destinationPoint(25, 121.5, 0, 900);
  const tooFar = evaluateApproach(
    { latitude: 25, longitude: 121.5, heading: 0 },
    { latitude: far.latitude, longitude: far.longitude, direction: 0 },
  );
  if (tooFar.matched) {
    throw new Error('超過 600 公尺不應觸發');
  }
}
