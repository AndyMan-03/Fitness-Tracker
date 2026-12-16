const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const DAY = 86400000;

let workouts = [];
let prIndex = new Map();
let editingId = null;
let selectedExercise = null;
let progressMetric = 'e1rm';
let unit = localStorage.getItem('repwise-unit') || 'lb';
let activityMode = 'days';

// ---------- helpers ----------
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])); }
function localISODate(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function parseDate(iso) { return new Date(`${iso}T12:00:00`); }
function dateLabel(iso, opts = {month: 'short', day: 'numeric', year: 'numeric'}) { return parseDate(iso).toLocaleDateString(undefined, opts); }
function weekStart(d = new Date()) { const s = new Date(d); s.setHours(0, 0, 0, 0); s.setDate(s.getDate() - ((s.getDay() + 6) % 7)); return s; }
function fmt(n, digits = 0) { return Number(n).toLocaleString(undefined, {maximumFractionDigits: digits}); }
function compact(n) { return n >= 10000 ? `${fmt(n / 1000, 1)}k` : fmt(n); }
function exerciseKey(name) { return name.trim().toLowerCase().replace(/\s+/g, ' '); }
function e1rm(weight, reps) { return weight > 0 && reps > 0 ? (reps === 1 ? weight : weight * (1 + reps / 30)) : 0; }
function volumeOf(w) { return (w.sets || []).reduce((n, s) => n + s.reps * s.weight, 0); }
function iconFor(title) { const t = title.toLowerCase(); return /leg|lower|squat/.test(t) ? '⌁' : /run|cardio|bike/.test(t) ? '↗' : /core|mobility|stretch/.test(t) ? '◉' : '↗'; }
function chronological() { return [...workouts].sort((a, b) => a.performed_on.localeCompare(b.performed_on) || a.id - b.id); }

// ---------- derived data ----------
function buildExerciseStats() {
  const stats = new Map();
  prIndex = new Map();
  for (const w of chronological()) {
    const perExercise = new Map();
    for (const s of w.sets || []) {
      const key = exerciseKey(s.exercise);
      if (!perExercise.has(key)) perExercise.set(key, {name: s.exercise.trim(), sets: []});
      perExercise.get(key).sets.push(s);
    }
    const prs = [];
    for (const [key, {name, sets}] of perExercise) {
      if (!stats.has(key)) stats.set(key, {key, name, sessions: [], best: {weight: 0, reps: 0, e1rm: 0, volume: 0}, bestDates: {}});
      const ex = stats.get(key);
      ex.name = name;
      const session = {
        date: w.performed_on, workoutId: w.id,
        topWeight: Math.max(...sets.map(s => s.weight)),
        maxReps: Math.max(...sets.map(s => s.reps)),
        e1rm: Math.max(...sets.map(s => e1rm(s.weight, s.reps))),
        volume: sets.reduce((n, s) => n + s.reps * s.weight, 0),
        reps: sets.reduce((n, s) => n + s.reps, 0),
        sets: sets.length,
      };
      const hadHistory = ex.sessions.length > 0;
      const weighted = session.topWeight > 0;
      if (hadHistory && (weighted ? session.topWeight > ex.best.weight : session.maxReps > ex.best.reps)) {
        prs.push({name, label: weighted ? `${fmt(session.topWeight, 2)} ${unit}` : `${session.maxReps} reps`});
      }
      for (const [field, value] of [['weight', session.topWeight], ['reps', session.maxReps], ['e1rm', session.e1rm], ['volume', session.volume]]) {
        if (value > ex.best[field]) { ex.best[field] = value; ex.bestDates[field] = w.performed_on; }
      }
      ex.sessions.push(session);
    }
    if (prs.length) prIndex.set(w.id, prs);
  }
  return [...stats.values()].sort((a, b) => b.sessions.at(-1).date.localeCompare(a.sessions.at(-1).date) || b.sessions.length - a.sessions.length);
}

function weekStreak() {
  const weeks = new Set(workouts.map(w => weekStart(parseDate(w.performed_on)).getTime()));
  let cursor = weekStart();
  if (!weeks.has(cursor.getTime())) cursor = new Date(cursor.getTime() - 7 * DAY);
  let streak = 0;
  while (weeks.has(cursor.getTime())) { streak++; cursor = weekStart(new Date(cursor.getTime() - 3 * DAY)); }
  return streak;
}

// ---------- rendering ----------
function setSummary(w) {
  if (!w.sets?.length) return 'No sets added';
  const exercises = [...new Set(w.sets.map(s => s.exercise))];
  return `${w.sets.length} ${w.sets.length === 1 ? 'set' : 'sets'} · ${exercises.slice(0, 2).join(', ')}${exercises.length > 2 ? ` + ${exercises.length - 2} more` : ''}`;
}

function workoutRow(w) {
  const prs = prIndex.get(w.id);
  const prBadge = prs ? `<span class="pr-badge" title="${escapeHtml(prs.map(p => `${p.name}: ${p.label}`).join('\n'))}">PR${prs.length > 1 ? ` ×${prs.length}` : ''}</span>` : '';
  const notes = w.notes ? `<small class="workout-notes">${escapeHtml(w.notes)}</small>` : '';
  return `<div class="workout-row">
    <div class="workout-symbol">${iconFor(w.title)}</div>
    <div class="workout-info"><b>${escapeHtml(w.title)} ${prBadge}</b><small>${escapeHtml(setSummary(w))}</small>${notes}</div>
    <div class="workout-meta">${dateLabel(w.performed_on)}<small>${w.duration ? `${w.duration} min` : 'Session'}</small></div>
    <div class="row-actions">
      <button class="row-btn" data-repeat="${w.id}" title="Log this workout again" aria-label="Repeat ${escapeHtml(w.title)}">Repeat</button>
      <button class="row-btn" data-edit="${w.id}" title="Edit workout" aria-label="Edit ${escapeHtml(w.title)}">Edit</button>
      <button class="delete-workout" data-delete="${w.id}" title="Delete workout" aria-label="Delete ${escapeHtml(w.title)}">×</button>
    </div>
  </div>`;
}

function renderDays() {
  const start = weekStart(), today = localISODate();
  const days = Array.from({length: 7}, (_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const iso = localISODate(d), list = workouts.filter(w => w.performed_on === iso);
    return {d, iso, count: list.length, minutes: list.reduce((n, w) => n + Number(w.duration || 0), 0)};
  });
  const max = Math.max(60, ...days.map(x => x.minutes));
  $('#day-chart').innerHTML = days.map(x => {
    const height = x.minutes ? Math.max(6, x.minutes / max * 100) : x.count ? 6 : 0;
    const label = x.minutes ? `${x.minutes}m` : x.count ? '✓' : '';
    return `<div class="activity-col${x.iso === today ? ' current' : ''}${x.iso > today ? ' future' : ''}" title="${x.d.toLocaleDateString(undefined, {weekday: 'long', month: 'short', day: 'numeric'})}: ${x.count} ${x.count === 1 ? 'workout' : 'workouts'}${x.minutes ? `, ${x.minutes} min` : ''}">
      <span class="activity-count">${label}</span>
      <div class="activity-bar-wrap"><div class="activity-bar" style="height:${height}%"></div></div>
      <span class="activity-label">${x.iso === today ? 'Today' : x.d.toLocaleDateString(undefined, {weekday: 'short'})}</span>
    </div>`;
  }).join('');
}

function renderActivity() {
  const weeks = 12;
  const start = weekStart(new Date(weekStart().getTime() - (weeks - 1) * 7 * DAY + 3 * DAY));
  const counts = Array.from({length: weeks}, (_, i) => ({start: new Date(start.getTime() + i * 7 * DAY), count: 0}));
  for (const w of workouts) {
    const idx = Math.round((weekStart(parseDate(w.performed_on)) - start) / (7 * DAY));
    if (idx >= 0 && idx < weeks) counts[idx].count++;
  }
  const max = Math.max(3, ...counts.map(c => c.count));
  $('#activity-chart').innerHTML = counts.map((c, i) => `
    <div class="activity-col${i === weeks - 1 ? ' current' : ''}" title="Week of ${dateLabel(localISODate(c.start), {month: 'short', day: 'numeric'})}: ${c.count} ${c.count === 1 ? 'workout' : 'workouts'}">
      <span class="activity-count">${c.count || ''}</span>
      <div class="activity-bar-wrap"><div class="activity-bar" style="height:${c.count ? Math.max(6, c.count / max * 100) : 0}%"></div></div>
      <span class="activity-label">${i === weeks - 1 ? 'Now' : c.start.toLocaleDateString(undefined, {month: 'numeric', day: 'numeric'})}</span>
    </div>`).join('');
}

function renderOverview() {
  const week = weekStart();
  const thisWeek = workouts.filter(w => parseDate(w.performed_on) >= week);
  $('#week-count').textContent = thisWeek.length;
  const weekMinutes = thisWeek.reduce((n, w) => n + Number(w.duration || 0), 0);
  $('#week-foot').textContent = thisWeek.length ? `${weekMinutes} min trained this week` : 'Keep building your rhythm';
  $('#streak').textContent = weekStreak();
  $('#total-count').textContent = workouts.length;
  $('#total-hours').textContent = fmt(workouts.reduce((n, w) => n + Number(w.duration || 0), 0) / 60, 1);
  $('#recent-list').innerHTML = workouts.slice(0, 4).map(workoutRow).join('');
  $('#recent-empty').style.display = workouts.length ? 'none' : 'block';
  const last = workouts[0];
  $('#repeat-last').hidden = !last;
  if (last) $('#repeat-last-name').textContent = `${last.title} · ${dateLabel(last.performed_on, {month: 'short', day: 'numeric'})}`;
  const recentPrs = workouts.filter(w => prIndex.has(w.id)).slice(0, 3)
    .flatMap(w => prIndex.get(w.id).map(p => ({...p, date: w.performed_on}))).slice(0, 4);
  $('#recent-prs').innerHTML = recentPrs.length ? `<div class="mini-label">RECENT RECORDS</div>${recentPrs.map(p =>
    `<div class="pr-item"><span class="pr-badge">PR</span><span class="pr-name">${escapeHtml(p.name)}</span><span class="pr-value">${escapeHtml(p.label)}</span></div>`).join('')}` : '';
  renderDays();
  renderActivity();
  renderHeatmap();
  $('#greeting').textContent = greeting(thisWeek.length);
}

function greeting(weekCount) {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  if (!workouts.length) return `${part}. Your first session is the hardest — let's go.`;
  const daysSince = Math.round((parseDate(localISODate()) - parseDate(workouts[0].performed_on)) / DAY);
  if (daysSince === 0) return `${part}. You trained today — nice work.`;
  if (weekCount >= 3) return `${part}. ${weekCount} sessions this week. You're on fire.`;
  if (daysSince >= 4) return `${part}. It's been ${daysSince} days — time to get back under the bar.`;
  return `${part}. A little progress adds up. Keep showing up.`;
}

function renderHistory() {
  const query = $('#history-search').value.trim().toLowerCase();
  const list = query ? workouts.filter(w => [w.title, w.notes, ...(w.sets || []).map(s => s.exercise)].some(t => (t || '').toLowerCase().includes(query))) : workouts;
  $('#history-list').innerHTML = list.map(workoutRow).join('');
  $('#history-empty').style.display = list.length ? 'none' : 'block';
  $('#history-empty-title').textContent = workouts.length ? 'No matching workouts' : 'No sessions logged yet';
  $('#history-empty-text').textContent = workouts.length ? 'Try a different workout or exercise name.' : 'Your workouts will show up here once you log them.';
  $('#history-caption').textContent = query
    ? `${list.length} of ${workouts.length} workouts match`
    : `${workouts.length} ${workouts.length === 1 ? 'workout' : 'workouts'} · newest first`;
}

const METRICS = {
  e1rm: {label: 'Est. 1RM', get: s => s.e1rm, suffix: () => unit},
  weight: {label: 'Top weight', get: s => s.topWeight, suffix: () => unit},
  volume: {label: 'Volume', get: s => s.volume, suffix: () => unit},
  reps: {label: 'Best reps', get: s => s.maxReps, suffix: () => 'reps'},
};

function lineChart(points, suffix) {
  const W = 640, H = 220, P = {l: 44, r: 16, t: 16, b: 28};
  if (!points.length) return '';
  const values = points.map(p => p.value);
  let min = Math.min(...values), max = Math.max(...values);
  if (min === max) { min = Math.max(0, min - 1); max += 1; }
  const pad = (max - min) * 0.1; min = Math.max(0, min - pad); max += pad;
  const t0 = parseDate(points[0].date).getTime(), t1 = parseDate(points.at(-1).date).getTime();
  const x = d => points.length === 1 ? (P.l + W - P.r) / 2 : P.l + (parseDate(d).getTime() - t0) / (t1 - t0 || 1) * (W - P.l - P.r);
  const y = v => P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b);
  const ticks = [0, 0.5, 1].map(f => min + f * (max - min));
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const area = points.length > 1 ? `${path}L${x(points.at(-1).date).toFixed(1)},${H - P.b}L${x(points[0].date).toFixed(1)},${H - P.b}Z` : '';
  const labelIdx = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  return `<svg class="line-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Progress chart">
    <defs><linearGradient id="area-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c3f36b" stop-opacity=".25"/><stop offset="1" stop-color="#c3f36b" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map(t => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${P.l - 8}" y="${y(t) + 3}" text-anchor="end">${compact(t)}</text>`).join('')}
    ${area ? `<path d="${area}" fill="url(#area-fill)"/>` : ''}
    <path d="${path}" class="line"/>
    ${points.map(p => `<circle cx="${x(p.date)}" cy="${y(p.value)}" r="3.5"><title>${dateLabel(p.date)}: ${fmt(p.value, 1)} ${suffix}</title></circle>`).join('')}
    ${labelIdx.map(i => `<text x="${x(points[i].date)}" y="${H - 8}" text-anchor="${points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}">${dateLabel(points[i].date, {month: 'short', day: 'numeric'})}</text>`).join('')}
  </svg>`;
}

function renderProgress(stats) {
  const hasData = stats.length > 0;
  $('#progress-layout').style.display = hasData ? '' : 'none';
  $('#progress-empty').style.display = hasData ? 'none' : 'block';
  if (!hasData) return;
  if (!stats.some(s => s.key === selectedExercise)) selectedExercise = stats[0].key;
  $('#exercise-caption').textContent = `${stats.length} ${stats.length === 1 ? 'movement' : 'movements'} logged`;
  $('#exercise-list').innerHTML = stats.map(ex => {
    const best = ex.best.weight > 0 ? `${fmt(ex.best.weight, 2)} ${unit}` : `${ex.best.reps} reps`;
    return `<button class="exercise-item${ex.key === selectedExercise ? ' active' : ''}" data-exercise="${escapeHtml(ex.key)}">
      <span><b>${escapeHtml(ex.name)}</b><small>${ex.sessions.length} ${ex.sessions.length === 1 ? 'session' : 'sessions'} · last ${dateLabel(ex.sessions.at(-1).date, {month: 'short', day: 'numeric'})}</small></span>
      <span class="exercise-best">${best}</span></button>`;
  }).join('');

  const ex = stats.find(s => s.key === selectedExercise);
  const weighted = ex.best.weight > 0;
  const available = weighted ? ['e1rm', 'weight', 'volume', 'reps'] : ['reps'];
  if (!available.includes(progressMetric)) progressMetric = available[0];
  const metric = METRICS[progressMetric];
  const points = ex.sessions.map(s => ({date: s.date, value: metric.get(s)}));
  const first = points[0].value, latest = points.at(-1).value;
  const change = first ? (latest - first) / first * 100 : 0;
  const records = weighted
    ? [['Heaviest set', `${fmt(ex.best.weight, 2)} ${unit}`, ex.bestDates.weight], ['Best est. 1RM', `${fmt(ex.best.e1rm, 1)} ${unit}`, ex.bestDates.e1rm], ['Most reps', `${ex.best.reps}`, ex.bestDates.reps], ['Best session volume', `${compact(ex.best.volume)} ${unit}`, ex.bestDates.volume]]
    : [['Most reps in a set', `${ex.best.reps}`, ex.bestDates.reps], ['Sessions', `${ex.sessions.length}`, ex.sessions.at(-1).date]];
  const recent = ex.sessions.slice(-5).reverse();
  $('#exercise-detail').innerHTML = `
    <div class="panel-heading"><div><h2>${escapeHtml(ex.name)}</h2><p>${ex.sessions.length} ${ex.sessions.length === 1 ? 'session' : 'sessions'} since ${dateLabel(ex.sessions[0].date)}</p></div>
      ${points.length > 1 ? `<span class="trend ${change >= 0 ? 'up' : 'down'}">${change >= 0 ? '▲' : '▼'} ${fmt(Math.abs(change), 1)}% ${metric.label.toLowerCase()}</span>` : ''}</div>
    <div class="record-grid">${records.map(([label, value, d]) => `<div class="record"><span>${label}</span><b>${value}</b><small>${d ? dateLabel(d, {month: 'short', day: 'numeric', year: 'numeric'}) : ''}</small></div>`).join('')}</div>
    <div class="metric-tabs" role="tablist">${available.map(m => `<button role="tab" data-metric="${m}" class="${m === progressMetric ? 'active' : ''}">${METRICS[m].label}</button>`).join('')}</div>
    ${points.length > 1 ? lineChart(points, metric.suffix()) : `<div class="chart-hint">Log ${escapeHtml(ex.name)} again to see a trend line.</div>${lineChart(points, metric.suffix())}`}
    <div class="mini-label">RECENT SESSIONS</div>
    <div class="session-table">${recent.map(s => `<div><span>${dateLabel(s.date, {month: 'short', day: 'numeric', year: 'numeric'})}</span><span>${s.sets} ${s.sets === 1 ? 'set' : 'sets'} · ${s.reps} reps</span><span>${weighted ? `top ${fmt(s.topWeight, 2)} ${unit}` : `best ${s.maxReps}`}</span></div>`).join('')}</div>`;
}

function renderUnits() {
  $$('[data-unit]').forEach(b => b.classList.toggle('active', b.dataset.unit === unit));
  $$('.unit-label').forEach(el => { el.textContent = el.tagName === 'SMALL' ? ` ${unit}` : unit; });
}

function render() {
  const stats = buildExerciseStats();
  renderUnits();
  renderOverview();
  renderHistory();
  renderProgress(stats);
  renderAchievements(stats);
  $('#exercise-options').innerHTML = stats.map(s => `<option value="${escapeHtml(s.name)}"></option>`).join('');
}

async function loadWorkouts() {
  try {
    const r = await fetch('/api/workouts');
    if (!r.ok) throw Error();
    workouts = await r.json();
    render();
  } catch { toast('Could not load workout history.'); }
}

// ---------- modal ----------
function updateSetUi() {
  const rows = $$('.set-row', $('#sets-container'));
  $('#set-columns').hidden = rows.length === 0;
  let volume = 0;
  rows.forEach(row => { volume += Number($('[data-field="reps"]', row).value || 0) * Number($('[data-field="weight"]', row).value || 0); });
  $('#set-summary').textContent = rows.length ? `${rows.length} ${rows.length === 1 ? 'set' : 'sets'}${volume ? ` · ${fmt(volume)} ${unit} volume` : ''}` : '';
}

function addSet(exercise = '', reps = '', weight = '') {
  const row = document.createElement('div');
  row.className = 'set-row';
  row.innerHTML = `<input data-field="exercise" aria-label="Exercise" placeholder="Exercise" maxlength="80" list="exercise-options" value="${escapeHtml(exercise)}">
    <input data-field="reps" aria-label="Reps" type="number" inputmode="numeric" placeholder="Reps" min="0" max="1000" value="${escapeHtml(reps)}">
    <input data-field="weight" aria-label="Weight" type="number" inputmode="decimal" placeholder="0" min="0" max="10000" step="any" value="${escapeHtml(weight)}">
    <button type="button" aria-label="Remove set" title="Remove set">×</button>`;
  $('button', row).addEventListener('click', () => { row.remove(); updateSetUi(); });
  $('#sets-container').appendChild(row);
  updateSetUi();
  return row;
}

function addSetFromPrevious() {
  const rows = $$('.set-row', $('#sets-container'));
  const last = rows.at(-1);
  const row = last ? addSet($('[data-field="exercise"]', last).value, $('[data-field="reps"]', last).value, $('[data-field="weight"]', last).value) : addSet();
  $(last && $('[data-field="exercise"]', last).value ? '[data-field="reps"]' : '[data-field="exercise"]', row).focus();
}

function openModal({title = '', mode = 'new', workout = null} = {}) {
  editingId = mode === 'edit' ? workout.id : null;
  const form = $('#workout-form');
  form.reset();
  $('#sets-container').innerHTML = '';
  $('#form-error').textContent = '';
  $('#modal-eyebrow').textContent = mode === 'edit' ? 'UPDATE YOUR LOG' : 'ADD TO YOUR LOG';
  $('#modal-title').textContent = mode === 'edit' ? 'Edit workout' : mode === 'repeat' ? 'Repeat workout' : 'Log a workout';
  $('#submit-workout').innerHTML = mode === 'edit' ? 'Save changes <span>→</span>' : 'Save workout <span>→</span>';
  form.elements.performed_on.value = mode === 'edit' ? workout.performed_on : localISODate();
  form.elements.title.value = workout ? workout.title : title;
  if (workout) {
    form.elements.duration.value = workout.duration || '';
    if (mode === 'edit') form.elements.notes.value = workout.notes || '';
    (workout.sets || []).forEach(s => addSet(s.exercise, s.reps, s.weight || ''));
  }
  updateSetUi();
  $('#modal-backdrop').classList.add('open');
  setTimeout(() => form.elements.title.focus(), 50);
}

function closeModal() { $('#modal-backdrop').classList.remove('open'); editingId = null; }
function findWorkout(id) { return workouts.find(w => w.id === Number(id)); }

async function saveWorkout(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const error = $('#form-error');
  const sets = $$('.set-row', $('#sets-container')).map(row => ({
    exercise: $('[data-field="exercise"]', row).value.trim(),
    reps: $('[data-field="reps"]', row).value,
    weight: $('[data-field="weight"]', row).value || 0,
  })).filter(s => s.exercise || s.reps !== '');
  if (!form.elements.title.value.trim()) { error.textContent = 'Give this workout a name.'; form.elements.title.focus(); return; }
  const incomplete = sets.findIndex(s => !s.exercise || s.reps === '');
  if (incomplete >= 0) { error.textContent = `Set ${incomplete + 1} needs an exercise and reps.`; return; }
  const payload = {
    title: form.elements.title.value, performed_on: form.elements.performed_on.value,
    duration: Number(form.elements.duration.value || 0), notes: form.elements.notes.value,
    sets: sets.map(s => ({exercise: s.exercise, reps: Number(s.reps), weight: Number(s.weight)})),
  };
  const button = $('#submit-workout');
  const wasEditing = editingId !== null;
  button.disabled = true;
  try {
    const r = await fetch(wasEditing ? `/api/workouts/${editingId}` : '/api/workouts', {
      method: wasEditing ? 'PUT' : 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload),
    });
    const result = await r.json();
    if (!r.ok) throw Error(result.error || 'Could not save workout.');
    const before = snapshotProgress();
    closeModal();
    await loadWorkouts();
    celebrate(result.id, before, wasEditing ? 'Workout updated.' : 'Workout saved. Nice work.');
  } catch (err) {
    error.textContent = err.message;
  } finally {
    button.disabled = false;
  }
}

async function deleteWorkout(id) {
  const w = findWorkout(id);
  if (!w || !confirm(`Delete “${w.title}” from your log?`)) return;
  const r = await fetch(`/api/workouts/${id}`, {method: 'DELETE'});
  if (r.ok) { await loadWorkouts(); toast('Workout deleted.'); } else toast('Could not delete workout.');
}

// ---------- navigation ----------
const VIEW_NAMES = {overview: 'Overview', history: 'Workout history', progress: 'Progress', achievements: 'Achievements'};
function showView(name, push = true) {
  if (!VIEW_NAMES[name]) name = 'overview';
  $$('.view').forEach(v => v.classList.toggle('active', v.id === `${name}-view`));
  $$('.nav-item').forEach(v => v.classList.toggle('active', v.dataset.view === name));
  $('#crumb').textContent = VIEW_NAMES[name];
  if (push && location.hash !== `#${name}`) history.pushState(null, '', `#${name}`);
  window.scrollTo({top: 0, behavior: 'smooth'});
}

