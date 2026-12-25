import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {items.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <Pressable
            key={item.href}
            onPress={() => router.push(item.href)}
            style={[styles.item, active && styles.itemActive]}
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
  bar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: '#070B10',
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  item: {
    flex: 1,
    minHeight: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  itemActive: {
    backgroundColor: colors.cyan,
  },
  label: {
    color: colors.cyan,
    fontSize: 16,
    fontWeight: '800',
  },
  labelActive: {
    color: colors.bg,
  },
});
