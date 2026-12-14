(() => {
'use strict';

/* ================= данные ================= */
const KEY = 'set.v1';
const $ = (s, el = document) => el.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);

function fromSeed() {
  return (window.SEED || []).map(([date, list], i) => ({
    id: 's' + i,
    date,
    ex: list.map(([name, str]) => ({ name, sets: parseSets(str) })),
  }));
}
function parseSets(str) {
  const sets = []; let w = '';
  for (const t of str.split(/[\s,]+/).filter(Boolean)) {
    const m = t.match(/^(\d+)(?:x(\d+))?$/);
    if (m) for (let k = 0; k < (+m[2] || 1); k++) sets.push({ r: +m[1], w });
    else w = t;
  }
  return sets;
}

/* вес хранится коротко: «40кг», «22.5кг», «5бл», «5бл+1» */
function normLoad(v) {
  v = String(v || '').trim().toLowerCase().replace(',', '.');
  if (!v) return '';
  if (/^\d+(\.\d+)?$/.test(v)) return v + 'кг';
  return v
    .replace(/\s*(кг|kg)(?![а-яёa-z])/, 'кг')
    .replace(/(\d+)\s*(блок|блин|бл)[а-яё]*/, '$1бл')
    .replace(/\s*\+\s*/g, '+')
    .replace(/\s+/g, ' ').trim();
}

let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!db || !Array.isArray(db.workouts)) db = { v: 1, workouts: fromSeed() };
db.workouts = db.workouts.filter(w => w.ex.length);
// починка записей, испорченных старой версией («20 кг» → «20кг»)
db.workouts.forEach(w => w.ex.forEach(e => e.sets.forEach(s => { s.w = normLoad(s.w); })));
save();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
const sorted = () => [...db.workouts].sort((a, b) => b.date.localeCompare(a.date) || (b.t || 0) - (a.t || 0));
const byId = id => db.workouts.find(w => w.id === id);

/* ================= даты и слова ================= */
const MON = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MON_G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_P = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const MON_S = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const WD_S = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date());
const daysBetween = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const plural = (n, a, b, c) => { n = Math.abs(n) % 100; const k = n % 10; return n > 10 && n < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
const num = n => String(n).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const days = n => `${n} ${plural(n, 'день', 'дня', 'дней')}`;

function ago(date) {
  const d = daysBetween(date, today());
  if (d <= 0) return 'сегодня';
  if (d === 1) return 'вчера';
  if (d < 7) return `${days(d)} назад`;
  if (d < 35) { const w = Math.round(d / 7); return `${w} ${plural(w, 'неделю', 'недели', 'недель')} назад`; }
  const m = Math.round(d / 30); return `${m} ${plural(m, 'месяц', 'месяца', 'месяцев')} назад`;
}
function fullDate(s) {
  const d = pd(s), t = today();
  const yr = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '';
  if (s === t) return 'Сегодня';
  if (daysBetween(s, t) === 1) return 'Вчера';
  return `${d.getDate()} ${MON_G[d.getMonth()]}${yr}`;
}

function fmtLoad(w) {
  if (!w) return '';
  return w.replace('.', ',')
    .replace(/^(\d+(?:,\d+)?)кг/, '$1 кг')
    .replace(/^(\d+)бл/, (m, n) => `${n} ${plural(+n, 'блок', 'блока', 'блоков')}`)
    .replace(/\+/g, ' +');
}
function loadVal(w) {
  let m = (w || '').match(/^(\d+(?:\.\d+)?)кг/);
  if (m) return { u: 'kg', v: +m[1] };
  m = (w || '').match(/^(\d+)бл(?:\+(\d+))?/);
  if (m) return { u: 'bl', v: +m[1] + (m[2] ? +m[2] * 0.5 : 0) };
  return { u: '', v: 0 };
}
const kg = w => { const l = loadVal(w); return l.u === 'kg' ? l.v : null; };
/* подход лучше прошлого: тяжелее при той же единице веса или больше повторений */
function beats(s, ref) {
  if (!ref) return false;
  const a = loadVal(s.w), b = loadVal(ref.w);
  if (a.u === b.u && a.v !== b.v) return a.v > b.v;
  return s.r > ref.r;
}
function loadsLabel(sets) {
  const ls = [];
  sets.forEach(s => { if (s.w && ls[ls.length - 1] !== s.w) ls.push(s.w); });
  return ls.map(fmtLoad).join(' → ');
}

/* последнее выполнение упражнения до даты */
function lastTime(name, beforeDate, exceptId) {
  for (const w of sorted()) {
    if (w.id === exceptId || w.date > beforeDate) continue;
    const e = w.ex.find(x => x.name.toLowerCase() === name.toLowerCase());
    if (e && e.sets.length) return { w, e };
  }
  return null;
}
const refSets = (w, e) => lastTime(e.name, w.date, w.id)?.e.sets || [];
const isLive = w => w.date === today();

function allNames() {
  const m = new Map();
  sorted().forEach((w, i) => w.ex.forEach(e => {
    const k = e.name.toLowerCase();
    const o = m.get(k) || { name: e.name, n: 0, score: 0 };
    o.n++; o.score += 1 / (1 + i * 0.15);
    m.set(k, o);
  }));
  return [...m.values()].sort((a, b) => b.score - a.score);
}
function bestRecord(w) {
  let best = null;
  w.ex.forEach(e => {
    const ref = refSets(w, e);
    e.sets.forEach((s, k) => {
      const r = ref[k];
      if (!beats(s, r)) return;
      const a = loadVal(s.w), b = loadVal(r.w);
      let o;
      if (a.u && a.u === b.u && a.v > b.v) {
        const d = Math.round((a.v - b.v) * 10) / 10;
        o = { score: 100 + d, d, unit: a.u === 'kg' ? 'кг' : plural(d, 'блок', 'блока', 'блоков'), name: e.name };
      } else {
        const d = s.r - r.r;
        o = { score: d, d, unit: plural(d, 'повторение', 'повторения', 'повторений'), name: e.name };
      }
      if (!best || o.score > best.score) best = o;
    });
  });
  return best;
}
function countWins(w) {
  return w.ex.reduce((n, e) => { const ref = refSets(w, e); return n + e.sets.filter((s, k) => beats(s, ref[k])).length; }, 0);
}

/* ================= рендер и роутинг ================= */
const app = $('#app');
const dock = $('#dock');
let route = { name: '' };
let enter = 'v-f';
let flashId = null;

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  if (h.startsWith('w/')) return { name: 'w', id: h.slice(2) };
  if (h === 'stats') return { name: 'stats' };
  return { name: 'home' };
}
function go(hash, dir) { enter = dir || 'v-f'; if (location.hash === hash) render(); else location.hash = hash; }
window.addEventListener('hashchange', () => {
  const next = parseHash();
  if (!enter || enter === 'auto') enter = next.name === 'w' ? 'v-r' : route.name === 'w' ? 'v-l' : 'v-f';
  closeSheet(true);
  render();
});

