import * as Haptics from 'expo-haptics';
import { Alert, Platform } from 'react-native';

export const isWeb = Platform.OS === 'web';

export function confirm(title: string, message: string, action = 'OK'): Promise<boolean> {
  if (isWeb) return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export function tap(kind: 'light' | 'success' | 'warning' = 'light') {
  if (isWeb) {
    navigator.vibrate?.(kind === 'light' ? 15 : [60, 40, 60]);
    return;
  }
  const p = kind === 'light'
    ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    : Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  p.catch(() => {});
}

let audio: AudioContext | null = null;
/** Short tone used for the rest timer. Web only; native relies on haptics. */
export function beep(final = false) {
  if (!isWeb) return;
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audio ??= new Ctx();
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.value = final ? 880 : 660;
    gain.gain.setValueAtTime(0.2, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + (final ? 0.6 : 0.15));
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + (final ? 0.6 : 0.15));
  } catch {}
}
/** iOS only lets audio start after a tap; call this from a press handler. */
export function unlockAudio() {
  if (isWeb && audio?.state === 'suspended') audio.resume();
  else if (isWeb && !audio) beepSilently();
}
function beepSilently() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audio = new Ctx();
    const osc = audio.createOscillator(), gain = audio.createGain();
    gain.gain.value = 0;
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.01);
  } catch {}
}

export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

export async function shareOrDownload(filename: string, text: string, type: string) {
  const file = new File([text], filename, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let installEvent: InstallEvent | null = null;
if (isWeb && typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e as InstallEvent; });
}

/** True when the web app runs from the Home Screen rather than in a browser tab. */
export function isInstalled(): boolean {
  if (!isWeb || typeof window === 'undefined') return true;
  return Boolean((navigator as Navigator & { standalone?: boolean }).standalone) || window.matchMedia('(display-mode: standalone)').matches;
}

export function installPlatform(): 'ios-safari' | 'ios-other' | 'other' {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (!ios) return 'other';
  return /CriOS|FxiOS|EdgiOS|OPiOS|GSA|FBAN|FBAV|Instagram|Line\//.test(ua) ? 'ios-other' : 'ios-safari';
}

/** Shows the browser's own install prompt where one exists (Chrome, Edge, Android). Returns false if there isn't one. */
export async function promptInstall(): Promise<boolean> {
  if (!installEvent) return false;
  const e = installEvent;
  installEvent = null;
  await e.prompt();
  return true;
}
