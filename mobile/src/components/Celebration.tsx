import { useEffect, useState } from 'react';
import { Animated, Dimensions, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/lib/store';
import { colors } from '@/lib/theme';
import { tap } from '@/lib/platform';

const CONFETTI = [colors.lime, '#a8df4d', colors.orange, colors.purple, colors.blue, colors.text];
const native = Platform.OS !== 'web';

function Confetti({ seed }: { seed: number }) {
  const { width, height } = Dimensions.get('window');
  const [pieces] = useState(() =>
    Array.from({ length: 90 }, (_, i) => ({
      x: Math.random() * width, drift: (Math.random() - 0.5) * 160, size: 6 + Math.random() * 6,
      color: CONFETTI[i % CONFETTI.length], delay: Math.random() * 300, spin: Math.random() * 720, anim: new Animated.Value(0),
    })),
  );
  useEffect(() => {
    Animated.parallel(pieces.map((p) => Animated.timing(p.anim, { toValue: 1, duration: 1800 + Math.random() * 900, delay: p.delay, easing: Easing.out(Easing.quad), useNativeDriver: native }))).start();
  }, [pieces, seed]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: p.x, top: -20, width: p.size, height: p.size * 0.5, backgroundColor: p.color, borderRadius: 1,
          opacity: p.anim.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: p.anim.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.9] }) },
            { translateX: p.anim.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
            { rotate: p.anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
          ],
        }} />
      ))}
    </View>
  );
}

export function Celebration() {
  const { celebration } = useStore();
  const insets = useSafeAreaInsets();
  const [hiddenId, setHiddenId] = useState<number | null>(null);
  const [fade] = useState(() => new Animated.Value(0));
  const visible = celebration && celebration.id !== hiddenId ? celebration : null;
  useEffect(() => {
    if (!celebration) return;
    if (celebration.confetti) tap('success');
    fade.setValue(0);
    const id = celebration.id;
    Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: native }),
      Animated.delay(celebration.confetti ? 3800 : 2400),
      Animated.timing(fade, { toValue: 0, duration: 300, useNativeDriver: native }),
    ]).start(({ finished }) => finished && setHiddenId(id));
  }, [celebration, fade]);
  if (!visible) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {visible.confetti ? <Confetti seed={visible.id} /> : null}
      <Animated.View style={[st.toast, { top: insets.top + 10, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] }]}>
        <Text style={st.text}>{visible.message}</Text>
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  toast: { position: 'absolute', left: 16, right: 16, alignSelf: 'center', maxWidth: 520, backgroundColor: colors.panel2, borderColor: colors.lime, borderWidth: 1, borderRadius: 16, padding: 14 },
  text: { color: colors.text, fontSize: 15, fontWeight: '600', textAlign: 'center', lineHeight: 21 },
});
