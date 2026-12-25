import { Alert, Linking, Platform } from 'react-native';

export function launchTurnByTurnNav(destinationText: string, lat?: number, lng?: number) {
  const query = encodeURIComponent(destinationText.trim());
  const hasCoords = typeof lat === 'number' && typeof lng === 'number';

  const googleUrl = hasCoords
    ? ['https:', '', 'https://google.com', 'maps', 'dir', '?api=1&travelmode=driving&destination=' + lat + ',' + lng].join('/')
    : ['https:', '', 'https://google.com', 'maps', 'dir', '?api=1&travelmode=driving&destination=' + query].join('/');

  const appleUrl = hasCoords
    ? ['http:', '', 'https://apple.com', '?dirflg=d&daddr=' + lat + ',' + lng + '&q=' + query].join('/')
    : ['http:', '', 'https://apple.com', '?dirflg=d&daddr=' + query].join('/');

  if (Platform.OS === 'ios') {
    Alert.alert(
      '選擇導航地圖',
      `目的地：${destinationText}\n（導航啟動後《極速哨兵》將持續在背景守護）`,
      [
        { text: 'Apple 地圖導航', onPress: () => Linking.openURL(appleUrl).catch(() => {}) },
        { text: 'Google Maps 導航', onPress: () => Linking.openURL(googleUrl).catch(() => {}) },
        { text: '取消', style: 'cancel' },
      ]
    );
  } else {
    const androidGeo = hasCoords ? `google.navigation:q=${lat},${lng}` : `google.navigation:q=${query}`;
    Linking.openURL(androidGeo).catch(() => Linking.openURL(googleUrl).catch(() => {}));
  }
}
