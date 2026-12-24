import { useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bike, Car, Lock, Radar } from 'lucide-react-native';
import { AdBanner } from '../src/components/AdBanner';
import { cameras } from '../src/data/cameras';
import { headingLabel, rankCameras } from '../src/lib/alerts';
import { effectiveMode, setVehicleMode, startDetection, stopDetection } from '../src/lib/radar';
import { useRadar } from '../src/lib/useRadar';
import { colors } from '../src/theme';
import type { VehicleMode } from '../src/types';

export default function DriveScreen() {
  const router = useRouter();
  const radar = useRadar();
  const mode = effectiveMode(radar);
  const { width } = useWindowDimensions();
  const speedSize = Math.min(148, Math.round(width * 0.36));

  const ranked = useMemo(() => {
    if (radar.latitude == null || radar.longitude == null) {
      return [];
    }
    return rankCameras(
      { latitude: radar.latitude, longitude: radar.longitude, heading: radar.heading },
      cameras,
      radar.entitlement,
    );
  }, [radar.latitude, radar.longitude, radar.heading, radar.entitlement]);

  const threat = ranked.find((item) => item.approach.matched);
  const speeding =
    threat != null &&
    radar.speedKmh > threat.camera.speedLimit &&
    (threat.camera.type === '固定測速' || threat.camera.type === '區間測速');

  async function onMode(next: VehicleMode) {
    try {
      await setVehicleMode(next);
    } catch {
      router.push('/vip');
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        bounces={false}
      >
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.brand}>極速哨兵</Text>
            <Text style={styles.subtitle}>測速與科技執法語音雷達</Text>
          </View>
          <Radar color={radar.running ? colors.green : colors.muted} size={36} strokeWidth={2.4} />
        </View>

        <View style={[styles.status, radar.running ? styles.statusOn : styles.statusOff]}>
          <View style={[styles.dot, { backgroundColor: radar.running ? colors.green : colors.muted }]} />
          <Text style={styles.statusText}>{radar.statusText}</Text>
        </View>

        <View style={styles.speedBlock}>
          <Text style={[styles.speed, speeding && styles.speedHot, { fontSize: speedSize, lineHeight: speedSize + 8 }]}>
            {radar.ready ? radar.speedKmh : '--'}
          </Text>
          <Text style={styles.unit}>km/h</Text>
          <Text style={styles.heading}>
            {radar.heading == null
              ? '等待行進方向'
              : `${headingLabel(radar.heading)}  ${Math.round(radar.heading)}°`}
            {radar.simulated ? '  ・模擬' : ''}
          </Text>
          <Text style={[styles.limit, threat && styles.limitHot]}>
            {threat
              ? `${threat.voiceLocked ? 'VIP・' : ''}${threat.camera.type}  限速 ${threat.camera.speedLimit}`
              : radar.heading == null
                ? '開始行駛後比對前方 600 公尺'
                : '前方 600 公尺同向淨空'}
          </Text>
        </View>

        <View style={styles.modeRow}>
          <ModeButton
            label="汽車模式"
            selected={mode === 'car'}
            icon={<Car color={mode === 'car' ? colors.bg : colors.cyan} size={28} strokeWidth={2.4} />}
            onPress={() => void onMode('car')}
          />
          <ModeButton
            label="機車模式"
            selected={mode === 'moto'}
            locked={!radar.entitlement.isVip}
            icon={
              radar.entitlement.isVip ? (
                <Bike color={mode === 'moto' ? colors.bg : colors.cyan} size={28} strokeWidth={2.4} />
              ) : (
                <Lock color={colors.locked} size={26} strokeWidth={2.4} />
              )
            }
            onPress={() => void onMode('moto')}
          />
        </View>

        <Pressable
          disabled={radar.busy}
          onPress={() => void (radar.running ? stopDetection() : startDetection())}
          style={[styles.power, radar.running ? styles.powerStop : styles.powerStart, radar.busy && styles.disabled]}
        >
          <Text style={[styles.powerText, radar.running && styles.powerTextStop]}>
            {radar.busy ? '請稍候' : radar.running ? '停止偵測' : '啟動偵測'}
          </Text>
        </Pressable>

        {radar.lastMessage ? (
          <View style={styles.alert}>
            <Text style={styles.alertKicker}>最近播報</Text>
            <Text style={styles.alertBody}>{radar.lastMessage}</Text>
          </View>
        ) : null}

        {radar.vipSkipped ? (
          <Pressable onPress={() => router.push('/vip')} style={styles.vipHint}>
            <Text style={styles.vipHintText}>前方有科技執法點。細項語音要開 VIP 才會播。</Text>
          </Pressable>
        ) : null}

        {radar.error ? <Text style={styles.error}>{radar.error}</Text> : null}

        <AdBanner visible={radar.ready && !radar.entitlement.isVip} />
        <Text style={styles.disclaimer}>
          內建點位是路段測試資料，用來確認距離、方向與語音，不是警察機關公告的執法位置。請以號誌與速限標誌為準。
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function ModeButton({
  label,
  selected,
  locked,
  icon,
  onPress,
}: {
  label: string;
  selected: boolean;
  locked?: boolean;
  icon: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.mode, selected && styles.modeOn, locked && styles.modeLocked]}>
      {icon}
      <Text style={[styles.modeLabel, selected && styles.modeLabelOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  headerCopy: {
    flex: 1,
  },
  brand: {
    color: colors.cyan,
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 1,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  status: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusOn: {
    backgroundColor: colors.greenDim,
    borderColor: '#246332',
  },
  statusOff: {
    backgroundColor: colors.panel,
    borderColor: colors.line,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  statusText: {
    flex: 1,
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  speedBlock: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  speed: {
    color: colors.cyan,
    fontSize: 148,
    lineHeight: 156,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: -4,
  },
  speedHot: {
    color: colors.red,
  },
  unit: {
    color: colors.muted,
    fontSize: 28,
    fontWeight: '800',
    marginTop: -8,
  },
  heading: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 8,
  },
  limit: {
    color: colors.cyan,
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: 8,
  },
  limitHot: {
    color: colors.amber,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  mode: {
    flex: 1,
    minHeight: 76,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  modeOn: {
    backgroundColor: colors.cyan,
    borderColor: colors.cyan,
  },
  modeLocked: {
    borderColor: '#4C3A68',
  },
  modeLabel: {
    color: colors.cyan,
    fontSize: 20,
    fontWeight: '900',
  },
  modeLabelOn: {
    color: colors.bg,
  },
  power: {
    minHeight: 76,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  powerStart: {
    backgroundColor: colors.green,
  },
  powerStop: {
    backgroundColor: colors.red,
  },
  disabled: {
    opacity: 0.6,
  },
  powerText: {
    color: '#06210F',
    fontSize: 32,
    fontWeight: '900',
  },
  powerTextStop: {
    color: '#FFF8F8',
  },
  alert: {
    backgroundColor: colors.amberDim,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#6A5420',
    padding: 16,
    gap: 6,
  },
  alertKicker: {
    color: colors.amber,
    fontSize: 16,
    fontWeight: '800',
  },
  alertBody: {
    color: colors.text,
    fontSize: 26,
    lineHeight: 36,
    fontWeight: '800',
  },
  vipHint: {
    backgroundColor: '#241433',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#5B3A78',
  },
  vipHintText: {
    color: colors.locked,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 28,
  },
  error: {
    color: colors.amber,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '700',
  },
  disclaimer: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
});
