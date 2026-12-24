import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Switch, Alert, Modal } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { SectionSpeedState, TripRecord, getTripRecords, saveTripRecord, updateSectionSpeed, speakWarning } from '../src/lib/advancedFeatures';

export default function AdvancedToolboxScreen() {
  const [hudVisible, setHudVisible] = useState(false);
  const [autoSleep, setAutoSleep] = useState(true);
  const [trips, setTrips] = useState<TripRecord[]>([]);
  const [sectionState, setSectionState] = useState<SectionSpeedState>({
    active: false, name: '台84線 官田-渡頭 區間測速', speedLimit: 80, totalDistanceMeters: 3200,
    traveledMeters: 0, startTimeMs: Date.now(), currentAvgSpeed: 0, recommendedMaxSpeed: 80,
  });

  useEffect(() => { getTripRecords().then(setTrips); }, []);

  useEffect(() => {
    if (!sectionState.active) return;
    const timer = setInterval(() => {
      setSectionState((prev) => {
        const next = updateSectionSpeed(prev, 320, Date.now());
        if (next.currentAvgSpeed > next.speedLimit) {
          speakWarning(`注意，區間平均時速 ${next.currentAvgSpeed} 公里已偏高，建議減速至 ${next.recommendedMaxSpeed} 公里`);
        }
        if (next.traveledMeters >= next.totalDistanceMeters) {
          speakWarning('已通過區間測速終點，解除區間監控');
          return { ...next, active: false };
        }
        return next;
      });
    }, 2000);
    return () => clearInterval(timer);
  }, [sectionState.active]);

  const toggleSectionDemo = () => {
    if (!sectionState.active) {
      speakWarning('進入台84線區間測速路段，限速 80 公里，開始計算平均時速');
      setSectionState({
        active: true, name: '台84線 官田-渡頭 區間測速', speedLimit: 80, totalDistanceMeters: 3200,
        traveledMeters: 200, startTimeMs: Date.now() - 8000, currentAvgSpeed: 90, recommendedMaxSpeed: 76,
      });
    } else {
      setSectionState((p) => ({ ...p, active: false }));
    }
  };

  const addSampleTrip = async () => {
    await saveTripRecord({
      id: Date.now().toString(),
      startTime: new Date(Date.now() - 1800000).toLocaleString('zh-TW', { hour12: false }),
      endTime: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
      distanceKm: 18.4, maxSpeed: 88, avgSpeed: 62, cameraPassedCount: 5, overspeedAlertCount: 0,
    });
    setTrips(await getTripRecords());
    Alert.alert('已儲存行程紀錄', '已建立一筆行車軌跡與合規自檢紀錄。');
  };

  const copyTripProof = async (t: TripRecord) => {
    await Clipboard.setStringAsync(`【極速哨兵 行車自檢紀錄】\n時段：${t.startTime} ~ ${t.endTime}\n里程：${t.distanceKm} km｜均速：${t.avgSpeed}｜最高：${t.maxSpeed} km/h`);
    Alert.alert('已複製證明文字', '可直接貼上備存。');
  };

  return (
    <ScrollView style={s.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={s.header}>VIP 進階行車戰情室</Text>
      <View style={s.card}>
        <Text style={s.title}>⏱️ 區間測速「即時均速倒數」</Text>
        <Text style={s.desc}>自動計算進入區間後的平均車速，動態算出剩餘路段安全時速上限。</Text>
        {sectionState.active && (
          <View style={s.activeBox}>
            <Text style={s.activeTitle}>{sectionState.name}</Text>
            <Text style={s.statBig}>均速：{sectionState.currentAvgSpeed} km/h（限速 {sectionState.speedLimit}）</Text>
            <Text style={s.statSub}>建議車速 ≤ {sectionState.recommendedMaxSpeed} km/h</Text>
          </View>
        )}
        <TouchableOpacity style={s.btn} onPress={toggleSectionDemo}>
          <Text style={s.btnText}>{sectionState.active ? '停止區間測速模擬' : '▶ 模擬測試區間測速均速語音'}</Text>
        </TouchableOpacity>
      </View>

      <View style={s.card}>
        <Text style={s.title}>🚘 夜間 HUD 擋風玻璃鏡像模式</Text>
        <Text style={s.desc}>畫面水平鏡像翻轉，手機平放儀表板即可直接投影於前擋風玻璃。</Text>
        <TouchableOpacity style={[s.btn, { backgroundColor: '#0EA5E9' }]} onPress={() => setHudVisible(true)}>
          <Text style={s.btnText}>開啟 HUD 鏡像投影全螢幕</Text>
        </TouchableOpacity>
      </View>

      <View style={s.card}>
        <Text style={s.title}>⚡ 智慧省電與 iPhone 藍牙自動啟動</Text>
        <View style={s.row}>
          <Text style={s.desc}>車輛靜止超過 5 分鐘自動休眠省電</Text>
          <Switch value={autoSleep} onValueChange={setAutoSleep} />
        </View>
        <Text style={s.guide}>iPhone 捷徑自動化：打開「捷徑」→「自動化」→ 選「藍牙（車用音響）」→ 動作選「打開極速哨兵」，上車即自動偵測！</Text>
      </View>

      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.title}>📍 行車軌跡與自檢紀錄</Text>
          <TouchableOpacity onPress={addSampleTrip}><Text style={{ color: '#38BDF8', fontWeight: '700' }}>+ 模擬紀錄</Text></TouchableOpacity>
        </View>
        {trips.map((t) => (
          <View key={t.id} style={s.tripItem}>
            <Text style={s.tripTime}>{t.startTime} ~ {t.endTime}</Text>
            <Text style={s.tripStat}>里程 {t.distanceKm} km｜均速 {t.avgSpeed}｜最高 {t.maxSpeed} km/h</Text>
            <TouchableOpacity onPress={() => copyTripProof(t)}><Text style={{ color: '#38BDF8', fontSize: 12 }}>複製證明文字</Text></TouchableOpacity>
          </View>
        ))}
      </View>

      <Modal visible={hudVisible} animationType="fade">
        <View style={s.hudBg}>
          <TouchableOpacity style={s.closeBtn} onPress={() => setHudVisible(false)}>
            <Text style={{ color: '#FFF', fontWeight: '700' }}>✕ 關閉 HUD</Text>
          </TouchableOpacity>
          <View style={{ transform: [{ scaleX: -1 }], alignItems: 'center' }}>
            <Text style={{ color: '#00FF88', fontSize: 110, fontWeight: '900' }}>{sectionState.active ? 86 : 64}</Text>
            <Text style={{ color: '#00FF88', fontSize: 20, fontWeight: '700' }}>KM/H（限速 {sectionState.speedLimit}）</Text>
            <Text style={{ color: '#FF9500', fontSize: 22, fontWeight: '800', marginTop: 20 }}>前方 380 公尺 科技執法</Text>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F19', padding: 16 },
  header: { color: '#FFF', fontSize: 24, fontWeight: '800', marginTop: 44, marginBottom: 16 },
  card: { backgroundColor: '#151C2C', borderRadius: 16, padding: 16, marginBottom: 16 },
  title: { color: '#FFF', fontSize: 18, fontWeight: '700', marginBottom: 6 },
  desc: { color: '#94A3B8', fontSize: 14, marginBottom: 10 },
  btn: { backgroundColor: '#F97316', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  activeBox: { backgroundColor: '#1E293B', padding: 12, borderRadius: 10, marginBottom: 12 },
  activeTitle: { color: '#38BDF8', fontWeight: '700' },
  statBig: { color: '#FFF', fontWeight: '800', fontSize: 17, marginTop: 4 },
  statSub: { color: '#CBD5E1', fontSize: 13, marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  guide: { color: '#FBBF24', fontSize: 13, lineHeight: 19, backgroundColor: '#0F172A', padding: 10, borderRadius: 8 },
  tripItem: { backgroundColor: '#0F172A', padding: 10, borderRadius: 8, marginTop: 8 },
  tripTime: { color: '#94A3B8', fontSize: 12 },
  tripStat: { color: '#FFF', fontSize: 14, fontWeight: '600', marginVertical: 4 },
  hudBg: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  closeBtn: { position: 'absolute', top: 52, right: 20, backgroundColor: '#222', padding: 10, borderRadius: 16 },
});