function render() {
  const prev = route;
  route = parseHash();
  if (route.name === 'w' && !byId(route.id)) { location.replace('#/'); return; }
  if (prev.name === 'w' && prev.id !== route.id) cleanup(prev.id);
  const anim = enter;
  enter = 'auto';
  if (route.name === 'home') renderHome();
  else if (route.name === 'stats') renderStats();
  else renderWorkout(route.id);
  if (anim && anim !== 'auto') {
    app.classList.remove('v-r', 'v-l', 'v-f'); void app.offsetWidth; app.classList.add(anim);
    window.scrollTo(0, 0);
  }
}
function cleanup(id) {
  const w = byId(id);
  if (!w) return;
  w.ex = w.ex.filter(e => e.sets.length || !e.keep);
  w.ex.forEach(e => delete e.keep);
  if (!w.ex.length) db.workouts = db.workouts.filter(x => x !== w);
  save();
}

const ICON = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  check: '<svg class="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};

const tabs = on => `<header class="top"><nav class="tabs">
  <a href="#/" class="${on === 'home' ? 'on' : ''}">тренировки</a>
  <a href="#/stats" class="${on === 'stats' ? 'on' : ''}">статистика</a></nav></header>`;

function setDock(html) { dock.innerHTML = html ? `<div class="dock-in">${html}</div>` : ''; }

/* ---------- главная ---------- */
let goal = +localStorage.getItem('set.goal') || 3;
function homeHero(list) {
  const now = new Date();
  const t = today();
  const last = list[0];
  const gap = last ? daysBetween(last.date, t) : null;

  // неделя с понедельника; цель меняется тапом
  const dow = (now.getDay() + 6) % 7;
  const mon = new Date(now); mon.setDate(now.getDate() - dow);
  const M = iso(mon);
  const week = list.filter(w => w.date >= M && w.date <= t).length;
  const trainedToday = last && last.date === t;
  const need = Math.max(0, goal - week);
  const left = 7 - dow - (trainedToday ? 1 : 0); // дни, когда ещё можно прийти

  // состояние всего экрана: закрыта неделя / сегодня есть / впритык / пауза / обычно
  let state = '', line;
  if (!last) line = 'начните первую';
  else if (need === 0) { state = 'ok'; line = week > goal ? `неделя закрыта · +${week - goal} сверх плана` : 'неделя закрыта'; }
  else if (gap > 7) { state = 'bad'; line = `пауза ${days(gap)} — пора вернуться`; }
  else if (trainedToday) { state = 'ok'; line = 'сегодня — есть'; }
  else if (need >= left) { state = 'bad'; line = left <= 0 ? 'неделя заканчивается' : `осталось ${days(left)}${need === left ? ' — впритык' : ''}`; }
  else line = `последняя ${ago(last.date)}`;

  return `<section class="hero ${state}">
    <div class="giant" data-count="${week}">${week}</div>
    <p class="hero-l"><button class="goal" data-act="goal" aria-label="Изменить цель">из ${goal}</button> на этой неделе</p>
    <p class="state">${line}</p></section>`;
}
function renderHome() {
  const list = sorted();
  const now = new Date();
  let html = tabs('home') + homeHero(list);

  let month = '', i = 0;
  for (const w of list) {
    const d = pd(w.date);
    const mk = w.date.slice(0, 7);
    if (mk !== month) {
      month = mk;
      const yr = d.getFullYear() !== now.getFullYear() ? ' ' + d.getFullYear() : '';
      html += `<h3 class="month st" style="--i:${Math.min(i, 14)}">${MON[d.getMonth()]}${yr}</h3>`;
    }
    const names = w.ex.slice(0, 3).map(e => esc(e.name)).join(', ');
    const more = w.ex.length > 3 ? ` <span class="more-n">+${w.ex.length - 3}</span>` : '';
    html += `<a class="row st ${flashId === w.id ? 'flash' : ''}" style="--i:${Math.min(++i, 14)}" href="#/w/${w.id}">
      <div class="row-d"><b>${d.getDate()}</b><span>${WD_S[d.getDay()]}</span></div>
      <div class="row-t">${names}${more}</div></a>`;
  }
  if (!list.length) html += `<p class="empty">Здесь появится история</p>`;
  app.innerHTML = html;
  flashId = null;

  const todays = list.find(w => w.date === today());
  setDock(`<button class="pill" data-act="start">${todays ? 'Продолжить тренировку' : 'Начать тренировку'}</button>`);
  countUp($('.giant', app));
}