function toast(message) {
  let t = $('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(t.timer);
  t.timer = setTimeout(() => t.classList.remove('show'), 2800);
}

// ---------- events ----------
$('#close-modal').addEventListener('click', closeModal);
$('#cancel-modal').addEventListener('click', closeModal);
$('#modal-backdrop').addEventListener('mousedown', e => { if (e.target.id === 'modal-backdrop') closeModal(); });
$('#add-set').addEventListener('click', addSetFromPrevious);
$('#sets-container').addEventListener('input', updateSetUi);
$('#sets-container').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); addSetFromPrevious(); }
});
$('#workout-form').addEventListener('submit', saveWorkout);
$('#history-search').addEventListener('input', renderHistory);
$('#repeat-last').addEventListener('click', () => workouts[0] && startLive({workout: workouts[0]}));

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); if (!$('#live').hidden) minimizeLive(); }
  const busy = $('#modal-backdrop').classList.contains('open') || !$('#live').hidden || e.target.matches('input, textarea') || e.metaKey || e.ctrlKey;
  if (e.key === 'n' && !busy) { e.preventDefault(); openModal(); }
  if (e.key === 's' && !busy) { e.preventDefault(); startLive(); }
});

document.addEventListener('click', e => {
  const target = e.target.closest('[data-edit], [data-repeat], [data-delete], [data-open-modal], [data-start-live], [data-focus], [data-view], [data-goto], [data-exercise], [data-metric], [data-unit], [data-activity], [data-rest], [data-rest-default]');
  if (!target) return;
  const d = target.dataset;
  if (d.edit) openModal({mode: 'edit', workout: findWorkout(d.edit)});
  else if (d.repeat) openModal({mode: 'repeat', workout: findWorkout(d.repeat)});
  else if (d.delete) deleteWorkout(d.delete);
  else if ('openModal' in d) openModal();
  else if ('startLive' in d) startLive();
  else if (d.focus) startLive({title: d.focus, workout: workouts.find(w => w.title === d.focus)});
  else if (d.activity) { activityMode = d.activity; renderActivityMode(); }
  else if (d.rest) adjustRest(d.rest);
  else if (d.restDefault) setRestDefault(Number(d.restDefault));
  else if (d.view || d.goto) showView(d.view || d.goto);
  else if (d.exercise) { selectedExercise = d.exercise; renderProgress(buildExerciseStats()); }
  else if (d.metric) { progressMetric = d.metric; renderProgress(buildExerciseStats()); }
  else if (d.unit) { unit = d.unit; localStorage.setItem('repwise-unit', unit); render(); }
});

