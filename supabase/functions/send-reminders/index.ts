// Sends workout reminder notifications. Called every 5 minutes by a pg_cron job (see AGENTS.md).
// Secrets (set with `supabase secrets set`): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET.
import postgres from 'npm:postgres@3.4.5';
import webpush from 'npm:web-push@3.6.7';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false });
webpush.setVapidDetails('https://andyman-03.github.io/Fitness-Tracker/', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

/** Reminders go out up to this long after the chosen time, so a late cron run still sends them. */
const WINDOW_MINUTES = 30;

type Row = {
  endpoint: string; p256dh: string; auth: string; remind_at: string; time_zone: string; days: number[];
  last_sent: string | null; last_workout: string | null; streak: number | null; schedule: { days?: (string | null)[] } | null;
};

function localNow(timeZone: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
  }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute), weekday };
}

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('Forbidden', { status: 403 });
  const rows = await sql<Row[]>`
    select s.endpoint, s.p256dh, s.auth, s.remind_at::text, s.time_zone, s.days, s.last_sent::text,
           f.last_workout::text, f.streak, w.data as schedule
    from push_subscriptions s
    left join friend_stats f on f.user_id = s.user_id
    left join workouts w on w.user_id = s.user_id and w.id = 'doc:schedule'`;
  let sent = 0;
  for (const r of rows) {
    let now;
    try { now = localNow(r.time_zone); } catch { continue; }
    const [h, m] = r.remind_at.split(':').map(Number);
    const late = now.minutes - (h * 60 + m);
    if (late < 0 || late > WINDOW_MINUTES || r.last_sent === now.date || !r.days.includes(now.weekday)) continue;
    await sql`update push_subscriptions set last_sent = ${now.date} where endpoint = ${r.endpoint}`;
    if (r.last_workout === now.date || r.schedule?.days?.[now.weekday] === 'rest') continue;
    const body = r.streak ? `Keep your ${r.streak}-day streak going.` : 'Time for today’s workout.';
    try {
      await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, JSON.stringify({ title: 'Time to train', body }));
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await sql`delete from push_subscriptions where endpoint = ${r.endpoint}`;
    }
  }
  return Response.json({ checked: rows.length, sent });
});