/* ---------- тренировка ---------- */
function headLine(w) {
  const n = w.ex.length;
  return WD[pd(w.date).getDay()] + (n ? ` · ${n} ${plural(n, 'упражнение', 'упражнения', 'упражнений')}` : '');
}
function renderWorkout(id) {
  const w = byId(id);
  let html = `<header class="top">
    <button class="icon-btn back" data-act="back" aria-label="Назад">${ICON.back}</button>
    <button class="icon-btn" data-act="wmenu" aria-label="Ещё">${ICON.dots}</button></header>
    <section class="w-head">
      <label class="date-big">${fullDate(w.date)}<input type="date" value="${w.date}" data-act="date" max="${today()}"></label>
      <p class="muted">${headLine(w)}</p>
    </section><div id="exs">`;
  w.ex.forEach((e, i) => { html += exHtml(w, e, i); });
  html += `</div>`;

  if (!w.ex.length) {
    const prev = sorted().find(x => x.id !== w.id && x.date <= w.date);
    if (prev) html += `<button class="repeat st" style="--i:1" data-act="repeat" data-id="${prev.id}">
      <div><b>Как ${fullDate(prev.date).toLowerCase()}</b>
      <span class="muted">${prev.ex.map(e => esc(e.name)).join(', ')}</span></div><span class="arrow">→</span></button>`;
  }
  html += `<section class="add-ex st" style="--i:2">
    <label class="field"><input id="exq" placeholder="Добавить упражнение" autocomplete="off" autocapitalize="sentences" enterkeyhint="done"></label>
    <div class="chips" id="sugg"></div></section>`;
  app.innerHTML = html;
  renderSugg('');
  setDock(isLive(w) ? `<button class="pill" data-act="finish">Готово</button>` : '');
}

/* плитки: сделанные подходы → бледные «призраки» прошлого раза → «+» */
function exHtml(w, e, i, o = {}) {
  const ref = refSets(w, e);
  const live = isLive(w);
  let tiles = e.sets.map((s, k) => {
    const cls = ['set', beats(s, ref[k]) ? 'win' : '', o.pop === k ? 'pop' : '', o.rec === k ? 'rec' : ''].filter(Boolean).join(' ');
    return `<button class="${cls}" data-act="set" data-e="${i}" data-s="${k}">${s.r}</button>`;
  }).join('');
  const ghosts = live ? ref.slice(e.sets.length) : [];
  tiles += ghosts.map(g => `<button class="set ghost" data-act="ghost" data-e="${i}" aria-label="Повторить ${g.r}">${g.r}</button>`).join('');
  if (!ghosts.length) tiles += `<button class="set add" data-act="addset" data-e="${i}" aria-label="Добавить подход">+</button>`;
  const load = loadsLabel(e.sets.length ? e.sets : live ? ref : []);
  return `<article class="ex st" style="--i:${Math.min(i, 8)}" data-e="${i}">
    <button class="ex-name" data-act="exmenu" data-e="${i}">${esc(e.name)}${load ? `<span> · ${esc(load)}</span>` : ''}</button>
    <div class="sets">${tiles}</div></article>`;
}
function refreshEx(i, o) {
  const w = byId(route.id);
  const el = $(`.ex[data-e="${i}"]`, app);
  if (!el) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = exHtml(w, w.ex[i], i, o);
  const n = tmp.firstElementChild; n.classList.remove('st');
  el.replaceWith(n);
}
function rerenderExs() {
  const w = byId(route.id);
  $('#exs', app).innerHTML = w.ex.map((e, j) => exHtml(w, e, j)).join('');
  app.querySelectorAll('#exs .st').forEach(x => x.classList.remove('st'));
  refreshHead();
}
function refreshHead() {
  const p = $('.w-head p', app);
  if (p) p.textContent = headLine(byId(route.id));
}

function renderSugg(q) {
  const box = $('#sugg', app);
  if (!box) return;
  const w = byId(route.id);
  const have = new Set(w.ex.map(e => e.name.toLowerCase()));
  const ql = q.trim().toLowerCase();
  let list = allNames().filter(o => !have.has(o.name.toLowerCase()));
  if (ql) list = list.filter(o => o.name.toLowerCase().includes(ql));
  list = list.slice(0, ql ? 6 : 8);
  let html = list.map((o, i) => `<button class="chip" style="--i:${i}" data-act="addex" data-name="${esc(o.name)}">${esc(o.name)}</button>`).join('');
  if (ql && !allNames().some(o => o.name.toLowerCase() === ql))
    html += `<button class="chip new" style="--i:${list.length}" data-act="addex" data-name="${esc(q.trim())}">+ ${esc(q.trim())}</button>`;
  box.innerHTML = html;
}

