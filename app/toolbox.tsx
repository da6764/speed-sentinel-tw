import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Modal, Share, Alert, Switch, TextInput } from 'react-native';
import { launchTurnByTurnNav } from '../src/lib/navigation';
import { useAutoFloatingOnBackground } from '../src/lib/autoPipBridge';
import {
  SectionSpeedState, UserSettings, DEFAULT_SETTINGS,
  getUserSettings, saveUserSettings, syncRemoteCameras, getSavedAmount, addSavedRecord, updateSectionSpeed, speakWarning
} from '../src/lib/advancedFeatures';
import { MiniFloatingWidget } from '../src/components/MiniFloatingWidget';

export default function ToolboxScreen() {
  const [syncText, setSyncText] = useState('正在檢查雲端資料庫...');
  const [savings, setSavings] = useState({ count: 12, ntd: 19200 });
  const [cfg, setCfg] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [hud, setHud] = useState(false);
  const [miniMode, setMiniMode] = useState(false);
  useAutoFloatingOnBackground(true, () => setMiniMode(true));
  const [destInput, setDestInput] = useState("");
  const [flash, setFlash] = useState(false);
  const [sec, setSec] = useState<SectionSpeedState>({
    active: false, name: '台84線 官田-渡頭 區間測速', speedLimit: 80, totalDistanceMeters: 3200,
    traveledMeters: 0, startTimeMs: Date.now(), currentAvgSpeed: 0, recommendedMaxSpeed: 80,
  });

  useEffect(() => {
    syncRemoteCameras().then(setSyncText);
    getSavedAmount().then(setSavings);
    getUserSettings().then(setCfg);
  }, []);

  const updateCfg = async (patch: Partial<UserSettings>) => {
    const next = { ...cfg, ...patch };
    setCfg(next);
    await saveUserSettings(next);
  };

  useEffect(() => {
    if (!sec.active) return;
    const t = setInterval(() => {
      setSec((p) => {
        const n = updateSectionSpeed(p, 350, Date.now());
        if (n.currentAvgSpeed > n.speedLimit) speakWarning(`注意，區間測速 ${n.currentAvgSpeed} 公里已偏高，請減速至 ${n.recommendedMaxSpeed}`, true);
        if (n.traveledMeters >= n.totalDistanceMeters) { speakWarning('已通過區間測速終點'); return { ...n, active: false }; }
        return n;
      });
    }, 2000);
    return () => clearInterval(t);
  }, [sec.active]);

  const runVoiceDemo = () => {
    speakWarning(`前方 ${cfg.alertDistanceMeters} 公尺有路口科技執法，限速 50 公里`, false);
    setTimeout(() => { setFlash(true); speakWarning('注意超速！前方 250 公尺科技執法，請減速', true); setTimeout(() => setFlash(false), 1500); }, 3200);
    setTimeout(async () => { speakWarning('叮咚，已安全通過執法路段'); setSavings(await addSavedRecord(1800)); }, 6500);
  };

  const distOptions = [500, 700, 1000] as const;
  const tolOptions = [0, 5, 10] as const;

  return (
    <View style={[{ flex: 1, backgroundColor: '#0B0F19' }, flash && { borderWidth: 6, borderColor: '#FF3B30' }]}>
      <ScrollView style={{ flex: 1, padding: 16 }} contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={s.h1}>戰情室與駕駛設置</Text>

        <TouchableOpacity style={s.syncBar} onPress={async () => { const r = await syncRemoteCameras(); setSyncText(r); Alert.alert('同步完成', r); }}>
          <Text style={s.syncTxt}>🟢 {syncText}（點此手動同步）</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[s.btn, { backgroundColor: '#8B5CF6', marginBottom: 14 }]} onPress={() => setMiniMode(true)}>
          <Text style={s.btnTxt}>🪟 啟動縮小懸浮窗(可拖曳)</Text>
        </TouchableOpacity>

        
        <View style={[s.card, { borderColor: '#10B981', borderWidth: 1 }]}>
          <Text style={s.title}>🧭 一鍵呼叫導航（自動縮小背景測速）</Text>
          <TextInput
            value={destInput}
            onChangeText={setDestInput}
            placeholder="輸入目的地（例如：台南高鐵站、國道服務區）"
            placeholderTextColor="#64748B"
            style={{ backgroundColor: '#0F172A', color: '#FFF', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: '#334155', marginBottom: 8 }}
          />
          <View style={s.segRow}>
            <TouchableOpacity style={s.segBtn} onPress={() => { setMiniMode(true); launchTurnByTurnNav('附近加油站'); }}>
              <Text style={s.segTxt}>⛽ 附近加油站</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.segBtn} onPress={() => { setMiniMode(true); launchTurnByTurnNav('附近便利商店'); }}>
              <Text style={s.segTxt}>🏪 附近超商</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.segBtn} onPress={() => { setMiniMode(true); launchTurnByTurnNav('附近停車場'); }}>
              <Text style={s.segTxt}>🅿️ 附近停車場</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[s.btn, { backgroundColor: '#10B981' }]}
            onPress={() => {
              if (!destInput.trim()) { Alert.alert('請輸入目的地', '請先輸入想去的地方，或直接點上方快捷按鈕！'); return; }
              setMiniMode(true);
              launchTurnByTurnNav(destInput);
            }}
          >
            <Text style={s.btnTxt}>🚀 開始導航並縮小《極速哨兵》</Text>
          </TouchableOpacity>
        </View>

        <View style={[s.card, { borderColor: '#38BDF8', borderWidth: 1 }]}>
          <Text style={s.title}>⚙️ 駕駛設置與省電模式</Text>

          <Text style={s.label}>1. GPS 定位精準度與功耗模式</Text>
          <View style={s.segRow}>
            <TouchableOpacity style={[s.segBtn, cfg.gpsPrecisionMode === 'high' && s.segActive]} onPress={() => updateCfg({ gpsPrecisionMode: 'high' })}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[s.segTxt, cfg.gpsPrecisionMode === 'high' && s.segTxtActive]}>高精準 1秒</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.segBtn, cfg.gpsPrecisionMode === 'balanced' && s.segActive]} onPress={() => updateCfg({ gpsPrecisionMode: 'balanced' })}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[s.segTxt, cfg.gpsPrecisionMode === 'balanced' && s.segTxtActive]}>智慧平衡 2秒</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.segBtn, cfg.gpsPrecisionMode === 'eco' && s.segActive]} onPress={() => updateCfg({ gpsPrecisionMode: 'eco' })}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[s.segTxt, cfg.gpsPrecisionMode === 'eco' && s.segTxtActive]}>長途省電 4秒</Text>
            </TouchableOpacity>
          </View>

          <Text style={s.label}>2. 語音提前警示距離（目前：{cfg.alertDistanceMeters} 公尺）</Text>
          <View style={s.segRow}>
            {distOptions.map((d) => (
              <TouchableOpacity key={d} style={[s.segBtn, cfg.alertDistanceMeters === d && s.segActive]} onPress={() => updateCfg({ alertDistanceMeters: d })}>
                <Text numberOfLines={1} style={[s.segTxt, cfg.alertDistanceMeters === d && s.segTxtActive]}>{d}m</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={s.label}>3. 超速寬限值警告（超過限速 +{cfg.overspeedTolerance} km/h）</Text>
          <View style={s.segRow}>
            {tolOptions.map((tol) => (
              <TouchableOpacity key={tol} style={[s.segBtn, cfg.overspeedTolerance === tol && s.segActive]} onPress={() => updateCfg({ overspeedTolerance: tol })}>
                <Text numberOfLines={1} style={[s.segTxt, cfg.overspeedTolerance === tol && s.segTxtActive]}>+{tol} km/h</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={s.label}>4. 語音播報語速</Text>
          <View style={s.segRow}>
            <TouchableOpacity style={[s.segBtn, cfg.speechRate === 1.0 && s.segActive]} onPress={() => { updateCfg({ speechRate: 1.0 }); speakWarning('已切換為標準語速'); }}>
              <Text numberOfLines={1} style={[s.segTxt, cfg.speechRate === 1.0 && s.segTxtActive]}>標準 (1.0x)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.segBtn, cfg.speechRate === 1.2 && s.segActive]} onPress={() => { updateCfg({ speechRate: 1.2 }); speakWarning('已切換為快速播報語速'); }}>
              <Text numberOfLines={1} style={[s.segTxt, cfg.speechRate === 1.2 && s.segTxtActive]}>快速 (1.2x)</Text>
            </TouchableOpacity>
          </View>

          <Text style={[s.label, { marginTop: 10 }]}>5. 省電與執法項目過濾開關</Text>
          <View style={s.swRow}><Text style={s.swTxt}>靜止超過 5 分鐘自動省電休眠</Text><Switch value={cfg.autoIdleSleep} onValueChange={(v) => updateCfg({ autoIdleSleep: v })} /></View>
          <View style={s.swRow}><Text style={s.swTxt}>行車時保持螢幕恆亮不休眠</Text><Switch value={cfg.keepScreenAwake} onValueChange={(v) => updateCfg({ keepScreenAwake: v })} /></View>
          <View style={s.swRow}><Text style={s.swTxt}>固定式與區間測速照相</Text><Switch value={cfg.enableFixedSpeed} onValueChange={(v) => updateCfg({ enableFixedSpeed: v })} /></View>
          <View style={s.swRow}><Text style={s.swTxt}>路口科技執法（未禮讓行人/標線）</Text><Switch value={cfg.enableTechEnforcement} onValueChange={(v) => updateCfg({ enableTechEnforcement: v })} /></View>
          <View style={s.swRow}><Text style={s.swTxt}>違規停車自動偵測路段</Text><Switch value={cfg.enableParkingDetect} onValueChange={(v) => updateCfg({ enableParkingDetect: v })} /></View>
          <View style={s.swRow}><Text style={s.swTxt}>環保局高噪音車輛照相</Text><Switch value={cfg.enableNoiseCamera} onValueChange={(v) => updateCfg({ enableNoiseCamera: v })} /></View>
        </View>

        <View style={s.card}>
          <Text style={s.title}>💰 累計省下罰單戰績</Text>
          <Text style={s.bigGold}>NT$ {savings.ntd.toLocaleString()}</Text>
          <Text style={s.sub}>已安全通過 {savings.count} 處執法點（零紅單）</Text>
          <TouchableOpacity style={[s.btn, { backgroundColor: '#F59E0B' }]} onPress={() => Share.share({ message: `我用《極速哨兵》安全通過 ${savings.count} 處測速與科技執法，累計省下約 NT$${savings.ntd.toLocaleString()} 元罰單！` })}>
            <Text style={s.btnTxt}>📤 分享省錢戰績卡片</Text>
          </TouchableOpacity>
        </View>

        <View style={s.card}>
          <Text style={s.title}>🔊 三段式漸進語音＋超速紅框警示</Text>
          <TouchableOpacity style={[s.btn, { backgroundColor: '#EF4444' }]} onPress={runVoiceDemo}>
            <Text style={s.btnTxt}>▶ 試聽 {cfg.alertDistanceMeters}m → 250m → 通過提示音</Text>
          </TouchableOpacity>
        </View>

        <View style={s.card}>
          <Text style={s.title}>⏱️ 區間測速即時監控</Text>
          {sec.active && <Text style={s.info}>區間測速 {sec.currentAvgSpeed} km/h｜建議 ≤ {sec.recommendedMaxSpeed} km/h</Text>}
          <TouchableOpacity style={s.btn} onPress={() => setSec((p) => p.active ? { ...p, active: false } : { ...p, active: true, traveledMeters: 200, startTimeMs: Date.now() - 8000, currentAvgSpeed: 90, recommendedMaxSpeed: 76 })}>
            <Text style={s.btnTxt}>{sec.active ? '停止區間模擬' : '▶ 模擬台84線區間測速'}</Text>
          </TouchableOpacity>
        </View>

        <View style={s.card}>
          <Text style={s.title}>🚘 夜間 HUD 擋風玻璃鏡像投影</Text>
          <TouchableOpacity style={[s.btn, { backgroundColor: '#0EA5E9' }]} onPress={() => setHud(true)}>
            <Text style={s.btnTxt}>開啟 HUD 鏡像全螢幕</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <MiniFloatingWidget visible={miniMode} speed={sec.active ? 86 : 64} limit={80} alertText="450m 路口科技執法" onExpand={() => setMiniMode(false)} />

      <Modal visible={hud} animationType="fade">
        <View style={s.hudBg}>
          <TouchableOpacity style={s.closeBtn} onPress={() => setHud(false)}><Text style={{ color: '#FFF' }}>✕ 關閉 HUD</Text></TouchableOpacity>
          <View style={{ transform: [{ scaleX: -1 }], alignItems: 'center' }}>
            <Text style={{ color: '#00FF88', fontSize: 110, fontWeight: '900' }}>{sec.active ? 86 : 64}</Text>
            <Text style={{ color: '#FF9500', fontSize: 22, fontWeight: '800', marginTop: 16 }}>前方 380m 科技執法</Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: '#FFF', fontSize: 24, fontWeight: '800', marginTop: 44, marginBottom: 12 },
syncBar: { backgroundColor: '#0F291E', padding: 12, borderRadius: 12, marginBottom: 14, borderWidth: 1, borderColor: '#10B981' },
syncTxt: { color: '#34D399', fontSize: 13, fontWeight: '700' },
card: { backgroundColor: '#151C2C', borderRadius: 16, padding: 16, marginBottom: 14 },
title: { color: '#FFF', fontSize: 17, fontWeight: '700', marginBottom: 10 },
label: { color: '#CBD5E1', fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 4 },
segRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
segBtn: { flex: 1, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 10, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#334155' },
segActive: { backgroundColor: '#38BDF8', borderColor: '#38BDF8' },
segTxt: { color: '#94A3B8', fontWeight: '700', fontSize: 12 },
segTxtActive: { color: '#0B0F19' },
swRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#1E293B' },
swTxt: { color: '#E2E8F0', fontSize: 14 },
bigGold: { color: '#FBBF24', fontSize: 32, fontWeight: '900' },
sub: { color: '#94A3B8', fontSize: 13, marginBottom: 10 },
info: { color: '#38BDF8', fontSize: 16, fontWeight: '800', marginBottom: 10 },
btn: { backgroundColor: '#F97316', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
btnTxt: { color: '#FFF', fontSize: 15, fontWeight: '700' },
hudBg: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
closeBtn: { position: 'absolute', top: 52, right: 20, backgroundColor: '#222', padding: 10, borderRadius: 16 },
});
