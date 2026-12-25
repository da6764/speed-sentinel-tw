import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Crown, Gauge, MapPin, Shield } from 'lucide-react-native';
import { colors } from '../theme';

const items = [
  { href: '/', label: '行車', icon: Gauge },
  { href: '/cameras', label: '點位', icon: MapPin },
  { href: '/toolbox', label: '戰情室', icon: Shield },
  { href: '/vip', label: 'VIP', icon: Crown },
] as const;

export function BottomNav() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  const handlePress = (href: string) => {
    if (pathname === href) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.replace(href as any);
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {items.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <Pressable
            key={item.href}
            onPressIn={() => handlePress(item.href)}
            style={({ pressed }) => [
              styles.item,
              active && styles.itemActive,
              pressed && { opacity: 0.75, transform: [{ scale: 0.96 }] },
            ]}
          >
            <Icon color={active ? colors.bg : colors.cyan} size={24} strokeWidth={2.4} />
            <Text style={[styles.label, active && styles.labelActive]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 8, backgroundColor: '#070B10', borderTopWidth: 1, borderTopColor: colors.line },
  item: { flex: 1, minHeight: 62, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 2 },
  itemActive: { backgroundColor: colors.cyan },
  label: { color: colors.cyan, fontSize: 15, fontWeight: '800' },
  labelActive: { color: colors.bg },
});