function addExercise(name) {
  name = name.trim();
  if (!name) return;
  name = name[0].toUpperCase() + name.slice(1);
  const w = byId(route.id);
  const known = allNames().find(o => o.name.toLowerCase() === name.toLowerCase());
  if (known) name = known.name;
  if (w.ex.some(e => e.name.toLowerCase() === name.toLowerCase())) return toast('Уже есть');
  $('.repeat', app)?.remove();
  w.ex.push({ name, sets: [], keep: true });
  w.t = Date.now();
  save();
  const i = w.ex.length - 1;
  const tmp = document.createElement('div');
  tmp.innerHTML = exHtml(w, w.ex[i], i);
  $('#exs', app).appendChild(tmp.firstElementChild);
  refreshHead();
  const q = $('#exq', app); q.value = ''; q.blur();
  renderSugg('');
  // есть прошлый раз — подходы уже ждут «призраками»; нет — сразу вводим первый
  if (!(isLive(w) && refSets(w, w.ex[i]).length)) addSet(i);
}

function addGhost(i) {
  const w = byId(route.id), e = w.ex[i];
  const k = e.sets.length, ref = refSets(w, e)[k];
  if (!ref) return addSet(i);
  const s = { r: ref.r, w: e.sets[k - 1] ? e.sets[k - 1].w : ref.w };
  e.sets.push(s);
  w.t = Date.now();
  save();
  refreshEx(i, beats(s, ref) ? { rec: k } : { pop: k });
}
function addSet(i) {
  const w = byId(route.id), e = w.ex[i];
  const k = e.sets.length, prev = e.sets[k - 1];
  const ref = refSets(w, e), r0 = ref[k] || ref[ref.length - 1];
  e.sets.push({ r: prev ? prev.r : r0 ? r0.r : 10, w: prev ? prev.w : r0 ? r0.w : '' });
  w.t = Date.now();
  save();
  refreshEx(i, { pop: k });
  openPad(i, k, true);
}

/* ---------- шторка: подход ---------- */
const scrim = $('#scrim'), sheet = $('#sheet');
let sheetCtx = null;

function openSheet(html, ctx) {
  sheet.innerHTML = `<div class="grab"></div>` + html;
  sheetCtx = ctx;
  scrim.hidden = false; sheet.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => { scrim.classList.add('on'); sheet.classList.add('on'); }));
}
function closeSheet(instant) {
  if (!sheetCtx) return;
  const ctx = sheetCtx; sheetCtx = null;
  if (ctx.onClose) ctx.onClose();
  app.querySelectorAll('.set.sel').forEach(x => x.classList.remove('sel'));
  scrim.classList.remove('on'); sheet.classList.remove('on');
  const hide = () => { if (!sheetCtx) { scrim.hidden = true; sheet.hidden = true; } };
  if (instant) hide(); else setTimeout(hide, 380);
}

function openPad(i, k, fresh) {
  const w = byId(route.id), e = w.ex[i], s = e.sets[k];
  app.querySelectorAll('.set.sel').forEach(x => x.classList.remove('sel'));
  $(`.set[data-e="${i}"][data-s="${k}"]`, app)?.classList.add('sel');
  const vals = [s.r - 2, s.r - 1, s.r, s.r + 1, s.r + 2].filter(v => v > 0);
  openSheet(`<h3>${esc(e.name)} <span class="muted">· подход ${k + 1}</span></h3>
    <input class="pad-num" id="padn" inputmode="numeric" pattern="[0-9]*" value="${s.r}" aria-label="Повторения">
    <p class="muted center">${plural(s.r, 'повторение', 'повторения', 'повторений')}</p>
    <div class="chips">${vals.map((q, n) => `<button class="chip ${q === s.r ? 'on' : ''}" style="--i:${n}" data-padv="${q}">${q}</button>`).join('')}</div>
    <label class="field"><input id="padw" value="${esc(fmtLoad(s.w))}" placeholder="Вес, например 40 кг" autocomplete="off" enterkeyhint="done"></label>
    <div class="sheet-actions"><button class="link-danger" data-act="delset">${fresh ? 'Отмена' : 'Удалить'}</button>
    <button class="pill" data-act="padok">Готово</button></div>`,
  { type: 'pad', i, k, onClose: () => commitPad(i, k) });
}
function setPadValue(v) {
  if (!sheetCtx || sheetCtx.type !== 'pad') return;
  v = Math.max(0, Math.min(999, v | 0));
  const inp = $('#padn');
  inp.value = v;
  inp.classList.remove('tick'); void inp.offsetWidth; inp.classList.add('tick');
  syncPad(v);
}
function syncPad(v) {
  $('.center', sheet).textContent = plural(v, 'повторение', 'повторения', 'повторений');
  sheet.querySelectorAll('[data-padv]').forEach(c => c.classList.toggle('on', +c.dataset.padv === v));
  const { i, k } = sheetCtx;
  const t = $(`.set[data-e="${i}"][data-s="${k}"]`, app);
  if (t) { t.textContent = v; t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); }
}
function commitPad(i, k) {
  const w = byId(route.id);
  if (!w || !w.ex[i] || !w.ex[i].sets[k]) return;
  const e = w.ex[i], s = e.sets[k];
  const ref = refSets(w, e)[k];
  const before = beats(s, ref);
  const r = parseInt($('#padn')?.value, 10);
  if (!r) { e.sets.splice(k, 1); }
  else {
    s.r = r;
    const nw = normLoad($('#padw')?.value);
    if (nw !== s.w) {
      const old = s.w;
      // новый вес переносится на следующие подходы с тем же старым весом
      e.sets.forEach((x, j) => { if (j > k && x.w === old) x.w = nw; });
      s.w = nw;
    }
  }
  w.t = Date.now();
  save();
  const won = r && !before && beats(s, ref);
  refreshEx(i, won ? { rec: k } : {});
  if (won && navigator.vibrate) navigator.vibrate(18);
}

