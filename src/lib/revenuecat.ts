import type { PlanId } from '../types';

/**
 * 正式上架前，到 RevenueCat 建立專案並把公開 SDK Key 放到
 * EXPO_PUBLIC_REVENUECAT_API_KEY。權益識別名稱固定為 vip。
 *
 * 接上套件時，在這個檔案換成 react-native-purchases：
 *
 *   import Purchases from 'react-native-purchases';
 *   await Purchases.configure({ apiKey: REVENUECAT_API_KEY });
 *   const offerings = await Purchases.getOfferings();
 *   const { customerInfo } = await Purchases.purchasePackage(pkg);
 *   const active = customerInfo.entitlements.active[REVENUECAT_ENTITLEMENT_ID];
 */
export const REVENUECAT_API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ?? '';

export const REVENUECAT_ENTITLEMENT_ID = 'vip';

export const REVENUECAT_PRODUCTS: Record<PlanId, string> = {
  monthly: 'speed_sentinel_vip_monthly',
  yearly: 'speed_sentinel_vip_yearly',
};

export class RevenueCatNotConfiguredError extends Error {
  constructor() {
    super(
      '尚未設定 RevenueCat。請在環境變數加入 EXPO_PUBLIC_REVENUECAT_API_KEY，並依 src/lib/revenuecat.ts 的註解接上 react-native-purchases。3 天試用可先在本機體驗 VIP。',
    );
    this.name = 'RevenueCatNotConfiguredError';
  }
}

export type PurchaseResult = {
  active: boolean;
  plan: PlanId | null;
};

export async function configureRevenueCat(): Promise<void> {
  if (!REVENUECAT_API_KEY) {
    return;
  }
  // 安裝 react-native-purchases 後，在這裡呼叫 Purchases.configure。
}

export async function purchasePlan(plan: PlanId): Promise<PurchaseResult> {
  if (!REVENUECAT_API_KEY) {
    throw new RevenueCatNotConfiguredError();
  }
  void plan;
  throw new Error(
    `已讀到 API Key。請在 purchasePlan() 內用產品 ${REVENUECAT_PRODUCTS[plan]} 呼叫 Purchases.purchasePackage。`,
  );
}

export async function restorePurchases(): Promise<PurchaseResult> {
  if (!REVENUECAT_API_KEY) {
    throw new RevenueCatNotConfiguredError();
  }
  throw new Error('已讀到 API Key。請在 restorePurchases() 內呼叫 Purchases.restorePurchases。');
}
