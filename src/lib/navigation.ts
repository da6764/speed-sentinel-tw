import { Alert, Linking, Platform } from 'react-native';
import { enterSystemFloatingMode } from './autoPipBridge';

export function launchTurnByTurnNav(
  destinationText: string,
  lat?: number,
  lng?: number,
  onStartFloating?: () => void
) {
  const query = encodeURIComponent(destinationText.trim());
  const hasCoords = typeof lat === 'number' && typeof lng === 'number';

  const googleUrl = hasCoords
    ? ['https:', '', 'https://google.com', 'maps', 'dir', '?api=1&travelmode=driving&destination=' + lat + ',' + lng].join('/')
    : ['https:', '', 'https://google.com', 'maps', 'dir', '?api=1&travelmode=driving&destination=' + query].join('/');

  const appleUrl = hasCoords
    ? ['http:', '', 'https://apple.com', '?dirflg=d&daddr=' + lat + ',' + lng + '&q=' + query].join('/')
    : ['http:', '', 'https://apple.com', '?dirflg=d&daddr=' + query].join('/');

  const triggerNavAndFloat = (url: string) => {
    if (onStartFloating) onStartFloating();
    enterSystemFloatingMode();
    Linking.openURL(url).catch(() => {});
  };

  if (Platform.OS === 'ios') {
    Alert.alert(
      '選擇導航地圖（自動懸浮守護）',
      `目的地：${destinationText}\n點擊後將自動縮小《極速哨兵》並啟動背景測速`,
      [
        { text: 'Apple 地圖導航', onPress: () => triggerNavAndFloat(appleUrl) },
        { text: 'Google Maps 導航', onPress: () => triggerNavAndFloat(googleUrl) },
        { text: '取消', style: 'cancel' },
      ]
    );
  } else {
    const androidGeo = hasCoords ? `google.navigation:q=${lat},${lng}` : `google.navigation:q=${query}`;
    if (onStartFloating) onStartFloating();
    enterSystemFloatingMode();
    Linking.openURL(androidGeo).catch(() => Linking.openURL(googleUrl).catch(() => {}));
  }
}
