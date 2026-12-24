import 'react-native-gesture-handler';
import '../src/tasks/locationTask';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomNav } from '../src/components/BottomNav';
import { bootstrapRadar } from '../src/lib/radar';
import { colors } from '../src/theme';

export default function RootLayout() {
  useEffect(() => {
    void bootstrapRadar();
  }, []);

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'fade',
          }}
        />
        <BottomNav />
      </View>
    </SafeAreaProvider>
  );
}
