/* Kanji Gate — quiz page. No build step; plain JS. */
(() => {
'use strict';

const CFG = window.KG_CONFIG = Object.assign({
  need: 3,            // correct answers per unlock
  unlockMin: 5,       // minutes earned by a normal unlock
  skipMin: 15,        // minutes given by the emergency skip
  skipWaitSec: 30,    // countdown before the skip takes effect
  hintAfter: 3,       // misses on one stroke before the hint shows
  maxFailing: 2,      // once this many words are failing, stop adding new ones until one is passed
  leniency: 1.25,     // stroke matching tolerance (1 = library default)
  unlockShortcut: 'Kanji Unlock',
  apps: { discord: { label: 'Discord', scheme: 'discord://' },
          gmail:   { label: 'Gmail',   scheme: 'googlegmail://' } },
}, window.KG_CONFIG || {});

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const KANJI = /[㐀-䶿一-鿿]/;
const onIOS = isIOS || params.get('platform') === 'ios';

/* ---------- storage ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('kg.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kg.' + k, JSON.stringify(v)); } catch {} },
};
let settings = store.get('settings', { active: {}, knownOnly: {}, mode: 'auto' });
let stats = store.get('stats', { days: {} });
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const dayStats = () => (stats.days[today()] = stats.days[today()] || { written: 0, skips: 0, unlocks: 0 });
function streak() {
  let n = 0; const d = new Date();
  if (!(stats.days[today()] || {}).unlocks) d.setDate(d.getDate() - 1);   // today not done yet: count up to yesterday
  for (;;) {
    const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    if (!(stats.days[k] || {}).unlocks) break;
    n++; d.setDate(d.getDate() - 1);
  }
  return n;
}

/* ---------- cards ---------- */
let snapshot = { collections: [], cards: [] };
const colKey = c => c.name;
function colActive(c) { return settings.active[colKey(c)] !== false; }
function colKnownOnly(c) { const v = settings.knownOnly[colKey(c)]; return v == null ? !!c.knownOnly : v; }
function colPool(c, i) {
  const ko = colKnownOnly(c);
  return snapshot.cards.filter(k => k.c.includes(i) && KANJI.test(k.w) && k.r && (!ko || k.k));
}
function pools() {
  return snapshot.collections.map((c, i) => ({ c, i, cards: colActive(c) ? colPool(c, i) : [] }))
    .filter(p => p.cards.length);
}

/* ---------- stroke data ---------- */
const strokeCache = new Map();
function loadStrokes(ch) {
  if (!strokeCache.has(ch)) {
    strokeCache.set(ch, fetch(`strokes/${ch.codePointAt(0).toString(16)}.json`)
      .then(r => { if (!r.ok) throw new Error('no strokes for ' + ch); return r.json(); })
      .catch(e => { strokeCache.delete(ch); throw e; }));
  }
  return strokeCache.get(ch);
}
function prefetchStrokes() {       // warm the offline cache for everything that could be asked
  const chars = new Set();
  pools().forEach(p => p.cards.forEach(k => [...k.w].forEach(ch => KANJI.test(ch) && chars.add(ch))));
  const list = [...chars]; let i = 0;
  const step = () => { if (i < list.length) loadStrokes(list[i++]).catch(() => {}).then(() => setTimeout(step, 30)); };
  for (let n = 0; n < 4; n++) step();
}

/* ---------- romaji ---------- */
const ROMA = (() => {
  const t = { a:'あ',i:'い',u:'う',e:'え',o:'お', n:'ん', '-':'ー' };
  const rows = { k:'かきくけこ', s:'さしすせそ', t:'たちつてと', n:'なにぬねの', h:'はひふへほ', m:'まみむめも',
    r:'らりるれろ', g:'がぎぐげご', z:'ざじずぜぞ', d:'だぢづでど', b:'ばびぶべぼ', p:'ぱぴぷぺぽ' };
  for (const c in rows) [...'aiueo'].forEach((v, i) => t[c + v] = rows[c][i]);
  Object.assign(t, { ya:'や',yu:'ゆ',yo:'よ', wa:'わ',wo:'を', shi:'し',chi:'ち',tsu:'つ',fu:'ふ',ji:'じ',
    si:'し',ti:'ち',tu:'つ',hu:'ふ',zi:'じ',di:'ぢ',du:'づ', nn:'ん', "n'":'ん',
    fa:'ふぁ',fi:'ふぃ',fe:'ふぇ',fo:'ふぉ', la:'ぁ',li:'ぃ',lu:'ぅ',le:'ぇ',lo:'ぉ', xa:'ぁ',xi:'ぃ',xu:'ぅ',xe:'ぇ',xo:'ぉ',
    xtu:'っ',ltu:'っ',xya:'ゃ',xyu:'ゅ',xyo:'ょ' });
  const y = { k:'き',s:'し',t:'ち',n:'に',h:'ひ',m:'み',r:'り',g:'ぎ',z:'じ',d:'ぢ',b:'び',p:'ぴ',j:'じ' };
  for (const c in y) { t[c+'ya'] = y[c]+'ゃ'; t[c+'yu'] = y[c]+'ゅ'; t[c+'yo'] = y[c]+'ょ'; }
  Object.assign(t, { sha:'しゃ',shu:'しゅ',sho:'しょ',she:'しぇ', cha:'ちゃ',chu:'ちゅ',cho:'ちょ',che:'ちぇ',
    ja:'じゃ',ju:'じゅ',jo:'じょ',je:'じぇ', jya:'じゃ',jyu:'じゅ',jyo:'じょ' });
  return t;
})();
function toKana(s) {
  s = s.toLowerCase().trim(); let out = '';
  while (s.length) {
    if (!/[a-z'\-]/.test(s[0])) { out += s[0]; s = s.slice(1); continue; }
    if (s.length > 1 && s[0] === s[1] && /[bcdfghjkmpqrstvwyz]/.test(s[0])) { out += 'っ'; s = s.slice(1); continue; }
    if (s[0] === 'n' && s[1] === 'n') { out += 'ん'; s = s.slice(/[aiueoy]/.test(s[2] || '') ? 1 : 2); continue; }
    if (s[0] === 'n' && s.length > 1 && !/[aiueoy']/.test(s[1])) { out += 'ん'; s = s.slice(1); continue; }
    let hit = false;
    for (const len of [3, 2, 1]) {
      const k = s.slice(0, len);
      if (ROMA[k] && !(k === 'n' && s.length > 1 && /[aiueoy]/.test(s[1]))) { out += ROMA[k]; s = s.slice(len); hit = true; break; }
    }
    if (!hit) { out += s[0]; s = s.slice(1); }
  }
  return out;
}
const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const normReading = s => hira(toKana(s)).replace(/[\s・.。、]/g, '');
window.KG_toKana = toKana;

/* ---------- unlock state ---------- */
const unlockedUntil = () => store.get('until', 0);
function fmtForShortcuts(d) {      // e.g. "Dec 1, 2026 at 11:50 AM" — the form Shortcuts' date detector reads
  const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  let h = d.getHours(); const ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12;
  return `${M[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} at ${h}:${String(d.getMinutes()).padStart(2,'0')} ${ap}`;
}
function unlockLink(appKey, until) {
  const app = CFG.apps[appKey];
  return 'shortcuts://x-callback-url/run-shortcut?name=' + encodeURIComponent(CFG.unlockShortcut) +
    '&input=text&text=' + encodeURIComponent(fmtForShortcuts(new Date(until))) +
    '&x-success=' + encodeURIComponent(app.scheme);
}
function grant(minutes, viaSkip) {
  // round the expiry up to the next whole minute: the shortcut only stores minutes
  const until = Math.ceil((Date.now() + minutes * 60000) / 60000) * 60000;
  store.set('until', until);
  const s = dayStats();
  if (viaSkip) s.skips++; else s.unlocks++;
  store.set('stats', stats);
  showDone(until, viaSkip);
  if (!onIOS) {
    // On the Mac the browser extension keeps the pass, not this page, so hand it over and forget it.
    try { window.postMessage({ kanjiGate: 'unlock', until }, location.origin); } catch {}
    store.set('until', 0);
  }
}

// One unlock is one open. The pass is spent the moment the unlock screen is left:
// by an Open button, by switching tabs, or by leaving the browser.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !$('view-done').hidden) store.set('until', 0);
});

/* ---------- views ---------- */
const views = ['quiz', 'done', 'empty', 'settings'];
function show(v) {
  views.forEach(n => $('view-' + n).hidden = n !== v);
  $('foot').hidden = v !== 'quiz';
  $('dots').style.visibility = v === 'quiz' ? 'visible' : 'hidden';
  // The Mac script reads tab titles to tell a finished quiz from one in progress.
  document.title = v === 'done' ? 'Kanji Gate \u00b7 unlocked' : 'Kanji Gate';
}
function showDone(until, viaSkip) {
  show('done');
  const t = new Date(until);
  $('done-title').textContent = viaSkip ? 'Skipped' : 'Unlocked';
  $('done-until').textContent = 'Good for one open, until ' + t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const box = $('done-actions'); box.innerHTML = '';
  const want = params.get('app');
  const keys = CFG.apps[want] ? [want] : Object.keys(CFG.apps);
  if (onIOS) {
    keys.forEach(k => {
      const a = document.createElement('a');
      a.className = 'primary'; a.href = unlockLink(k, until); a.textContent = 'Open ' + CFG.apps[k].label;
      a.dataset.app = k; box.appendChild(a);
    });
  }
  $('done-safari').hidden = !onIOS;
  const s = dayStats(), st = streak();
  $('done-stats').textContent = `Today: ${s.written} written · ${s.skips} skip${s.skips === 1 ? '' : 's'} · ${st}-day streak`;
}

/* ---------- quiz engine ---------- */
let correct = 0, current = null, writer = null, retry = [], asked = 0, recent = [];
let practice = false;
function mode() {
  const m = params.get('mode') || settings.mode;
  if (m === 'write' || m === 'type') return m;
  return (navigator.maxTouchPoints > 0 || 'ontouchstart' in window) ? 'write' : 'type';
}
function renderDots() {
  $('dots').innerHTML = '';
  for (let i = 0; i < CFG.need; i++) { const d = document.createElement('i'); if (i < correct) d.className = 'on'; $('dots').appendChild(d); }
}
function failed(card) { retry.push({ card, at: asked }); }
function pick() {
  asked++;
  // Failed words return so they can be learned inside one session:
  // one failing word comes back after one other word; with two failing, no new
  // words are added and the two alternate until one is passed.
  if (retry.length >= CFG.maxFailing || (retry.length && asked - retry[0].at >= 2)) return retry.shift().card;
  const ps = pools();
  if (!ps.length) return retry.length ? retry.shift().card : null;
  let ptr = store.get('rot', 0);
  const p = ps[ptr % ps.length];
  store.set('rot', (ptr + 1) % 1e6);
  const keep = Math.min(10, Math.floor(p.cards.length / 2));
  recent = recent.slice(-keep);
  const waiting = retry.map(r => r.card);
  const fresh = p.cards.filter(k => !recent.includes(k.w) && !waiting.includes(k));
  const from = fresh.length ? fresh : p.cards.filter(k => !waiting.includes(k));
  if (!from.length) return retry.shift().card;
  const card = from[Math.floor(Math.random() * from.length)];
  recent.push(card.w);
  return card;
}
function feedback(html, cls) { const f = $('feedback'); f.className = cls || ''; f.innerHTML = html; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function next(tries = 0) {
  if (!practice && correct >= CFG.need) return grant(CFG.unlockMin, false);
  const card = pick();
  if (!card) return showEmpty();
  show('quiz'); renderDots(); feedback('');
  const m = mode();
  if (m === 'write') {
    const kanji = [...card.w].filter(ch => KANJI.test(ch));
    try { await Promise.all(kanji.map(loadStrokes)); }
    catch { return tries < 8 ? next(tries + 1) : showEmpty('Stroke data could not be loaded. Check your connection once so it can be saved for offline use.'); }
    startWrite(card);
  } else startType(card);
}

/* write mode */
function startWrite(card) {
  current = { card, chars: [...card.w], pos: -1, hinted: false };
  $('write-area').hidden = false; $('type-area').hidden = true;
  $('word-strip').className = '';
  $('grade').hidden = true; $('write-tools').hidden = false;
  $('prompt-main').textContent = card.r;
  $('prompt-sub').textContent = card.m || '';
  advanceKanji();
}
function renderStrip() {
  const strip = $('word-strip'); strip.innerHTML = '';
  current.chars.forEach((ch, i) => {
    const s = document.createElement('span');
    if (!KANJI.test(ch)) { s.className = 'kana'; s.textContent = ch; }
    else if (i < current.pos) { s.className = 'done'; s.textContent = ch; }
    else { s.className = i === current.pos ? 'todo now' : 'todo'; s.textContent = '・'; }
    strip.appendChild(s);
  });
}
function advanceKanji() {
  let i = current.pos + 1;
  while (i < current.chars.length && !KANJI.test(current.chars[i])) i++;
  current.pos = i;
  renderStrip();
  if (i >= current.chars.length) return wordDone();
  mountWriter(current.chars[i], false);
}
const COLORS = { drawn: '#eceef4', hinted: '#eb6f6f' };
const SVGNS = 'http://www.w3.org/2000/svg';
function overlay() {          // our own layer on top of the writer, in the stroke data's coordinates
  const svg = $('pad').querySelector('svg'); if (!svg) return null;
  let g = svg.querySelector('g.kg');
  if (!g) {
    const size = current.size, pad = current.padPx, sc = (size - 2 * pad) / 1024;
    g = document.createElementNS(SVGNS, 'g'); g.setAttribute('class', 'kg');
    g.setAttribute('transform', `translate(${pad}, ${size - pad - 124 * sc}) scale(${sc}, ${-sc})`);
    g.style.pointerEvents = 'none';
  }
  svg.appendChild(g);         // keep it last so it stays on top
  return g;
}
function paintStroke(n, color, cls) {
  const g = overlay(), d = current && current.data; if (!g || !d || !d.strokes[n]) return null;
  const p = document.createElementNS(SVGNS, 'path');
  p.setAttribute('d', d.strokes[n]); p.setAttribute('fill', color); if (cls) p.setAttribute('class', cls);
  g.appendChild(p); return p;
}
function giveStroke() {       // hint: draw the next stroke in, in red, and move on
  const my = current; if (!my || my.grading || !writer || !my.data) return;
  const n = my.strokeNum || 0; if (n >= my.data.strokes.length) return;
  if (!my.hinted) { my.hinted = true; feedback('Hint used.', 'bad'); }
  my.given = n;
  paintStroke(n, COLORS.hinted);
  my.strokeNum = n + 1;
  writer.skipQuizStroke();
}
function flashWrong(drawn) {  // the stroke you just drew, in red, fading out
  const svg = $('pad').querySelector('svg'); if (!svg || !drawn || !drawn.pathString) return;
  const p = document.createElementNS(SVGNS, 'path');
  p.setAttribute('d', drawn.pathString); p.setAttribute('fill', 'none'); p.setAttribute('stroke', COLORS.hinted);
  p.setAttribute('stroke-width', current.drawW); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
  p.setAttribute('class', 'kg-wrong'); p.style.pointerEvents = 'none';
  svg.appendChild(p); setTimeout(() => p.remove(), 600);
}
function mountWriter(ch, withOutline) {
  const pad = $('pad'); pad.innerHTML = '';
  const size = Math.round($('pad-wrap').getBoundingClientRect().width);
  const my = current;
  my.size = size; my.padPx = Math.round(size * 0.07); my.drawW = Math.max(6, Math.round(size / 40));
  my.strokeNum = 0; my.given = -1; my.data = null;
  loadStrokes(ch).then(d => { if (current === my) my.data = d; }).catch(() => {});
  writer = HanziWriter.create(pad, ch, {
    width: size, height: size, padding: my.padPx,
    showOutline: withOutline, showCharacter: false,
    showHintAfterMisses: false, highlightOnComplete: false, leniency: CFG.leniency,
    strokeColor: COLORS.drawn, outlineColor: '#353a48', drawingColor: '#c9cdd8', highlightColor: COLORS.drawn,
    drawingWidth: my.drawW, strokeAnimationSpeed: 1.6, delayBetweenStrokes: 120,
    charDataLoader: (c, ok, bad) => { loadStrokes(c).then(ok).catch(bad); },
  });
  writer.quiz({
    onCorrectStroke: d => {      // strokes you draw yourself stay white; only hinted ones are red
      if (current !== my || my.given === d.strokeNum || my.given === 'all') return;
      my.strokeNum = d.strokeNum + 1;
    },
    onMistake: d => {
      if (current !== my) return;
      flashWrong(d.drawnPath);
      const w = $('pad-wrap'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake');
      if (d.mistakesOnStroke >= CFG.hintAfter) giveStroke();
    },
    onComplete: () => { if (current === my) setTimeout(() => current === my && advanceKanji(), my.given === 'all' ? 1600 : 650); },
  });
}
function showMe() {            // no animation: fill in every stroke not yet written, in red
  const my = current;
  if (!my || my.grading || mode() !== 'write' || my.pos >= my.chars.length || !writer || !my.data) return;
  const total = my.data.strokes.length;
  if (!my.hinted) { my.hinted = true; feedback('Shown.', 'bad'); }
  for (let n = my.strokeNum || 0; n < total; n++) paintStroke(n, COLORS.hinted);
  const from = my.strokeNum || 0;
  my.given = 'all'; my.strokeNum = total;
  for (let n = from; n < total; n++) writer.skipQuizStroke();
}
function hintStroke() {
  if (!current || mode() !== 'write' || current.pos >= current.chars.length) return;
  giveStroke();
}
function wordDone() {         // writing is self-graded: she decides whether it was a pass
  const my = current; my.grading = true;
  $('write-tools').hidden = true; $('grade').hidden = false;
  feedback(`<b>${esc(my.card.w)}</b>${esc(my.card.r)}${my.hinted ? ' \u00b7 hint used' : ''}`, '');
}
function grade(pass) {
  if (!current || !current.grading) return;
  const { card } = current; current = null;
  $('grade').hidden = true; $('write-tools').hidden = false;
  dayStats().written++; store.set('stats', stats);
  if (pass) correct++; else failed(card);
  renderDots(); next();
}

/* type mode */
function startType(card) {
  current = { card };
  $('write-area').hidden = true; $('type-area').hidden = false;
  $('prompt-main').textContent = '';
  $('prompt-sub').textContent = card.m || '';
  const strip = $('word-strip'); strip.className = 'big'; strip.innerHTML = '';
  [...card.w].forEach(ch => { const s = document.createElement('span'); s.textContent = ch; strip.appendChild(s); });
  const inp = $('type-input'); inp.value = ''; inp.disabled = false; inp.focus();
}
function submitType(e) {
  e.preventDefault();
  if (!current || !current.card || mode() !== 'type') return;
  const inp = $('type-input'); if (!inp.value.trim()) return;
  const { card } = current;
  const ok = normReading(inp.value) === normReading(card.r);
  current = null; inp.disabled = true;
  dayStats().written++; store.set('stats', stats);
  if (ok) { correct++; feedback(`<b>${esc(card.r)}</b>Correct`, 'good'); }
  else { failed(card); feedback(`<b>${esc(card.r)}</b>You typed ${esc(normReading(inp.value))}. It’ll come back.`, 'bad'); }
  renderDots();
  setTimeout(next, ok ? 800 : 2200);
}

/* ---------- empty + settings ---------- */
function showEmpty(why) {
  show('empty');
  $('empty-why').textContent = why || (snapshot.cards.length
    ? 'No collection in rotation has a word that qualifies. Turn a collection on, or switch off "known words only".'
    : 'No card snapshot yet. Open Anki on your Mac so it can publish one.');
}
function showSettings() {
  show('settings');
  const list = $('col-list'); list.innerHTML = '';
  snapshot.collections.forEach((c, i) => {
    const all = snapshot.cards.filter(k => k.c.includes(i) && KANJI.test(k.w) && k.r);
    const known = all.filter(k => k.k).length;
    const el = document.createElement('div'); el.className = 'col';
    el.innerHTML = `<div class="col-top"><div><div class="col-name">${esc(c.name)}</div>
      <div class="col-count">${all.length} words · ${known} known</div></div>
      <input type="checkbox" class="act" aria-label="In rotation" ${colActive(c) ? 'checked' : ''}></div>
      <label><input type="checkbox" class="ko" ${colKnownOnly(c) ? 'checked' : ''}> Known words only (${snapshot.knownIntervalDays || 4}+ day interval)</label>`;
    el.querySelector('.act').onchange = e => { settings.active[colKey(c)] = e.target.checked; store.set('settings', settings); };
    el.querySelector('.ko').onchange = e => { settings.knownOnly[colKey(c)] = e.target.checked; store.set('settings', settings); };
    list.appendChild(el);
  });
  if (!snapshot.collections.length) list.innerHTML = '<p class="hint">No collections in the snapshot yet.</p>';
  [...$('mode-seg').children].forEach(b => b.classList.toggle('on', b.dataset.mode === settings.mode));
  $('version').textContent = 'Version 9';
  $('snapshot-info').textContent = snapshot.generatedAt
    ? 'Cards last published ' + new Date(snapshot.generatedAt * 1000).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
    : '';
}

/* ---------- emergency skip ---------- */
let skipTimer = null;
function startSkip() {
  let left = CFG.skipWaitSec;
  $('skip-overlay').hidden = false;
  $('skip-count').textContent = left;
  $('skip-note').textContent = `Gives ${CFG.skipMin} minutes. Skips today: ${dayStats().skips}`;
  skipTimer = setInterval(() => {
    left--; $('skip-count').textContent = left;
    if (left <= 0) { cancelSkip(); grant(CFG.skipMin, true); }
  }, 1000);
}
function cancelSkip() { clearInterval(skipTimer); skipTimer = null; $('skip-overlay').hidden = true; }

/* ---------- wiring ---------- */
$('btn-show').onclick = showMe;
$('btn-hint').onclick = hintStroke;
$('btn-pass').onclick = () => grade(true);
$('btn-fail').onclick = () => grade(false);
$('type-form').onsubmit = submitType;
$('btn-skip').onclick = startSkip;
$('btn-skip-cancel').onclick = cancelSkip;
$('btn-settings').onclick = showSettings;
$('btn-empty-settings').onclick = showSettings;
$('btn-settings-done').onclick = () => { current = null; prefetchStrokes(); begin(); };
$('btn-more').onclick = () => { practice = true; correct = 0; next(); };
[...$('mode-seg').children].forEach(b => b.onclick = () => { settings.mode = b.dataset.mode; store.set('settings', settings); showSettings(); });

function begin() {
  const until = unlockedUntil();
  if (!practice && until > Date.now() && !params.has('force')) return showDone(until, false);
  next();
}
async function init() {
  try {
    const r = await fetch('cards.json', { cache: 'no-cache' });
    snapshot = await r.json();
  } catch { snapshot = store.get('snapshot', snapshot); }
  if (snapshot.cards && snapshot.cards.length) store.set('snapshot', snapshot);
  snapshot.collections = snapshot.collections || []; snapshot.cards = snapshot.cards || [];
  begin();
  setTimeout(prefetchStrokes, 1500);
}
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') {
  navigator.serviceWorker && navigator.serviceWorker.register('sw.js').catch(() => {});
}
init();
})();
