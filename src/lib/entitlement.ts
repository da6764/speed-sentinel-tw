import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Entitlement, PlanId } from '../types';

const STORAGE_KEY = 'sentinel.entitlement.v1';
const TRIAL_MS = 3 * 24 * 60 * 60 * 1000;

export const EMPTY_ENTITLEMENT: Entitlement = {
  isVip: false,
  source: 'none',
  plan: null,
  trialEndsAt: null,
  trialUsed: false,
};

function normalize(value: Partial<Entitlement> | null): Entitlement {
  const next: Entitlement = {
    ...EMPTY_ENTITLEMENT,
    ...value,
    isVip: Boolean(value?.isVip),
    trialUsed: Boolean(value?.trialUsed),
    trialEndsAt: typeof value?.trialEndsAt === 'number' ? value.trialEndsAt : null,
    plan: value?.plan === 'monthly' || value?.plan === 'yearly' ? value.plan : null,
    source:
      value?.source === 'trial' || value?.source === 'revenuecat' ? value.source : 'none',
  };

  if (next.source === 'trial') {
    const active = next.trialEndsAt != null && next.trialEndsAt > Date.now();
    return {
      ...next,
      isVip: active,
      trialUsed: true,
      source: active ? 'trial' : 'none',
    };
  }

  if (next.source === 'revenuecat') {
    return { ...next, isVip: true };
  }

  return { ...next, isVip: false, plan: null };
}

export async function loadEntitlement(): Promise<Entitlement> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return EMPTY_ENTITLEMENT;
  }
  try {
    return normalize(JSON.parse(raw) as Partial<Entitlement>);
  } catch {
    return EMPTY_ENTITLEMENT;
  }
}

export async function saveEntitlement(entitlement: Entitlement): Promise<Entitlement> {
  const next = normalize(entitlement);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export async function startLocalTrial(current: Entitlement): Promise<Entitlement> {
  if (current.source === 'revenuecat' && current.isVip) {
    return current;
  }
  if (current.trialUsed) {
    throw new Error('這台裝置已經使用過 3 天免費試用。');
  }
  return saveEntitlement({
    isVip: true,
    source: 'trial',
    plan: null,
    trialEndsAt: Date.now() + TRIAL_MS,
    trialUsed: true,
  });
}

export async function grantRevenueCatVip(plan: PlanId): Promise<Entitlement> {
  return saveEntitlement({
    isVip: true,
    source: 'revenuecat',
    plan,
    trialEndsAt: null,
    trialUsed: true,
  });
}

export function formatTrialEnd(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-TW', {
    timeZone: 'Asia/Taipei',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
