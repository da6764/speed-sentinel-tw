import React, { useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, PanResponder } from 'react-native';

export function MiniFloatingWidget({ visible, speed, limit, alertText, onExpand }: { visible: boolean; speed: number; limit: number; alertText: string; onExpand: () => void }) {
  const pan = useRef(new Animated.ValueXY({ x: 16, y: 120 })).current;
  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: () => pan.extractOffset(),
  })).current;

  if (!visible) return null;
  const isOver = speed > limit;
  return (
    <Animated.View {...responder.panHandlers} style={[s.box, { transform: pan.getTranslateTransform() }]}>
      <View style={s.topRow}>
        <View>
          <Text style={[s.spd, isOver && { color: '#FF3B30' }]}>{Math.round(speed)}</Text>
          <Text style={s.unit}>KM/H</Text>
        </View>
        <View style={s.lim}><Text style={s.limTxt}>{limit}</Text></View>
      </View>
      <Text style={s.alert} numberOfLines={1}>{alertText}</Text>
      <TouchableOpacity style={s.expBtn} onPress={onExpand}><Text style={s.expTxt}>⤢ 放大返回</Text></TouchableOpacity>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  box: { position: 'absolute', width: 156, backgroundColor: 'rgba(11,15,25,0.92)', borderRadius: 16, padding: 10, borderWidth: 1.5, borderColor: '#38BDF8', zIndex: 999, elevation: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  spd: { color: '#00FF88', fontSize: 34, fontWeight: '900', lineHeight: 36 },
  unit: { color: '#94A3B8', fontSize: 10, fontWeight: '700' },
  lim: { width: 42, height: 42, borderRadius: 21, borderWidth: 4, borderColor: '#FF3B30', justifyContent: 'center', alignItems: 'center', backgroundColor: '#111' },
  limTxt: { color: '#FFF', fontSize: 16, fontWeight: '900' },
  alert: { color: '#FBBF24', fontSize: 11, fontWeight: '700', marginTop: 6 },
  expBtn: { marginTop: 6, backgroundColor: '#1E293B', paddingVertical: 4, borderRadius: 6, alignItems: 'center' },
  expTxt: { color: '#38BDF8', fontSize: 11, fontWeight: '700' },
});