window.addEventListener('popstate', () => showView(location.hash.slice(1), false));

// ---------- year heatmap ----------
function renderActivityMode() {
  $$('[data-activity]').forEach(b => b.classList.toggle('active', b.dataset.activity === activityMode));
  $('#day-chart').hidden = activityMode !== 'days';
  $('#activity-chart').hidden = activityMode !== 'weeks';
  $('#heatmap').hidden = activityMode !== 'year';
  $('#activity-caption').textContent = {
    days: 'Minutes trained each day this week',
    weeks: 'Workouts per week, last 12 weeks',
    year: `${workouts.filter(w => parseDate(w.performed_on) > new Date(Date.now() - 365 * DAY)).length} workouts in the last year`
  }[activityMode];
}

function renderHeatmap() {
  const minutes = new Map(), titles = new Map();
  for (const w of workouts) {
    minutes.set(w.performed_on, (minutes.get(w.performed_on) || 0) + (Number(w.duration) || 30));
    titles.set(w.performed_on, [...(titles.get(w.performed_on) || []), w.title]);
  }
  const end = new Date(); end.setHours(12, 0, 0, 0);
  const start = weekStart(new Date(end.getTime() - 52 * 7 * DAY)); start.setHours(12);
  const cells = [], months = [];
  let lastMonth = -1, col = 0;
  for (let d = new Date(start); d <= end; d = new Date(d.getTime() + DAY)) {
    const iso = localISODate(d), dow = (d.getDay() + 6) % 7;
    if (dow === 0 && d.getMonth() !== lastMonth && d.getDate() <= 7) { months.push(`<span style="grid-column:${col + 1}">${d.toLocaleDateString(undefined, {month: 'short'})}</span>`); lastMonth = d.getMonth(); }
    const m = minutes.get(iso) || 0;
    const level = m === 0 ? 0 : m < 30 ? 1 : m < 50 ? 2 : m < 75 ? 3 : 4;
    const tip = m ? `${dateLabel(iso)}: ${titles.get(iso).join(', ')} (${m} min)` : `${dateLabel(iso)}: rest day`;
    cells.push(`<i class="hm-${level}" style="grid-column:${col + 1};grid-row:${dow + 1}" title="${escapeHtml(tip)}"></i>`);
    if (dow === 6) col++;
  }
  $('#heatmap').innerHTML = `<div class="hm-months" style="grid-template-columns:repeat(${col + 1},1fr)">${months.join('')}</div>
    <div class="hm-grid" style="grid-template-columns:repeat(${col + 1},1fr)">${cells.join('')}</div>
    <div class="hm-legend">Less <i class="hm-0"></i><i class="hm-1"></i><i class="hm-2"></i><i class="hm-3"></i><i class="hm-4"></i> More</div>`;
  renderActivityMode();
}