/* ---------- шторки: меню ---------- */
function openExMenu(i) {
  const w = byId(route.id), e = w.ex[i];
  openSheet(`<h3>Упражнение</h3>
    <label class="field"><input id="exname" value="${esc(e.name)}" placeholder="Название" autocomplete="off" enterkeyhint="done"></label>
    <div class="sheet-actions"><button class="link-danger" data-act="delex">Удалить</button>
    <button class="pill" data-act="sheetok">Готово</button></div>`,
  { type: 'ex', onClose: () => {
    const v = $('#exname')?.value.trim();
    if (v && v !== e.name) { e.name = v; save(); refreshEx(i); }
  } });
}
function openWMenu() {
  openSheet(`<h3>Тренировка</h3>
    <div class="sheet-actions"><button class="link-danger" data-act="delw">Удалить тренировку</button>
    <button class="pill" data-act="sheetok">Оставить</button></div>`, { type: 'w' });
}

/* ---------- статистика ---------- */
let period = localStorage.getItem('set.period') || '3m';
let openEx = null, showAllEx = false;
const PERIODS = [['1m', 'месяц'], ['3m', '3 мес'], ['1y', 'год'], ['all', 'всё']];

function periodRange(p) {
  const end = new Date(); end.setHours(0, 0, 0, 0);
  const start = new Date(end);
  if (p === '1m') start.setDate(start.getDate() - 29);
  else if (p === '3m') start.setDate(start.getDate() - 90);
  else if (p === '1y') { start.setFullYear(start.getFullYear() - 1); start.setDate(start.getDate() + 1); }
  else { const first = sorted().at(-1); if (first) return { s: pd(first.date), e: end }; }
  return { s: start, e: end };
}
const PERIOD_FOR = { '1m': 'за месяц', '3m': 'за 3 месяца', '1y': 'за год', all: 'за всё время' };
const PERIOD_PREV = { '1m': 'прошлому месяцу', '3m': 'прошлым 3 месяцам', '1y': 'прошлому году' };

/* ряд «лучший результат за тренировку»: вес, если упражнение с весом, иначе повторения */
function exSeries(name) {
  const k = name.toLowerCase();
  const hist = [...db.workouts].sort((a, b) => a.date.localeCompare(b.date))
    .map(w => ({ date: w.date, e: w.ex.find(x => x.name.toLowerCase() === k) }))
    .filter(x => x.e && x.e.sets.length);
  // единица ряда: кг или блоки тренажёра, если они в большинстве записей; иначе повторения
  const share = u => hist.filter(h => h.e.sets.some(s => loadVal(s.w).u === u)).length;
  const u = share('kg') >= Math.max(2, hist.length / 2) ? 'kg' : share('bl') >= Math.max(2, hist.length / 2) ? 'bl' : '';
  const pts = hist.map(h => ({
    date: h.date,
    v: u ? Math.max(0, ...h.e.sets.map(s => { const l = loadVal(s.w); return l.u === u ? l.v : 0; })) : Math.max(...h.e.sets.map(s => s.r)),
  })).filter(p => p.v > 0);
  // разовые «100 за день» не должны ломать масштаб
  const med = [...pts].sort((m, n) => m.v - n.v)[pts.length >> 1]?.v || 0;
  if (pts.length > 4) for (let j = pts.length - 1; j >= 0; j--) if (pts[j].v > med * 3) pts.splice(j, 1);
  return { pts, unit: u === 'kg' ? 'кг' : u === 'bl' ? 'бл.' : 'повт.' };
}

