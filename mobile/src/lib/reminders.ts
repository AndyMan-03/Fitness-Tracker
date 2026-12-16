import { supabase } from './supabase';

export { parseTime } from './time';

/** Public half of the VAPID key pair; the private half is a secret of the send-reminders function. */
const VAPID_PUBLIC_KEY = 'BMSrg7ihVoPrPQE1iluaEvU73dxG4-NjdLwlqWQKXAEhsLEBf9szQYNMWXzrODAct4b3cG-x1FXBdeTXf-oQbyQ';

export type Reminder = { remindAt: string; days: number[] };

export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function keyBytes(base64url: string) {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function subscription(create: boolean) {
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  if (existing || !create) return existing;
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) });
}

/** This device's reminder, if it has one. */
export async function currentReminder(): Promise<Reminder | null> {
  if (!pushSupported() || Notification.permission !== 'granted') return null;
  const sub = await subscription(false);
  if (!sub) return null;
  const { data } = await supabase.from('push_subscriptions').select('remind_at, days').eq('endpoint', sub.endpoint).maybeSingle();
  return data ? { remindAt: (data.remind_at as string).slice(0, 5), days: data.days as number[] } : null;
}

/** Asks for permission (must run from a tap) and saves the reminder for this device. */
export async function saveReminder(userId: string, reminder: Reminder) {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked. Allow them in Settings → Notifications.');
  const json = (await subscription(true))!.toJSON();
  const { error } = await supabase.from('push_subscriptions').upsert({
    endpoint: json.endpoint, user_id: userId, p256dh: json.keys!.p256dh, auth: json.keys!.auth,
    remind_at: reminder.remindAt, days: reminder.days, time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone, last_sent: null,
  }, { onConflict: 'endpoint' });
  if (error) throw new Error(error.message);
}

export async function removeReminder() {
  const sub = await subscription(false);
  if (!sub) return;
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}

export async function testNotification() {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification('Time to train', { body: 'Reminders are working.', icon: `${reg.scope}logo192.png` });
}