// ---------- levels & achievements ----------
const LEVEL_TITLES = [[15, 'Legend'], [10, 'Beast'], [6, 'Athlete'], [3, 'Regular'], [1, 'Rookie']];
function levelFor(xp) {
  let level = 1, floor = 0;
  while (xp >= floor + 100 + 50 * (level - 1)) { floor += 100 + 50 * (level - 1); level++; }
  const next = floor + 100 + 50 * (level - 1);
  return {level, floor, next, title: LEVEL_TITLES.find(([min]) => level >= min)[1], pct: (xp - floor) / (next - floor) * 100};
}

function longestWeekStreak() {
  const weeks = [...new Set(workouts.map(w => weekStart(parseDate(w.performed_on)).getTime()))].sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  for (const t of weeks) { run = prev !== null && Math.round((t - prev) / (7 * DAY)) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
  return best;
}

function trainingTotals(stats) {
  const prCount = [...prIndex.values()].reduce((n, prs) => n + prs.length, 0);
  const minutes = workouts.reduce((n, w) => n + Number(w.duration || 0), 0);
  const volume = workouts.reduce((n, w) => n + volumeOf(w), 0);
  const sets = workouts.reduce((n, w) => n + (w.sets || []).length, 0);
  const xpParts = [['Workouts', workouts.length * 50], ['Minutes', minutes], ['Records', prCount * 30], ['Volume', Math.floor(volume / 1000) * 5]];
  return {
    prCount, minutes, volume, sets, xpParts,
    xp: xpParts.reduce((n, [, v]) => n + v, 0),
    streak: longestWeekStreak(),
    exercises: stats.length,
    longest: Math.max(0, ...workouts.map(w => Number(w.duration || 0))),
    biggest: Math.max(0, ...workouts.map(volumeOf)),
    weekendDays: new Set(workouts.filter(w => [0, 6].includes(parseDate(w.performed_on).getDay())).map(w => w.performed_on)).size,
  };
}

const ACHIEVEMENTS = [
  {id: 'first', icon: '🏁', name: 'First rep', desc: 'Log your first workout', goal: 1, value: t => workouts.length},
  {id: 'ten', icon: '🔟', name: 'Getting serious', desc: 'Log 10 workouts', goal: 10, value: t => workouts.length},
  {id: 'quarter', icon: '💪', name: 'Committed', desc: 'Log 25 workouts', goal: 25, value: t => workouts.length},
  {id: 'century', icon: '💯', name: 'Century club', desc: 'Log 100 workouts', goal: 100, value: t => workouts.length},
  {id: 'streak3', icon: '🔥', name: 'On a roll', desc: 'Train 3 weeks in a row', goal: 3, value: t => t.streak},
  {id: 'streak8', icon: '⚡', name: 'Unstoppable', desc: 'Train 8 weeks in a row', goal: 8, value: t => t.streak},
  {id: 'pr1', icon: '🏆', name: 'Record breaker', desc: 'Set your first personal record', goal: 1, value: t => t.prCount},
  {id: 'pr10', icon: '👑', name: 'PR machine', desc: 'Set 10 personal records', goal: 10, value: t => t.prCount},
  {id: 'hour', icon: '⏱️', name: 'Hour of power', desc: 'Train for 60+ minutes in one session', goal: 60, value: t => t.longest},
  {id: 'tenk', icon: '🏋️', name: 'Heavy day', desc: `Move 10,000 in one workout`, goal: 10000, value: t => t.biggest},
  {id: 'ton', icon: '🚀', name: 'Ton mover', desc: 'Move 100,000 total volume', goal: 100000, value: t => t.volume},
  {id: 'variety', icon: '🎯', name: 'Well rounded', desc: 'Log 10 different exercises', goal: 10, value: t => t.exercises},
  {id: 'sets500', icon: '🧱', name: 'Brick by brick', desc: 'Complete 500 sets', goal: 500, value: t => t.sets},
  {id: 'weekend', icon: '🌅', name: 'Weekend warrior', desc: 'Train on 10 weekend days', goal: 10, value: t => t.weekendDays},
];

function snapshotProgress() {
  const t = trainingTotals(buildExerciseStats());
  return {unlocked: new Set(ACHIEVEMENTS.filter(a => a.value(t) >= a.goal).map(a => a.id)), level: levelFor(t.xp).level};
}

function renderAchievements(stats) {
  const t = trainingTotals(stats);
  const lv = levelFor(t.xp);
  $('#level-badge').textContent = lv.level;
  $('#level-title').textContent = `Level ${lv.level} · ${lv.title}`;
  $('#level-xp').textContent = `${fmt(t.xp)} XP`;
  $('#level-bar').style.width = `${lv.pct}%`;
  $('#level-ring').style.setProperty('--pct', lv.pct);
  $('#level-ring').innerHTML = `<span>${lv.level}</span><small>LEVEL</small>`;
  $('#hero-title').textContent = lv.title;
  $('#hero-next').textContent = `${fmt(t.xp)} XP · ${fmt(lv.next - t.xp)} XP to level ${lv.level + 1}`;
  $('#hero-bar').style.width = `${lv.pct}%`;
  $('#xp-breakdown').innerHTML = t.xpParts.map(([k, v]) => `<span><b>${fmt(v)}</b>${k}</span>`).join('');
  const unlocked = ACHIEVEMENTS.filter(a => a.value(t) >= a.goal).length;
  $('#badge-caption').textContent = `${unlocked} of ${ACHIEVEMENTS.length} unlocked`;
  $('#badge-grid').innerHTML = ACHIEVEMENTS.map(a => {
    const v = a.value(t), done = v >= a.goal;
    return `<article class="badge${done ? ' unlocked' : ''}"><div class="badge-icon">${a.icon}</div><b>${a.name}</b><small>${a.desc}</small>
      ${done ? '<span class="badge-state">Unlocked</span>' : `<div class="badge-bar"><i style="width:${Math.min(100, v / a.goal * 100)}%"></i></div><span class="badge-state">${compact(Math.min(v, a.goal))} / ${compact(a.goal)}</span>`}</article>`;
  }).join('');
}

function celebrate(newId, before, fallback) {
  const after = snapshotProgress();
  const newBadges = ACHIEVEMENTS.filter(a => after.unlocked.has(a.id) && !before.unlocked.has(a.id));
  const prs = newId && prIndex.get(newId);
  const messages = [];
  if (prs) messages.push(`New PR! ${prs.map(p => `${p.name} ${p.label}`).join(', ')}`);
  if (after.level > before.level) messages.push(`Level up! You're now level ${after.level}`);
  if (newBadges.length) messages.push(`${newBadges.map(a => `${a.icon} ${a.name}`).join(', ')} unlocked`);
  if (messages.length) confetti();
  toast(messages.length ? messages.join(' · ') : fallback);
}

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = $('#confetti');
  const colors = ['#c3f36b', '#a8df4d', '#f2ad68', '#c8a7f3', '#83c7dc', '#f4f5ef'];
  for (let i = 0; i < 140; i++) {
    const piece = document.createElement('i');
    piece.style.background = colors[i % colors.length];
    piece.style.left = `${50 + (Math.random() - 0.5) * 30}%`;
    if (i % 3 === 0) piece.style.borderRadius = '50%';
    layer.appendChild(piece);
    const angle = Math.random() * Math.PI - Math.PI, speed = 300 + Math.random() * 500;
    const dx = Math.cos(angle) * speed, dy = Math.sin(angle) * speed;
    piece.animate([
      {transform: 'translate(0,0) rotate(0)', opacity: 1},
      {transform: `translate(${dx}px, ${dy}px) rotate(${Math.random() * 720}deg)`, opacity: 1, offset: 0.4},
      {transform: `translate(${dx * 1.3}px, ${dy + 900}px) rotate(${Math.random() * 1440}deg)`, opacity: 0},
    ], {duration: 1800 + Math.random() * 1200, easing: 'cubic-bezier(.2,.7,.4,1)'}).onfinish = () => piece.remove();
  }
}

