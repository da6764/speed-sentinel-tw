import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, Crown } from 'lucide-react-native';
import { formatTrialEnd } from '../src/lib/entitlement';
import { beginTrial, buyPlan, restoreVip } from '../src/lib/radar';
import { REVENUECAT_ENTITLEMENT_ID, REVENUECAT_PRODUCTS } from '../src/lib/revenuecat';
import { useRadar } from '../src/lib/useRadar';
import { colors } from '../src/theme';

const perks = [
  '固定測速與區間測速語音，免費版就有',
  '科技執法細項語音：未依標線轉彎、未禮讓行人',
  '機車專屬模式',
  '移除免費版廣告版位',
  '背景定位與鎖屏播報不另收費',
];

export default function VipScreen() {
  const radar = useRadar();
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const vip = radar.entitlement;

  async function run(id: string, action: () => Promise<void>) {
    setPending(id);
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage(id === 'trial' ? '3 天試用已開始，科技執法語音與機車模式已解鎖。' : '完成。');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '沒有完成');
    } finally {
      setPending(null);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Crown color={colors.amber} size={42} strokeWidth={2.4} />
          <Text style={styles.title}>極速哨兵 VIP</Text>
          <Text style={styles.lead}>月費 NT$99，年費 NT$590。可先試用 3 天。</Text>
        </View>

        <View style={styles.statusCard}>
          <Text style={styles.statusLabel}>{vip.isVip ? '目前是 VIP' : '目前是免費版'}</Text>
          <Text style={styles.statusBody}>
            {vip.source === 'trial' && vip.trialEndsAt
              ? `試用到 ${formatTrialEnd(vip.trialEndsAt)}`
              : vip.source === 'revenuecat'
                ? `訂閱方案：${vip.plan === 'yearly' ? '年費' : '月費'}`
                : vip.trialUsed
                  ? '免費試用已使用過'
                  : '固定測速與區間測速語音已開放'}
          </Text>
        </View>

        <Pressable
          disabled={pending != null || vip.trialUsed || vip.source === 'revenuecat'}
          onPress={() => void run('trial', beginTrial)}
          style={[styles.trial, (vip.trialUsed || vip.source === 'revenuecat') && styles.disabled]}
        >
          <Text style={styles.trialText}>{pending === 'trial' ? '處理中' : '開始 3 天免費試用'}</Text>
        </Pressable>

        <PlanCard
          title="月費"
          price="NT$99"
          caption="隨時可取消"
          busy={pending === 'monthly'}
          disabled={pending != null}
          onPress={() => void run('monthly', () => buyPlan('monthly'))}
        />
        <PlanCard
          title="年費"
          price="NT$590"
          caption="約每月 NT$49"
          highlighted
          busy={pending === 'yearly'}
          disabled={pending != null}
          onPress={() => void run('yearly', () => buyPlan('yearly'))}
        />

        {perks.map((perk) => (
          <View key={perk} style={styles.perk}>
            <Check color={colors.green} size={22} strokeWidth={3} />
            <Text style={styles.perkText}>{perk}</Text>
          </View>
        ))}

        <Pressable
          disabled={pending != null}
          onPress={() => void run('restore', restoreVip)}
          style={styles.restore}
        >
          <Text style={styles.restoreText}>{pending === 'restore' ? '查詢中' : '還原購買'}</Text>
        </Pressable>

        {message ? <Text style={styles.message}>{message}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.note}>
          付費牆已預留 RevenueCat。權益名稱 {REVENUECAT_ENTITLEMENT_ID}，月費產品{' '}
          {REVENUECAT_PRODUCTS.monthly}，年費產品 {REVENUECAT_PRODUCTS.yearly}
          。設定 EXPO_PUBLIC_REVENUECAT_API_KEY 後，到 src/lib/revenuecat.ts 接上
          react-native-purchases。試用資料存在這台手機，不會向商店扣款。
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function PlanCard({
  title,
  price,
  caption,
  highlighted,
  busy,
  disabled,
  onPress,
}: {
  title: string;
  price: string;
  caption: string;
  highlighted?: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[styles.plan, highlighted && styles.planOn, disabled && styles.disabled]}
    >
      <View>
        <Text style={[styles.planTitle, highlighted && styles.planTitleOn]}>{title}</Text>
        <Text style={[styles.planCaption, highlighted && styles.planTitleOn]}>{caption}</Text>
      </View>
      <Text style={[styles.planPrice, highlighted && styles.planTitleOn]}>{busy ? '請稍候' : price}</Text>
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
    paddingBottom: 32,
    gap: 12,
  },
  hero: {
    paddingTop: 12,
    gap: 6,
  },
  title: {
    color: colors.amber,
    fontSize: 40,
    fontWeight: '900',
  },
  lead: {
    color: colors.text,
    fontSize: 22,
    lineHeight: 32,
    fontWeight: '800',
  },
  statusCard: {
    backgroundColor: colors.panel,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 4,
  },
  statusLabel: {
    color: colors.cyan,
    fontSize: 24,
    fontWeight: '900',
  },
  statusBody: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  trial: {
    minHeight: 72,
    borderRadius: 18,
    backgroundColor: colors.amber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trialText: {
    color: '#241802',
    fontSize: 26,
    fontWeight: '900',
  },
  plan: {
    minHeight: 92,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planOn: {
    backgroundColor: colors.cyan,
    borderColor: colors.cyan,
  },
  planTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '900',
  },
  planTitleOn: {
    color: colors.bg,
  },
  planCaption: {
    color: colors.muted,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  planPrice: {
    color: colors.cyan,
    fontSize: 32,
    fontWeight: '900',
  },
  perk: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  perkText: {
    flex: 1,
    color: colors.text,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '700',
  },
  restore: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restoreText: {
    color: colors.cyan,
    fontSize: 20,
    fontWeight: '800',
  },
  message: {
    color: colors.green,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '800',
  },
  error: {
    color: colors.amber,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '700',
  },
  note: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  disabled: {
    opacity: 0.45,
  },
});
