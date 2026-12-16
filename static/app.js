const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const DAY = 86400000;

let workouts = [];
let prIndex = new Map();
let editingId = null;
let selectedExercise = null;
let progressMetric = 'e1rm';
let unit = localStorage.getItem('repwise-unit') || 'lb';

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
  const monthAgo = localISODate(new Date(Date.now() - 30 * DAY));
  $('#month-volume').textContent = compact(workouts.filter(w => w.performed_on > monthAgo).reduce((n, w) => n + volumeOf(w), 0));
  $('#recent-list').innerHTML = workouts.slice(0, 4).map(workoutRow).join('');
  $('#recent-empty').style.display = workouts.length ? 'none' : 'block';
  const last = workouts[0];
  $('#repeat-last').hidden = !last;
  if (last) $('#repeat-last-name').textContent = `${last.title} · ${dateLabel(last.performed_on, {month: 'short', day: 'numeric'})}`;
  const recentPrs = workouts.filter(w => prIndex.has(w.id)).slice(0, 3)
    .flatMap(w => prIndex.get(w.id).map(p => ({...p, date: w.performed_on}))).slice(0, 4);
  $('#recent-prs').innerHTML = recentPrs.length ? `<div class="mini-label">RECENT RECORDS</div>${recentPrs.map(p =>
    `<div class="pr-item"><span class="pr-badge">PR</span><span class="pr-name">${escapeHtml(p.name)}</span><span class="pr-value">${escapeHtml(p.label)}</span></div>`).join('')}` : '';
  renderActivity();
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
    const newId = result.id;
    closeModal();
    await loadWorkouts();
    const prs = newId && prIndex.get(newId);
    toast(wasEditing ? 'Workout updated.' : prs ? `New PR! ${prs.map(p => `${p.name} ${p.label}`).join(', ')}` : 'Workout saved. Nice work.');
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
const VIEW_NAMES = {overview: 'Overview', history: 'Workout history', progress: 'Progress'};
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
$('#repeat-last').addEventListener('click', () => workouts[0] && openModal({mode: 'repeat', workout: workouts[0]}));

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
  if (e.key === 'n' && !e.metaKey && !e.ctrlKey && !$('#modal-backdrop').classList.contains('open') && !e.target.matches('input, textarea')) { e.preventDefault(); openModal(); }
});

document.addEventListener('click', e => {
  const target = e.target.closest('[data-edit], [data-repeat], [data-delete], [data-open-modal], [data-focus], [data-view], [data-goto], [data-exercise], [data-metric], [data-unit]');
  if (!target) return;
  const d = target.dataset;
  if (d.edit) openModal({mode: 'edit', workout: findWorkout(d.edit)});
  else if (d.repeat) openModal({mode: 'repeat', workout: findWorkout(d.repeat)});
  else if (d.delete) deleteWorkout(d.delete);
  else if ('openModal' in d) openModal();
  else if (d.focus) openModal({title: d.focus});
  else if (d.view || d.goto) showView(d.view || d.goto);
  else if (d.exercise) { selectedExercise = d.exercise; renderProgress(buildExerciseStats()); }
  else if (d.metric) { progressMetric = d.metric; renderProgress(buildExerciseStats()); }
  else if (d.unit) { unit = d.unit; localStorage.setItem('repwise-unit', unit); render(); }
});

window.addEventListener('popstate', () => showView(location.hash.slice(1), false));
showView(location.hash.slice(1) || 'overview', false);
loadWorkouts();