// ---------- live workout ----------
const LIVE_KEY = 'repwise-live';
let live = null;
let liveTicker = null;
let wakeLock = null;
let audioCtx = null;

function saveLive() { if (live) localStorage.setItem(LIVE_KEY, JSON.stringify(live)); else localStorage.removeItem(LIVE_KEY); }
function clock(ms) { const t = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), sec = t % 60; return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(sec).padStart(2, '0')}`; }

function startLive({title = '', workout = null} = {}) {
  if (live) { if (!confirm('You already have a workout in progress. Discard it and start a new one?')) { openLive(); return; } }
  live = {
    title: workout ? workout.title : title,
    startedAt: Date.now(),
    restDefault: Number(localStorage.getItem('repwise-rest') ?? 90),
    restEndsAt: null, restTotal: 0,
    sets: workout?.sets?.length ? workout.sets.map(s => ({exercise: s.exercise, reps: s.reps, weight: s.weight || '', done: false})) : [{exercise: '', reps: '', weight: '', done: false}],
  };
  saveLive();
  openLive();
}

function restoreLive() {
  try { live = JSON.parse(localStorage.getItem(LIVE_KEY)); } catch { live = null; }
  if (live) { startTicker(); updatePill(); }
}

async function openLive() {
  closeModal();
  $('#live').hidden = false;
  $('#live-pill').hidden = true;
  $('#live-title').value = live.title;
  renderLiveSets();
  startTicker();
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
  if (!live.title) $('#live-title').focus();
}

function minimizeLive() {
  $('#live').hidden = true;
  updatePill();
  wakeLock?.release?.(); wakeLock = null;
}

function updatePill() { $('#live-pill').hidden = !live || !$('#live').hidden; tick(); }

function startTicker() { clearInterval(liveTicker); liveTicker = setInterval(tick, 250); tick(); }

function tick() {
  if (!live) { clearInterval(liveTicker); return; }
  const elapsed = clock(Date.now() - live.startedAt);
  $('#live-clock').textContent = elapsed;
  const resting = live.restEndsAt && live.restEndsAt > Date.now();
  $('#live-pill-text').textContent = resting ? `Rest ${clock(live.restEndsAt - Date.now())}` : `${live.title || 'Workout'} · ${elapsed}`;
  $('#rest-panel').hidden = !live.restEndsAt;
  if (live.restEndsAt) {
    const left = live.restEndsAt - Date.now();
    if (left <= 0) { live.restEndsAt = null; saveLive(); beep(true); $('#rest-panel').hidden = true; toast('Rest over — next set!'); return; }
    const secs = Math.ceil(left / 1000);
    if (secs <= 3 && secs !== live.lastTick) { live.lastTick = secs; beep(false); }
    $('#rest-time').textContent = clock(left);
    $('#rest-bar').style.width = `${left / (live.restTotal * 1000) * 100}%`;
  }
}

function beep(final) {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = final ? [880, 1175] : [660];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.frequency.value = freq; osc.type = 'sine';
      const t = audioCtx.currentTime + i * 0.16;
      gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      osc.connect(gain).connect(audioCtx.destination); osc.start(t); osc.stop(t + 0.16);
    });
    if (final) navigator.vibrate?.([200, 100, 200]);
  } catch { /* audio unavailable */ }
}

function startRest() {
  if (!live.restDefault) return;
  live.restTotal = live.restDefault;
  live.restEndsAt = Date.now() + live.restDefault * 1000;
  live.lastTick = null;
  audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
  saveLive(); tick();
}

function adjustRest(action) {
  if (!live?.restEndsAt) return;
  if (action === 'skip') live.restEndsAt = null;
  else { live.restEndsAt += Number(action) * 1000; live.restTotal = Math.max(live.restTotal + Number(action), 1); }
  saveLive(); tick();
}

function setRestDefault(seconds) {
  live.restDefault = seconds;
  localStorage.setItem('repwise-rest', seconds);
  saveLive(); renderRestOptions();
}

function renderRestOptions() { $$('[data-rest-default]').forEach(b => b.classList.toggle('active', Number(b.dataset.restDefault) === live.restDefault)); }

function lastTimeHint(exercise) {
  const key = exerciseKey(exercise || '');
  if (!key) return '';
  for (const w of workouts) {
    const sets = (w.sets || []).filter(s => exerciseKey(s.exercise) === key);
    if (sets.length) {
      const top = sets.reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a));
      return `Last time (${dateLabel(w.performed_on, {month: 'short', day: 'numeric'})}): ${sets.length} × ${top.reps}${top.weight ? ` @ ${fmt(top.weight, 2)} ${unit}` : ''}`;
    }
  }
  return 'First time — set a baseline!';
}

function renderLiveSets() {
  renderRestOptions();
  $('#live-sets').innerHTML = live.sets.map((s, i) => {
    const newGroup = i === 0 || exerciseKey(live.sets[i - 1].exercise) !== exerciseKey(s.exercise);
    return `${newGroup && s.exercise ? `<div class="live-hint">${escapeHtml(lastTimeHint(s.exercise))}</div>` : ''}
    <div class="live-row${s.done ? ' done' : ''}" data-index="${i}">
      <input data-live="exercise" aria-label="Exercise" placeholder="Exercise" maxlength="80" list="exercise-options" value="${escapeHtml(s.exercise)}">
      <input data-live="reps" aria-label="Reps" type="number" inputmode="numeric" placeholder="Reps" min="0" max="1000" value="${escapeHtml(s.reps)}">
      <input data-live="weight" aria-label="Weight" type="number" inputmode="decimal" placeholder="0" min="0" max="10000" step="any" value="${escapeHtml(s.weight)}">
      <button type="button" class="check-btn" data-live-check="${i}" aria-label="Mark set done" aria-pressed="${s.done}">✓</button>
      <button type="button" class="remove-btn" data-live-remove="${i}" aria-label="Remove set">×</button>
    </div>`;
  }).join('');
  updateLiveProgress();
}

function updateLiveProgress() {
  const done = live.sets.filter(s => s.done);
  const volume = done.reduce((n, s) => n + Number(s.reps || 0) * Number(s.weight || 0), 0);
  $('#live-progress').textContent = `${done.length}/${live.sets.length} sets done${volume ? ` · ${fmt(volume)} ${unit}` : ''}`;
}

function addLiveSet(blank) {
  const last = live.sets.at(-1);
  live.sets.push(blank || !last ? {exercise: '', reps: '', weight: '', done: false} : {exercise: last.exercise, reps: last.reps, weight: last.weight, done: false});
  saveLive(); renderLiveSets();
  const row = $$('.live-row').at(-1);
  $(blank || !last?.exercise ? '[data-live="exercise"]' : '[data-live="reps"]', row).focus();
}

async function finishLive() {
  const error = $('#live-error');
  live.title = $('#live-title').value.trim();
  if (!live.title) { error.textContent = 'Give this workout a name.'; $('#live-title').focus(); return; }
  const filled = live.sets.filter(s => s.exercise.trim() && s.reps !== '');
  const chosen = live.sets.some(s => s.done) ? live.sets.filter(s => s.done) : filled;
  const incomplete = chosen.find(s => !s.exercise.trim() || s.reps === '');
  if (incomplete) { error.textContent = 'Every completed set needs an exercise and reps.'; return; }
  const payload = {
    title: live.title, performed_on: localISODate(new Date(live.startedAt)),
    duration: Math.max(1, Math.round((Date.now() - live.startedAt) / 60000)), notes: '',
    sets: chosen.map(s => ({exercise: s.exercise.trim(), reps: Number(s.reps), weight: Number(s.weight || 0)})),
  };
  const button = $('#live-finish');
  button.disabled = true;
  try {
    const r = await fetch('/api/workouts', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
    const result = await r.json();
    if (!r.ok) throw Error(result.error || 'Could not save workout.');
    const before = snapshotProgress();
    endLive();
    await loadWorkouts();
    showView('overview');
    celebrate(result.id, before, `Workout saved · ${payload.duration} min, ${payload.sets.length} sets. Great job!`);
  } catch (err) {
    error.textContent = err.message;
  } finally {
    button.disabled = false;
  }
}

function endLive() {
  live = null; saveLive();
  clearInterval(liveTicker);
  $('#live').hidden = true; $('#live-pill').hidden = true; $('#live-error').textContent = '';
  wakeLock?.release?.(); wakeLock = null;
}

$('#live-title').addEventListener('input', e => { live.title = e.target.value; saveLive(); });
$('#live-sets').addEventListener('input', e => {
  const row = e.target.closest('.live-row');
  if (!row) return;
  live.sets[row.dataset.index][e.target.dataset.live] = e.target.value;
  saveLive(); updateLiveProgress();
});
$('#live-sets').addEventListener('change', e => {
  if (e.target.dataset.live !== 'exercise') return;
  setTimeout(() => {
    const active = document.activeElement, index = active?.closest?.('.live-row')?.dataset.index, field = active?.dataset?.live;
    renderLiveSets();
    if (index !== undefined && field) $(`.live-row[data-index="${index}"] [data-live="${field}"]`)?.focus();
  });
});
$('#live-sets').addEventListener('click', e => {
  const check = e.target.closest('[data-live-check]'), remove = e.target.closest('[data-live-remove]');
  if (check) {
    const set = live.sets[check.dataset.liveCheck];
    if (!set.done && (!set.exercise.trim() || set.reps === '')) { $('#live-error').textContent = 'Add an exercise and reps before checking off a set.'; return; }
    $('#live-error').textContent = '';
    set.done = !set.done;
    if (set.done) startRest();
    saveLive(); renderLiveSets();
  } else if (remove) {
    live.sets.splice(Number(remove.dataset.liveRemove), 1);
    if (!live.sets.length) live.sets.push({exercise: '', reps: '', weight: '', done: false});
    saveLive(); renderLiveSets();
  }
});
$('#live-sets').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); addLiveSet(false); } });
$('#live-add-set').addEventListener('click', () => addLiveSet(false));
$('#live-add-exercise').addEventListener('click', () => addLiveSet(true));
$('#live-minimize').addEventListener('click', minimizeLive);
$('#live-pill').addEventListener('click', openLive);
$('#live-finish').addEventListener('click', finishLive);
$('#live-discard').addEventListener('click', () => { if (confirm('Discard this workout? Nothing will be saved.')) endLive(); });

// ---------- boot ----------
showView(location.hash.slice(1) || 'overview', false);
restoreLive();
loadWorkouts();