function renderStats() {
  const { s, e } = periodRange(period);
  const S = iso(s), E = iso(e);
  const ws = db.workouts.filter(w => w.date >= S && w.date <= E);
  const n = ws.length;
  const span = daysBetween(S, E) + 1;

  let delta = '';
  if (period !== 'all') {
    const ps = new Date(s); ps.setDate(ps.getDate() - span);
    const pe = new Date(s); pe.setDate(pe.getDate() - 1);
    const pn = db.workouts.filter(w => w.date >= iso(ps) && w.date <= iso(pe)).length;
    const d = n - pn;
    delta = d === 0 ? `<p class="state">столько же, как раньше</p>`
      : `<p class="state ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${Math.abs(d)} к ${PERIOD_PREV[period]}</p>`;
  }

  // столбики: недели для коротких периодов, месяцы для длинных
  const buckets = [];
  const monthly = span > 120;
  if (monthly) {
    const c = new Date(s.getFullYear(), s.getMonth(), 1);
    while (c <= e) {
      const k = iso(c).slice(0, 7);
      buckets.push({ n: ws.filter(w => w.date.startsWith(k)).length, label: MON_S[c.getMonth()], now: k === E.slice(0, 7) });
      c.setMonth(c.getMonth() + 1);
    }
  } else {
    const c = new Date(s); c.setDate(c.getDate() - ((c.getDay() + 6) % 7));
    while (c <= e) {
      const a = iso(c); const z = new Date(c); z.setDate(z.getDate() + 6); const b = iso(z);
      buckets.push({ n: ws.filter(w => w.date >= a && w.date <= b).length, label: `${c.getDate()} ${MON_S[c.getMonth()]}`, now: E >= a && E <= b });
      c.setDate(c.getDate() + 7);
    }
  }
  const max = Math.max(1, ...buckets.map(b => b.n));
  const bars = buckets.map((b, i) => {
    const h = b.n ? Math.max(6, (b.n / max) * 100) : 0;
    return `<div class="bar${b.n ? '' : ' zero'}${b.now ? ' now' : ''}" style="--i:${i};--h:${h}%" title="${b.label}: ${b.n}"><span>${b.n}</span><i style="height:${h}%"></i></div>`;
  }).join('');
  const axisL = monthly ? `${MON_S[s.getMonth()]} ${s.getFullYear()}` : (buckets[0]?.label || '');
  const axisR = monthly ? MON_S[e.getMonth()] : 'эта неделя';

  // упражнения за период: последний результат и сдвиг к началу периода
  const exm = new Map();
  ws.forEach(w => w.ex.forEach(x => {
    if (!x.sets.length) return;
    const k = x.name.toLowerCase();
    const o = exm.get(k) || { name: x.name, n: 0 };
    o.n++; exm.set(k, o);
  }));
  const exl = [...exm.values()].sort((a, b) => b.n - a.n).map(o => {
    const { pts, unit } = exSeries(o.name);
    const last = pts[pts.length - 1];
    let base = null;
    for (const p of pts) { if (p.date < S) base = p; }
    if (!base) base = pts.find(p => p.date >= S);
    return { ...o, last, unit, d: last && base && base !== last ? last.v - base.v : null };
  });
  const shown = showAllEx ? exl : exl.slice(0, 5);

  app.innerHTML = tabs('stats') + `<div class="seg">${PERIODS.map(([k, l]) => `<button class="${k === period ? 'on' : ''}" data-act="period" data-p="${k}">${l}</button>`).join('')}</div>
    <section class="hero">
      <div class="giant" data-count="${n}">${n}</div>
      <p class="hero-l">${plural(n, 'тренировка', 'тренировки', 'тренировок')} ${PERIOD_FOR[period]}</p>
      ${delta}
      <div class="bars">${bars}</div>
      <div class="axis muted"><span>${axisL}</span><span>${axisR}</span></div>
    </section>
    <h2 class="h2">Прогресс</h2>
    <div id="exlist">${shown.map((o, i) => exStatHtml(o, i)).join('') || '<p class="muted">Нет тренировок за этот период</p>'}</div>
    ${exl.length > 5 ? `<button class="more" data-act="moreex">${showAllEx ? 'свернуть' : `ещё ${exl.length - 5}`}</button>` : ''}
    <div class="foot"><button data-act="export">Сохранить копию</button><button data-act="import">Загрузить копию</button></div>`;
  setDock('');
  countUp($('.giant', app));
  if (openEx) { const el = $(`.exr[data-k="${CSS.escape(openEx)}"]`, app); if (el) drawSpark(el); }
}

