import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock, Volume2 } from 'lucide-react-native';
import { AdBanner } from '../src/components/AdBanner';
import { cameras } from '../src/data/cameras';
import { formatDistance, isTechCamera, rankCameras, voiceLocked } from '../src/lib/alerts';
import { simulateCamera } from '../src/lib/radar';
import { useRadar } from '../src/lib/useRadar';
import { colors } from '../src/theme';
import type { Camera, CameraType } from '../src/types';

type Filter = 'all' | 'fixed' | 'section' | 'tech';

const filters: { id: Filter; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'fixed', label: '固定' },
  { id: 'section', label: '區間' },
  { id: 'tech', label: '科技執法' },
];

function matches(type: CameraType, filter: Filter): boolean {
  if (filter === 'all') return true;
  if (filter === 'fixed') return type === '固定測速';
  if (filter === 'section') return type === '區間測速';
  return type.startsWith('科技執法');
}

export default function CamerasScreen() {
  const radar = useRadar();
  const [filter, setFilter] = useState<Filter>('all');
  const [pending, setPending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ranked = useMemo(() => {
    if (radar.latitude == null || radar.longitude == null) {
      return cameras.slice(0, 50).map((camera) => ({ camera, distanceM: null as number | null, sameDirection: false }));
    }
    return rankCameras(
      { latitude: radar.latitude, longitude: radar.longitude, heading: radar.heading },
      cameras,
      radar.entitlement,
    ).map((item) => ({
      camera: item.camera,
      distanceM: item.approach.distanceM,
      sameDirection: item.approach.sameDirection,
    }));
  }, [radar.latitude, radar.longitude, radar.heading, radar.entitlement]);

  const visible = ranked.filter((item) => matches(item.camera.type, filter));

  async function runSimulation(cameraId: string, audition = false) {
    setPending(cameraId);
    setError(null);
    try {
      const message = await simulateCamera(cameraId, { audition });
      setFeedback(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '模擬失敗');
    } finally {
      setPending(null);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>點位與模擬</Text>
        <Text style={styles.lead}>
          在家不用開車。按下按鈕後，會把車子放到該點前方 450 公尺、同向駛近，並直接播報。
        </Text>

        <Pressable
          disabled={pending != null}
          onPress={() => void runSimulation('fwy1-linkou-s')}
          style={[styles.primary, pending != null && styles.disabled]}
        >
          <Volume2 color={colors.bg} size={28} strokeWidth={2.6} />
          <Text style={styles.primaryText}>
            {pending === 'fwy1-linkou-s' ? '播報中' : '一鍵模擬固定測速'}
          </Text>
        </Pressable>

        <View style={styles.pair}>
          <Pressable
            disabled={pending != null}
            onPress={() => void runSimulation('t84-guantian-w-start')}
            style={[styles.secondary, pending != null && styles.disabled]}
          >
            <Text style={styles.secondaryText}>模擬區間測速</Text>
          </Pressable>
          <Pressable
            disabled={pending != null}
            onPress={() => void runSimulation('tpe-zhongxiao-fuxing-e', true)}
            style={[styles.secondary, pending != null && styles.disabled]}
          >
            <Text style={styles.secondaryText}>試聽科技執法</Text>
          </Pressable>
        </View>

        {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.filters}>
          {filters.slice(0, 50).map((item) => {
            const active = filter === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setFilter(item.id)}
                style={[styles.chip, active && styles.chipOn]}
              >
                <Text style={[styles.chipText, active && styles.chipTextOn]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.count}>
          {visible.length} 個執法點
          {radar.latitude == null ? '・尚未定位，距離先不顯示' : '・由近到遠'}
        </Text>

        {visible.slice(0, 50).map((item) => (
          <CameraRow
            key={item.camera.id}
            camera={item.camera}
            distanceM={item.distanceM}
            sameDirection={item.sameDirection}
            headingKnown={radar.heading != null}
            locked={voiceLocked(item.camera, radar.entitlement)}
            busy={pending === item.camera.id}
            onPress={() =>
              void runSimulation(item.camera.id, isTechCamera(item.camera) && !radar.entitlement.isVip)
            }
          />
        ))}

        <AdBanner visible={!radar.entitlement.isVip} />
      </ScrollView>
    </SafeAreaView>
  );
}

function CameraRow({
  camera,
  distanceM,
  sameDirection,
  headingKnown,
  locked,
  busy,
  onPress,
}: {
  camera: Camera;
  distanceM: number | null;
  sameDirection: boolean;
  headingKnown: boolean;
  locked: boolean;
  busy: boolean;
  onPress: () => void;
}) {
  const tone =
    camera.type === '固定測速' ? colors.cyan : camera.type === '區間測速' ? colors.amber : colors.locked;
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={styles.rowTop}>
        <Text style={[styles.badge, { color: tone }]}>{camera.type}</Text>
        <Text style={styles.distance}>{busy ? '播報中' : distanceM == null ? '—' : formatDistance(distanceM)}</Text>
      </View>
      <Text style={styles.name}>{camera.name}</Text>
      <View style={styles.metaRow}>
        <Text style={styles.meta}>限速 {camera.speedLimit}</Text>
        <Text style={styles.meta}>方向 {Math.round(camera.direction)}°</Text>
        <Text style={styles.meta}>{headingKnown ? (sameDirection ? '同向' : '未同向') : '無航向'}</Text>
        {locked ? <Lock color={colors.locked} size={16} strokeWidth={2.6} /> : null}
      </View>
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
    paddingBottom: 28,
    gap: 12,
  },
  title: {
    color: colors.text,
    fontSize: 36,
    fontWeight: '900',
    marginTop: 8,
  },
  lead: {
    color: colors.muted,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '700',
  },
  primary: {
    minHeight: 72,
    borderRadius: 18,
    backgroundColor: colors.cyan,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryText: {
    color: colors.bg,
    fontSize: 26,
    fontWeight: '900',
  },
  pair: {
    flexDirection: 'row',
    gap: 10,
  },
  secondary: {
    flex: 1,
    minHeight: 64,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.cyan,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cyanDim,
    paddingHorizontal: 8,
  },
  secondaryText: {
    color: colors.cyan,
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.55,
  },
  feedback: {
    color: colors.text,
    backgroundColor: colors.panel,
    borderRadius: 16,
    padding: 14,
    fontSize: 22,
    lineHeight: 32,
    fontWeight: '800',
  },
  error: {
    color: colors.amber,
    fontSize: 18,
    fontWeight: '700',
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.panel,
  },
  chipOn: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  chipText: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  chipTextOn: {
    color: colors.bg,
  },
  count: {
    color: colors.muted,
    fontSize: 16,
    fontWeight: '700',
  },
  row: {
    backgroundColor: colors.panel,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 6,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    flex: 1,
    fontSize: 16,
    fontWeight: '900',
  },
  distance: {
    color: colors.cyan,
    fontSize: 22,
    fontWeight: '900',
  },
  name: {
    color: colors.text,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  meta: {
    color: colors.muted,
    fontSize: 16,
    fontWeight: '700',
  },
});
