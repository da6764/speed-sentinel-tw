import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '../theme';

export function AdBanner({ visible }: { visible: boolean }) {
  const router = useRouter();
  if (!visible) {
    return null;
  }
  return (
    <Pressable onPress={() => router.push('/vip')} style={styles.banner}>
      <Text style={styles.kicker}>免費版</Text>
      <View style={styles.copy}>
        <Text style={styles.title}>廣告版位</Text>
        <Text style={styles.subtitle}>升級 VIP 後這塊會消失</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: 64,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#1A1408',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  kicker: {
    color: colors.amber,
    fontSize: 16,
    fontWeight: '800',
  },
  copy: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 2,
  },
});