function exStatHtml(o, i) {
  const k = o.name.toLowerCase();
  const val = o.last ? `${num(o.last.v)} ${o.unit}` : '';
  const d = o.d ? `<span class="${o.d > 0 ? 'up' : 'down'}">${o.d > 0 ? '+' : '−'}${num(Math.abs(o.d))}</span>` : '';
  return `<div class="exr st ${openEx === k ? 'open' : ''}" style="--i:${i}" data-k="${esc(k)}">
    <button class="exr-h" data-act="exstat" data-k="${esc(k)}"><span>${esc(o.name)}</span>
    <span class="exr-v">${val}${d}</span></button>
    <div class="exr-b"><div class="spark-box"></div></div></div>`;
}
function drawSpark(el) {
  const box = $('.spark-box', el);
  const { pts, unit } = exSeries(el.dataset.k);
  if (!pts.length) { box.innerHTML = ''; return; }
  const W = Math.max(200, Math.round(box.parentElement.clientWidth - 32)), H = 110, P = 6;
  const vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs);
  const x = j => pts.length === 1 ? W / 2 : P + (j / (pts.length - 1)) * (W - 2 * P);
  const y = v => hi === lo ? H / 2 : H - P - ((v - lo) / (hi - lo)) * (H - 2 * P);
  const d = pts.map((p, j) => `${j ? 'L' : 'M'}${x(j).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1], best = Math.max(...vs);
  const first = pd(pts[0].date);
  const dots = pts.map((p, j) => `<circle class="${j === pts.length - 1 ? 'last' : ''}" cx="${x(j).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${j === pts.length - 1 ? 5 : 3}" style="animation-delay:${150 + (j / pts.length) * 750}ms"/>`).join('');
  const atBest = last.v === best && pts.length > 1;
  box.innerHTML = `<svg class="spark" viewBox="0 0 ${W} ${H}" width="100%" height="${H}">
      <path class="line" d="${d}" pathLength="1"/>${dots}</svg>
    <p class="spark-meta"><span>с ${MON_S[first.getMonth()]} ${first.getFullYear()}</span>
      <span class="${atBest ? 'up' : ''}">${atBest ? 'сейчас рекорд' : `рекорд ${num(best)} ${unit}`}</span></p>`;
}

/* ---------- экран рекорда ---------- */
const cel = $('#cel');
function celebrate(w, wins, x, y) {
  const r = bestRecord(w);
  if (!r) return;
  const more = wins > 1 ? `${wins} ${plural(wins, 'рекорд', 'рекорда', 'рекордов')} за тренировку` : 'лучше, чем в прошлый раз';
  cel.innerHTML = `<p class="cel-k">рекорд</p>
    <div class="cel-in">
      <div class="cel-big">+<span data-count="${r.d}">${num(r.d)}</span></div>
      <p class="cel-u">${esc(r.unit)}</p>
      <p class="cel-l">${esc(r.name)}</p>
      <p class="cel-s">${more}</p>
    </div>
    <button class="cel-go" data-act="celclose" aria-label="Дальше">→</button>`;
  cel.style.setProperty('--x', x + 'px'); cel.style.setProperty('--y', y + 'px');
  cel.hidden = false;
  cel.classList.remove('off');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#1f9e41');
  requestAnimationFrame(() => requestAnimationFrame(() => cel.classList.add('on')));
  const n = $('[data-count]', cel);
  if (Number.isInteger(r.d)) setTimeout(() => countUp(n, 1), 250);
}
function closeCelebrate() {
  if (cel.hidden) return;
  cel.classList.add('off');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#ffffff');
  setTimeout(() => { cel.hidden = true; cel.classList.remove('on', 'off'); }, 320);
  const row = $('.row.flash', app);
  if (row) { row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash'); }
}
cel.addEventListener('click', closeCelebrate);

/* ================= эффекты ================= */
function countUp(el, from = 0) {
  if (!el) return;
  const to = +el.dataset.count;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || to < 2) return;
  const t0 = performance.now(), dur = 650;
  const step = t => {
    const p = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  el.textContent = from;
  requestAnimationFrame(step);
}

let toastTimer;
function toast(text, action, fn) {
  const t = $('#toast');
  t.innerHTML = esc(text) + (action ? `<button>${esc(action)}</button>` : '');
  if (action) $('button', t).onclick = () => { fn(); t.classList.remove('on'); };
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), action ? 4500 : 1800);
}

/* ================= действия ================= */
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act],[data-padv]');
  if (!b) return;
  const act = b.dataset.act;
  const i = +b.dataset.e;

  if (b.dataset.padv) return setPadValue(+b.dataset.padv);

  switch (act) {
    case 'start': {
      let w = db.workouts.find(x => x.date === today());
      if (!w) { w = { id: uid(), date: today(), ex: [], t: Date.now() }; db.workouts.push(w); save(); }
      go('#/w/' + w.id, 'v-r');
      break;
    }
    case 'back':
    case 'finish': {
      const w = byId(route.id);
      const hasSets = w && w.ex.some(e => e.sets.length);
      if (act === 'finish' && hasSets) {
        const wins = countWins(w);
        b.classList.add('done');
        b.innerHTML = ICON.check + (wins ? `Сохранено · ${wins} ${plural(wins, 'рекорд', 'рекорда', 'рекордов')}` : 'Сохранено');
        flashId = w.id;
        if (wins) {
          const r = b.getBoundingClientRect();
          setTimeout(() => { celebrate(w, wins, r.left + r.width / 2, r.top + r.height / 2); go('#/', 'v-f'); }, 450);
        } else setTimeout(() => go('#/', 'v-l'), 560);
      } else go('#/', 'v-l');
      break;
    }
    case 'goal': {
      goal = goal >= 6 ? 1 : goal + 1;
      localStorage.setItem('set.goal', goal);
      const h = $('.hero', app);
      if (h) { h.outerHTML = homeHero(sorted()); $('.goal', app)?.classList.add('bump'); }
      break;
    }
    case 'celclose': closeCelebrate(); break;
    case 'date': try { b.showPicker(); } catch (e) {} break;
    case 'set': openPad(i, +b.dataset.s); break;
    case 'ghost': addGhost(i); break;
    case 'addset': addSet(i); break;
    case 'addex': addExercise(b.dataset.name); break;
    case 'repeat': {
      const src = byId(b.dataset.id), w = byId(route.id);
      b.remove();
      src.ex.forEach(e => {
        w.ex.push({ name: e.name, sets: [], keep: true });
        const k = w.ex.length - 1;
        const tmp = document.createElement('div'); tmp.innerHTML = exHtml(w, w.ex[k], k);
        const el = tmp.firstElementChild; el.style.setProperty('--i', k);
        $('#exs', app).appendChild(el);
      });
      save(); refreshHead(); renderSugg('');
      break;
    }
    case 'padok': case 'sheetok': closeSheet(); break;
    case 'delset': {
      const { i: ei, k } = sheetCtx;
      const t = $(`.set[data-e="${ei}"][data-s="${k}"]`, app);
      const cancel = b.textContent.includes('Отмена');
      sheetCtx.onClose = () => {
        const w = byId(route.id), s = w.ex[ei].sets.splice(k, 1)[0];
        save();
        if (t) { t.classList.add('out'); setTimeout(() => refreshEx(ei), 200); } else refreshEx(ei);
        if (s && !cancel) toast('Подход удалён', 'Вернуть', () => { w.ex[ei].sets.splice(k, 0, s); save(); refreshEx(ei); });
      };
      closeSheet();
      break;
    }
    case 'exmenu': openExMenu(i); break;
    case 'delex': {
      const w = byId(route.id);
      sheetCtx.onClose = null;
      closeSheet();
      const removed = w.ex.splice(i, 1)[0];
      save();
      const el = $(`.ex[data-e="${i}"]`, app);
      const rerender = () => { rerenderExs(); renderSugg(''); };
      if (el) { el.style.transition = 'opacity .2s, transform .2s'; el.style.opacity = 0; el.style.transform = 'translateX(-20px)'; setTimeout(rerender, 200); } else rerender();
      toast('Упражнение удалено', 'Вернуть', () => { w.ex.splice(i, 0, removed); save(); rerender(); });
      break;
    }
    case 'wmenu': openWMenu(); break;
    case 'delw': {
      const w = byId(route.id);
      closeSheet(true);
      db.workouts.splice(db.workouts.indexOf(w), 1); save();
      go('#/', 'v-l');
      toast('Тренировка удалена', 'Вернуть', () => { db.workouts.push(w); save(); flashId = w.id; render(); });
      break;
    }
    case 'period': {
      period = b.dataset.p; localStorage.setItem('set.period', period);
      showAllEx = false;
      renderStats();
      break;
    }
    case 'exstat': {
      const k = b.dataset.k;
      const el = b.closest('.exr');
      const wasOpen = el.classList.contains('open');
      app.querySelectorAll('.exr.open').forEach(x => x.classList.remove('open'));
      openEx = wasOpen ? null : k;
      if (!wasOpen) { el.classList.add('open'); drawSpark(el); }
      break;
    }
    case 'moreex': showAllEx = !showAllEx; renderStats(); break;
    case 'export': exportData(); break;
    case 'import': importData(); break;
  }
});

scrim.addEventListener('click', () => closeSheet());

/* свайп шторки вниз */
let dragY = null, dragD = 0;
sheet.addEventListener('touchstart', e => {
  if (e.target.closest('input')) return;
  dragY = e.touches[0].clientY; dragD = 0; sheet.classList.add('drag');
}, { passive: true });
sheet.addEventListener('touchmove', e => {
  if (dragY === null) return;
  dragD = Math.max(0, e.touches[0].clientY - dragY);
  sheet.style.transform = `translateY(${dragD}px)`;
}, { passive: true });
sheet.addEventListener('touchend', () => {
  if (dragY === null) return;
  sheet.classList.remove('drag'); sheet.style.transform = '';
  if (dragD > 90) closeSheet();
  dragY = null;
});

document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'exq') renderSugg(t.value);
  if (t.id === 'padn' && sheetCtx) syncPad(parseInt(t.value, 10) || 0);
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { closeCelebrate(); return closeSheet(); }
  if (ev.key !== 'Enter') return;
  const t = ev.target;
  if (t.id === 'exq') { ev.preventDefault(); const first = $('#sugg .chip', app); const v = t.value.trim(); if (v) addExercise(first && first.dataset.name.toLowerCase().includes(v.toLowerCase()) ? first.dataset.name : v); }
  else if (t.id === 'padn' || t.id === 'padw' || t.id === 'exname') { ev.preventDefault(); closeSheet(); }
});
document.addEventListener('focusin', ev => { if (ev.target.id === 'padn') ev.target.select(); });
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.dataset.act === 'date' && t.value) {
    const w = byId(route.id);
    w.date = t.value > today() ? today() : t.value;
    save();
    $('.date-big', app).firstChild.nodeValue = fullDate(w.date);
    rerenderExs();
    setDock(isLive(w) ? `<button class="pill" data-act="finish">Готово</button>` : '');
  }
});

/* ================= резервная копия ================= */
async function exportData() {
  const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
  const name = `trenirovki-${today()}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importData() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    try {
      const data = JSON.parse(await inp.files[0].text());
      if (!Array.isArray(data.workouts)) throw 0;
      if (!confirm(`Заменить текущие данные? В копии ${data.workouts.length} тренировок.`)) return;
      data.workouts.forEach(w => w.ex.forEach(e => e.sets.forEach(s => { s.w = normLoad(s.w); })));
      db = data; save(); render(); toast('Данные загружены');
    } catch (e) { toast('Не тот файл'); }
  };
  inp.click();
}

/* ================= старт ================= */
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
