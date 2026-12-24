import { cameras } from '../src/data/cameras';
import { buildAlertMessage, rankCameras } from '../src/lib/alerts';
import { runGeoSelfCheck, ALERT_RADIUS_M, destinationPoint } from '../src/lib/geo';
const freeEntitlement = {
  isVip: false,
  source: 'none' as const,
  plan: null,
  trialEndsAt: null,
  trialUsed: false,
};

runGeoSelfCheck();

const camera = cameras.find((item) => item.id === 'fwy1-linkou-s');
if (!camera) {
  throw new Error('缺少林口測試點');
}

const from = destinationPoint(camera.latitude, camera.longitude, (camera.direction + 180) % 360, 450);
const ranked = rankCameras(
  { latitude: from.latitude, longitude: from.longitude, heading: camera.direction },
  cameras,
  freeEntitlement,
);
const hit = ranked.find((item) => item.camera.id === camera.id);
if (!hit?.approach.matched || hit.approach.distanceM > ALERT_RADIUS_M) {
  throw new Error(`林口南下模擬未命中：${hit?.approach.distanceM}`);
}

const message = buildAlertMessage(camera, hit.approach.distanceM, 118, 'car');
if (!message.includes('固定測速') || !message.includes('限速110')) {
  throw new Error(message);
}

const tech = cameras.find((item) => item.id === 'tpe-zhongxiao-fuxing-e');
if (!tech) {
  throw new Error('缺少科技執法測試點');
}
const techFrom = destinationPoint(tech.latitude, tech.longitude, (tech.direction + 180) % 360, 400);
const techRank = rankCameras(
  { latitude: techFrom.latitude, longitude: techFrom.longitude, heading: tech.direction },
  [tech],
  freeEntitlement,
);
if (!techRank[0]?.approach.matched || !techRank[0].voiceLocked) {
  throw new Error('免費版的科技執法點應可命中但鎖定語音');
}

const vipRank = rankCameras(
  { latitude: techFrom.latitude, longitude: techFrom.longitude, heading: tech.direction },
  [tech],
  { ...freeEntitlement, isVip: true, source: 'trial' as const },
);
if (vipRank[0]?.voiceLocked) {
  throw new Error('VIP 不應鎖科技執法語音');
}

console.log(`geo ok · ${cameras.length} 個測試點 · ${message}`);
