import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card } from '@/components/ui';
import { installPlatform, isInstalled, promptInstall } from '@/lib/platform';
import { colors } from '@/lib/theme';

const DISMISS_KEY = 'repwise.installDismissed';
const step = { color: colors.text, fontSize: 14, lineHeight: 22 } as const;

/** "Add to Home Screen" card for the browser version. Hidden once installed; `dismissible` cards can be hidden for good. */
export function InstallPrompt({ dismissible }: { dismissible?: boolean }) {
  const [hidden, setHidden] = useState(() => isInstalled() || Boolean(dismissible));
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    if (dismissible && !isInstalled()) AsyncStorage.getItem(DISMISS_KEY).then((v) => setHidden(v === '1'));
  }, [dismissible]);

  if (hidden) return null;
  const platform = installPlatform();
  const add = async () => {
    if (await promptInstall()) return;
    setSteps(true);
  };
  const dismiss = () => { setHidden(true); AsyncStorage.setItem(DISMISS_KEY, '1'); };

  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Ionicons name="phone-portrait-outline" size={22} color={colors.lime} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>Add Fitness Tracker to your Home Screen</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Opens full screen like an app and works offline.</Text>
        </View>
      </View>
      {steps ? (
        platform === 'ios-other' ? (
          <Text style={step}>Open this page in Safari first: copy the link, paste it into Safari, then tap Add to Home Screen again.</Text>
        ) : platform === 'ios-safari' ? (
          <View style={{ gap: 2 }}>
            <Text style={step}>1. Tap ••• in Safari’s toolbar. On older iOS, skip this step.</Text>
            <Text style={step}>2. Tap Share (the square with an arrow).</Text>
            <Text style={step}>3. Scroll down and tap Add to Home Screen.</Text>
            <Text style={step}>3. Tap Add, then open Fitness Tracker from its new icon.</Text>
          </View>
        ) : (
          <Text style={step}>Open your browser’s menu and choose Install app or Add to Home Screen.</Text>
        )
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {steps ? null : <Button label="Add to Home Screen" icon="add-circle-outline" onPress={add} style={{ flex: 1 }} />}
        {dismissible ? <Button label="Not now" variant="ghost" onPress={dismiss} style={steps ? { flex: 1 } : undefined} /> : null}
      </View>
    </Card>
  );
}
