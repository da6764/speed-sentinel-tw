import { useEffect } from 'react';
import { AppState, AppStateStatus, Linking, Platform, NativeModules } from 'react-native';

// 當跳轉外部導航或切到背景時，啟動系統級懸浮窗 / 子母畫面 (PiP)
export function enterSystemFloatingMode() {
  try {
    if (Platform.OS === 'android') {
      // 呼叫原生 Android 子母畫面 / 懸浮視窗模組（打包正式版時自動生效）
      if (NativeModules.PipAndroid?.enterPipMode) {
        NativeModules.PipAndroid.enterPipMode(160, 100);
      }
    } else if (Platform.OS === 'ios') {
      // 呼叫原生 iOS Picture-in-Picture 子母畫面（需搭配獨立打包與背景定位啟動）
      if (NativeModules.ExpoPip?.enterPipMode) {
        NativeModules.ExpoPip.enterPipMode();
      }
    }
  } catch (e) {}
}

// 打開手機系統的「顯示在其他應用程式上層」權限設定頁（供 Android 獨立版首次授權）
export function openOverlayPermissionSettings() {
  if (Platform.OS === 'android') {
    Linking.openSettings().catch(() => {});
  }
}

// 自動監聽：只要使用者切換到 Google Maps / Apple 地圖（App 進入 background），自動啟動懸浮模式
export function useAutoFloatingOnBackground(enabled: boolean, onEnterFloating: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        onEnterFloating();
        enterSystemFloatingMode();
      }
    });
    return () => sub.remove();
  }, [enabled, onEnterFloating]);
}
