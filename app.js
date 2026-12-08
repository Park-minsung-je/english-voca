{
'use strict';
/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pad = n => String(n).padStart(2, '0');
const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const DAY = 86400000;
const INTERVALS = [0, 1, 2, 4, 7, 15];           // 단계별 복습 간격(일)
const BOX_NAMES = ['새 단어', '1단계 · 1일 뒤', '2단계 · 2일 뒤', '3단계 · 4일 뒤', '4단계 · 7일 뒤', '외움 · 15일 뒤'];
const SPK = '<svg viewBox="0 0 24 24"><path d="M3 10v4h4l5 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>';

/* ---------- storage ---------- */
const KEY = 'voca-app-v1';
let storageOK = true;
let S = null;
try { const raw = localStorage.getItem(KEY); if (raw) S = JSON.parse(raw); } catch (e) { storageOK = false; }
if (!S || !Array.isArray(S.words) || !Array.isArray(S.decks)) S = seed();
fix(S);

function newWord(deck, word, mean, ex = '') {
  return { id: uid(), deck, word, mean, ex, box: 0, due: 0, ok: 0, ng: 0, seen: 0, star: false, added: Date.now() };
}
function seed() {
  const d = { id: uid(), name: '샘플 단어장' };
  const list = [
    ['abundant', '풍부한', 'Fresh water is abundant in this region.'],
    ['reluctant', '꺼리는, 마지못한', 'She was reluctant to leave the party early.'],
    ['inevitable', '피할 수 없는', 'Some mistakes are inevitable when you learn.'],
    ['diligent', '부지런한, 성실한', 'He is a diligent student who never misses class.'],
    ['fragile', '깨지기 쉬운, 연약한', 'Be careful, the glass is fragile.'],
    ['obtain', '얻다, 획득하다', 'You must obtain permission before entering.'],
    ['significant', '중요한, 상당한', 'There was a significant change in the weather.'],
    ['curious', '호기심 많은', 'Children are naturally curious about the world.'],
    ['generous', '관대한, 너그러운', 'Thank you for your generous gift.'],
    ['predict', '예측하다', 'Nobody can predict the future.'],
    ['vivid', '생생한, 선명한', 'I have a vivid memory of that summer.'],
    ['take care of', '~을 돌보다', 'I take care of my little brother after school.'],
    ['be good at -ing', '~을 잘하다', 'She is good at drawing pictures.'],
    ['decide to-v', '~하기로 결정하다', 'We decided to stay home.'],
    ['look forward to -ing', '~을 고대하다', 'I am looking forward to seeing you.'],
  ];
  return { decks: [d], words: list.map((r, i) => ({ ...newWord(d.id, ...r), added: Date.now() + i })), log: {}, set: { auto: true } };
}
function fix(s) {
  s.set = s.set || {}; if (s.set.auto === undefined) s.set.auto = true;
  s.log = s.log || {};
  if (!s.decks.length) s.decks.push({ id: uid(), name: '내 단어장' });
  const ids = new Set(s.decks.map(d => d.id));
  s.words = s.words.filter(w => w && w.word && w.mean);
  s.words.forEach(w => {
    w.id = w.id || uid(); if (!ids.has(w.deck)) w.deck = s.decks[0].id;
    w.box = Math.max(0, Math.min(5, w.box | 0)); w.ok = w.ok | 0; w.ng = w.ng | 0;
    w.due = +w.due || 0; w.seen = +w.seen || 0; w.star = !!w.star; w.ex = w.ex || ''; w.added = w.added || Date.now();
  });
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { if (storageOK) { storageOK = false; toast('이 브라우저에서는 자동 저장이 안 돼요. 가져오기 탭에서 백업을 해 두세요.'); } }
}
const isNew = w => !w.seen;
const isDue = w => w.seen && w.due <= Date.now();
const deckName = id => (S.decks.find(d => d.id === id) || {}).name || '';

/* ---------- speech ---------- */
const TTS = 'speechSynthesis' in window;
let voice = null;
function pickVoice() {
  if (!TTS) return;
  const vs = speechSynthesis.getVoices();
  voice = vs.find(v => /en[-_]US/i.test(v.lang) && /Google|Samantha|Natural|Aria|Jenny/i.test(v.name))
    || vs.find(v => /en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
}
if (TTS) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(t, rate = 0.95) {
  if (!TTS) { toast('이 브라우저는 발음 듣기를 지원하지 않아요.'); return; }
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; if (voice) u.voice = voice; u.rate = rate; speechSynthesis.speak(u); } catch (e) {}
}
const autoSay = t => { if (S.set.auto && TTS) say(t); };

/* ---------- toast & modal ---------- */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2800); }
const modalEl = $('#modal'), sheet = $('#sheet');
let modalRes = null;
function openModal(html) {
  sheet.innerHTML = html; modalEl.hidden = false;
  const f = sheet.querySelector('input,textarea'); if (f) setTimeout(() => f.focus(), 30);
}
function closeModal(v = null) { if (modalRes) { const r = modalRes; modalRes = null; r(v); } modalEl.hidden = true; sheet.innerHTML = ''; }
function dialog(html, collect) {
  return new Promise(res => {
    openModal(html); modalRes = res;
    const f = sheet.querySelector('form');
    if (f) f.addEventListener('submit', e => { e.preventDefault(); closeModal(collect ? collect(sheet) : true); });
  });
}
const ask = (title, msg, ok = '확인', danger = false) => dialog(
  `<form><h2>${esc(title)}</h2><p>${esc(msg)}</p><div class="actions"><button type="button" class="ghost" data-m="x">취소</button><button class="primary ${danger ? 'btn-dont' : ''}">${esc(ok)}</button></div></form>`);
const promptBox = (title, val = '') => dialog(
  `<form><h2>${esc(title)}</h2><input name="v" value="${esc(val)}" autocomplete="off" required><div class="actions"><button type="button" class="ghost" data-m="x">취소</button><button class="primary">확인</button></div></form>`,
  s => s.querySelector('input').value.trim());
modalEl.addEventListener('click', e => { if (e.target === modalEl || e.target.closest('[data-m=x]')) closeModal(); });
function textModal(title, text, filename, note = '') {
  openModal(`<h2>${esc(title)}</h2>${note ? `<p class="sub">${esc(note)}</p>` : ''}<textarea rows="10" readonly>${esc(text)}</textarea>
    <div class="actions"><button class="ghost" data-m="x">닫기</button><button class="ghost" id="tm-file">파일로 저장</button><button class="primary" id="tm-copy">복사하기</button></div>`);
  const ta = sheet.querySelector('textarea');
  $('#tm-copy').onclick = () => copyText(text, ta);
  $('#tm-file').onclick = () => download(filename, text);
}
function copyText(text, ta) {
  const fallback = () => { if (ta) { ta.focus(); ta.select(); } toast('자동 복사가 막혀 있어요. 선택된 글을 직접 복사(Ctrl+C)하세요.'); };
  try { navigator.clipboard.writeText(text).then(() => toast('복사했어요.'), fallback); } catch (e) { fallback(); }
}
function download(name, text) {
  try {
    const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('저장을 시작했어요. 안 되면 "복사하기"를 쓰세요.');
  } catch (e) { toast('여기서는 파일 저장이 안 돼요. "복사하기"를 쓰세요.'); }
}

/* ---------- navigation ---------- */
let view = 'home', keyH = null, ses = null, studyPre = null, wDeck = null;
function show(v) {
  view = v;
  $$('.view').forEach(s => s.hidden = s.id !== 'view-' + v);
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.view === v || (v === 'play' && b.dataset.view === 'study')));
  if (v !== 'play') { keyH = null; ses = null; if (TTS) speechSynthesis.cancel(); }
  ({ home: renderHome, study: renderStudy, words: renderWords, import: renderImport })[v]?.();
  window.scrollTo(0, 0);
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.view); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'go-import') show('import');
  else if (a === 'go-words') show('words');
  else if (a === 'review') { studyPre = { deck: 'all', scope: 'due' }; show('study'); }
  else if (a === 'learn-new') { studyPre = { deck: 'all', scope: 'new' }; show('study'); }
  else if (a === 'wrong') { studyPre = { deck: 'all', scope: 'wrong' }; show('study'); }
  else if (a === 'study-deck') { studyPre = { deck: b.dataset.deck, scope: 'auto' }; show('study'); }
});
document.addEventListener('keydown', e => {
  if (!modalEl.hidden) { if (e.key === 'Escape') closeModal(); return; }
  if (view === 'play' && keyH) keyH(e);
});

/* ---------- home ---------- */
function streak() {
  let n = 0, t = Date.now();
  if (!S.log[dayKey(t)]) t -= DAY;
  while (S.log[dayKey(t)]) { n++; t -= DAY; }
  return n;
}
function renderHome() {
  const ws = S.words, due = ws.filter(isDue).length, nw = ws.filter(isNew).length;
  const mastered = ws.filter(w => w.box >= 5).length;
  const ok = ws.reduce((a, w) => a + w.ok, 0), ng = ws.reduce((a, w) => a + w.ng, 0);
  const wrongN = ws.filter(w => w.ng > 0).length;
  let hero;
  if (!ws.length) {
    hero = `<div class="big-num"><mark>0</mark></div><p>아직 등록한 단어가 없어요. 엑셀 파일이나 직접 입력으로 단어를 넣어 보세요.</p>
      <div class="deckbar"><button class="primary" data-act="go-import">엑셀·붙여넣기로 가져오기</button><button class="ghost" data-act="go-words">직접 입력하기</button></div>`;
  } else if (due) {
    hero = `<div class="big-num"><mark>${due}</mark></div><p>오늘 복습할 단어가 기다리고 있어요. 잊어버리기 전에 다시 보면 오래 기억돼요.</p>
      <div class="deckbar"><button class="primary" data-act="review">복습 시작하기</button>${nw ? `<button class="ghost" data-act="learn-new">새 단어 ${nw}개 외우기</button>` : ''}</div>`;
  } else {
    hero = `<div class="big-num"><mark>${nw}</mark></div><p>${nw ? (ws.some(w => w.seen) ? '오늘 복습은 끝! 아직 외우지 않은 새 단어가 있어요.' : '외울 새 단어가 준비됐어요. 여러 방법 중 마음에 드는 걸로 시작해 보세요.') : '오늘 복습은 끝! 다른 방법으로 한 번 더 연습해 볼까요?'}</p>
      <div class="deckbar">${nw ? '<button class="primary" data-act="learn-new">새 단어 외우기</button>' : '<button class="primary" data-act="study-deck" data-deck="all">전체 단어 연습</button>'}<button class="ghost" data-act="go-words">단어 추가</button></div>`;
  }
  const maxBox = Math.max(1, ...[0, 1, 2, 3, 4, 5].map(b => ws.filter(w => w.box === b).length));
  const boxes = BOX_NAMES.map((n, b) => { const c = ws.filter(w => w.box === b).length; return `<div class="boxrow"><span>${n}</span><div class="boxbar"><i style="width:${c / maxBox * 100}%"></i></div><span>${c}</span></div>`; }).join('');
  const days = [...Array(7)].map((_, i) => { const t = Date.now() - (6 - i) * DAY; return { k: dayKey(t), d: '일월화수목금토'[new Date(t).getDay()], c: S.log[dayKey(t)] || 0 }; });
  const maxD = Math.max(1, ...days.map(d => d.c));
  const decks = S.decks.map(d => { const dw = ws.filter(w => w.deck === d.id); return `<button class="deckcard" data-act="study-deck" data-deck="${esc(d.id)}"><b>${esc(d.name)}</b><span>단어 ${dw.length}개 · 복습 ${dw.filter(isDue).length}개 · 외움 ${dw.filter(w => w.box >= 5).length}개</span></button>`; }).join('');
  $('#view-home').innerHTML = `
    <div class="hero">
      <div class="hero-card"><div class="inner"><div class="qlabel">${due ? '오늘 복습할 단어' : (ws.length ? '새로 외울 단어' : '등록한 단어')}</div>${hero}</div></div>
      <div class="stats">
        <div class="stat"><b>${ws.length}</b><span>전체 단어</span></div>
        <div class="stat"><b>${mastered}</b><span>완전히 외운 단어</span></div>
        <div class="stat"><b>${ok + ng ? Math.round(ok / (ok + ng) * 100) + '%' : '–'}</b><span>정답률</span></div>
        <div class="stat"><b>${streak()}일</b><span>연속 학습</span></div>
        <button class="stat deckcard" data-act="wrong" ${wrongN ? '' : 'disabled'}><b>${wrongN}</b><span>오답 노트 단어 ${wrongN ? '→ 다시 풀기' : ''}</span></button>
        <div class="stat"><b>${S.log[dayKey()] || 0}</b><span>오늘 푼 문제</span></div>
      </div>
    </div>
    <div class="importgrid">
      <div class="panel"><h2>외운 정도</h2><p class="hint">맞히면 다음 단계로 올라가고 복습 간격이 길어져요. 틀리면 1단계로 돌아와요.</p><div class="boxes">${boxes}</div></div>
      <div class="panel"><h2>최근 7일 학습량</h2><div class="week">${days.map(d => `<div><span>${d.c || ''}</span><i style="height:${d.c / maxD * 100}%"></i></div>`).join('')}</div>
        <div class="week" style="height:auto;margin:0">${days.map(d => `<div>${d.d}</div>`).join('')}</div></div>
    </div>
    <h2>내 단어장</h2>
    <div class="decklist">${decks}</div>`;
}

/* ---------- study setup ---------- */
const MODES = [
  { id: 'flash', name: '플래시카드', desc: '카드를 뒤집으며 아는지 스스로 확인해요.', icon: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>' },
  { id: 'mcq', name: '4지선다 퀴즈', desc: '보기 4개 중에서 맞는 뜻·단어를 골라요.', icon: '<circle cx="6" cy="7" r="2"/><circle cx="6" cy="17" r="2"/><path d="M11 7h9M11 17h9"/>' },
  { id: 'meaning', name: '뜻 쓰기', desc: '영어를 보고 뜻을 직접 써요. 애매하면 스스로 채점해요.', icon: '<path d="M4 6h10M4 11h7M4 16h4"/><path d="M13 19l7-7-2-2-7 7v2z"/>' },
  { id: 'blank', name: '스펠링 빈칸 채우기', desc: '군데군데 빠진 알파벳을 채워 넣어요.', icon: '<path d="M3 18h4M10 18h4M17 18h4"/><path d="M5 14V8l2-2 2 2v6M5 11h4M18 6v8"/>' },
  { id: 'type', name: '스펠링 쓰기', desc: '뜻을 보고 영어 철자를 직접 입력해요.', icon: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>' },
  { id: 'listen', name: '듣고 받아쓰기', desc: '원어민 발음을 듣고 단어를 받아 써요.', icon: '<path d="M3 10v4h4l5 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>' },
  { id: 'scramble', name: '철자 배열', desc: '뒤섞인 알파벳을 순서대로 맞춰요.', icon: '<rect x="3" y="9" width="5" height="6" rx="1"/><rect x="10" y="9" width="5" height="6" rx="1"/><rect x="17" y="9" width="4" height="6" rx="1"/><path d="M5 5c3-2 9-2 12 0M17 19c-3 2-9 2-12 0"/>' },
  { id: 'match', name: '짝 맞추기', desc: '단어와 뜻을 빠르게 연결하는 게임이에요.', icon: '<rect x="3" y="4" width="7" height="6" rx="1"/><rect x="14" y="14" width="7" height="6" rx="1"/><path d="M10 7h2a2 2 0 0 1 2 2v8"/>' },
  { id: 'cloze', name: '예문 빈칸 채우기', desc: '예문 속 빈칸에 알맞은 단어를 써요.', icon: '<path d="M3 7h18M3 12h5M16 12h5M3 17h12"/><rect x="9" y="10" width="6" height="4" rx="1"/>' },
  { id: 'mix', name: '랜덤 믹스', desc: '여러 방법이 섞여 나오는 종합 테스트예요.', icon: '<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4"/><path d="M19 5l2 2-2 2M19 15l2 2-2 2"/>' },
];
function pickPool(deck, scope) {
  let ws = S.words.filter(w => deck === 'all' || w.deck === deck);
  if (scope === 'due') ws = ws.filter(isDue).sort((a, b) => a.due - b.due);
  else if (scope === 'new') ws = shuffle(ws.filter(isNew));
  else if (scope === 'wrong') ws = ws.filter(w => w.ng > 0).sort((a, b) => (b.ng - b.ok / 2) - (a.ng - a.ok / 2));
  else if (scope === 'star') ws = shuffle(ws.filter(w => w.star));
  else ws = shuffle(ws);
  return ws;
}
function renderStudy() {
  const sel = $('#st-deck'), cur = sel.value;
  sel.innerHTML = `<option value="all">전체 단어장 (${S.words.length})</option>` + S.decks.map(d => `<option value="${esc(d.id)}">${esc(d.name)} (${S.words.filter(w => w.deck === d.id).length})</option>`).join('');
  sel.value = cur && [...sel.options].some(o => o.value === cur) ? cur : 'all';
  if (studyPre) {
    sel.value = [...sel.options].some(o => o.value === studyPre.deck) ? studyPre.deck : 'all';
    let sc = studyPre.scope;
    if (sc === 'auto') sc = pickPool(sel.value, 'due').length ? 'due' : pickPool(sel.value, 'new').length ? 'new' : 'all';
    $('#st-scope').value = sc; studyPre = null;
  } else if (!pickPool(sel.value, $('#st-scope').value).length && $('#st-scope').value === 'due') {
    $('#st-scope').value = pickPool(sel.value, 'new').length ? 'new' : 'all';
  }
  $('#st-auto').checked = S.set.auto;
  $('#modes').innerHTML = MODES.map(m => `<button class="mode" data-mode="${m.id}"><div class="ic"><svg viewBox="0 0 24 24">${m.icon}</svg></div><b>${m.name}</b><span>${m.desc}</span></button>`).join('');
  updateAvail();
}
function updateAvail() {
  const n = pickPool($('#st-deck').value, $('#st-scope').value).length, c = +$('#st-count').value;
  const scope = $('#st-scope').value;
  $('#st-avail').textContent = n
    ? `이 범위에 단어 ${n}개가 있어요. 이번에 ${Math.min(n, c)}개를 학습해요.`
    : scope === 'due' ? '오늘 복습할 단어가 없어요. 범위를 "전체 단어"나 "새 단어"로 바꿔 보세요.'
    : '이 범위에는 단어가 없어요. 다른 범위를 골라 보세요.';
}
['#st-deck', '#st-scope', '#st-count'].forEach(s => $(s).addEventListener('change', updateAvail));
$('#st-auto').addEventListener('change', e => { S.set.auto = e.target.checked; save(); });
$('#modes').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) start(b.dataset.mode); });

/* ---------- session ---------- */
const stage = $('#stage');
function start(mode, items, dir) {
  dir = dir || $('#st-dir').value;
  if (!items) items = pickPool($('#st-deck').value, $('#st-scope').value).slice(0, +$('#st-count').value);
  items = shuffle(items);
  if (mode === 'cloze') { items = items.filter(clozeOf); if (!items.length) return toast('예문 속에 그 단어가 들어 있는 단어가 없어요. 단어 관리에서 예문을 추가해 보세요.'); }
  if (mode === 'listen' && !TTS) return toast('이 브라우저는 발음 기능을 지원하지 않아요.');
  if (!items.length) return toast('이 범위에는 학습할 단어가 없어요.');
  if (mode === 'match' && items.length < 2) return toast('짝 맞추기는 단어가 2개 이상 필요해요.');
  show('play');
  ses = { mode, dir, items, i: 0, res: [] };
  next();
}
function next() {
  if (!ses) return;
  keyH = null;
  const n = ses.items.length;
  if (ses.i >= n) return finish();
  $('#pl-fill').style.width = (ses.i / n * 100) + '%';
  $('#pl-count').textContent = `${ses.i + 1} / ${n}`;
  const w = ses.items[ses.i];
  let m = ses.mode;
  if (m === 'mix') {
    const opts = ['mcq', 'type', 'mcq'];
    if (isPhrase(w) ? first(w).split(/\s+/).length <= 7 : letters(w).length >= 2 && letters(w).length <= 16) opts.push('scramble');
    if (letters(w).length >= 3) opts.push('blank');
    opts.push('meaning');
    if (clozeOf(w)) opts.push('cloze');
    if (TTS) opts.push('listen');
    m = opts[Math.random() * opts.length | 0];
  }
  R[m](w);
}
function advance() { if (!ses) return; ses.i++; next(); }
function record(w, ok) {
  const now = Date.now();
  if (ok) { const wasTop = w.box === 5; w.ok++; w.box = Math.min(5, w.box + 1); w.due = startOfDay(now) + (wasTop ? 30 : INTERVALS[w.box]) * DAY; }
  else { w.ng++; w.box = 1; w.due = now; }
  w.seen = now;
  S.log[dayKey(now)] = (S.log[dayKey(now)] || 0) + 1;
  ses.res.push({ w, ok });
  save();
}
$('#pl-quit').addEventListener('click', () => { if (ses && ses.res.length) finish(); else show('study'); });
stage.addEventListener('click', e => {
  const s = e.target.closest('[data-say]'); if (s) { e.stopPropagation(); say(s.dataset.say); return; }
  const st = e.target.closest('[data-star]');
  if (st) { e.stopPropagation(); const w = S.words.find(x => x.id === st.dataset.star); if (w) { w.star = !w.star; st.classList.toggle('on', w.star); save(); toast(w.star ? '별표했어요.' : '별표를 뺐어요.'); } }
});
function head(w, speak = true) {
  return `<button class="star ${w.star ? 'on' : ''}" data-star="${esc(w.id)}" aria-label="별표">★</button>` +
    (speak ? `<button class="speak" data-say="${esc(sp(w))}" aria-label="발음 듣기">${SPK}</button>` : '');
}
const norm = s => String(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').replace(/[.!?,;]+$/, '').trim();
/* 숙어·부정사 표기: ~, -ing, to-v, sb, sth, one's, (sb), A/B 같은 자리 표시 */
const PH_CI = /^(~.*|-\w*|v-?ing|sb'?s?|sth'?s?|somebody('s)?|someone('s)?|something|one's|oneself|my|your|his|her|its|our|their|me|him|us|them|it|(my|your|him|her|it|our|them)sel(f|ves)|…|\.\.\.)$/i;
const isPH = t => PH_CI.test(t) || /^[AB]$/.test(t) || /[가-힣]/.test(t);
const prep = s => String(s).replace(/[’‘`]/g, "'")
  .replace(/\bto[-\s]?(?:v|inf)\b/gi, 'to ~').replace(/\bto[-\s]?(?:부정사|동사원형)/gi, 'to ~')
  .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ~ ').replace(/~/g, ' ~').trim();
/* 자리 표시를 뺀 핵심 표현: 채점을 너그럽게 하기 위해 사용 */
const core = s => prep(s).split(/\s+/).filter(t => t && !isPH(t)).join(' ').toLowerCase().replace(/[.!?,;]+$/, '').trim();
const first = w => w.word.split('/')[0].trim();
const isPhrase = w => first(w).split(/\s+/).length >= 2;
/* 발음용 텍스트 */
const sp = w => first(w).replace(/\([^)]*\)/g, ' ').replace(/\bsb\b/gi, 'somebody').replace(/\bsth\b/gi, 'something')
  .replace(/\bto-(v|inf)\b/gi, 'to').replace(/~\S*/g, ' ').replace(/(^|\s)-\w*/g, ' ').replace(/[가-힣]+/g, ' ').replace(/\s+/g, ' ').trim() || w.word;
const letters = w => first(w).replace(/\s+/g, '');
function accepts(w) {
  const a = w.word.split('/').map(s => s.trim()).filter(Boolean);
  const noParen = w.word.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  if (noParen && noParen !== w.word) a.push(noParen);
  return a;
}
const isRight = (input, list) => { const n = norm(input), c = core(input); return list.some(a => norm(a) === n || (c && core(a) === c)); };
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const IRR = { take: 'took|taken', get: 'got|gotten', make: 'made', give: 'gave|given', go: 'went|gone|goes', come: 'came', do: 'did|done|does',
  have: 'has|had', keep: 'kept', run: 'ran', find: 'found', bring: 'brought', think: 'thought', put: 'put', set: 'set', hold: 'held',
  break: 'broke|broken', fall: 'fell|fallen', see: 'saw|seen', tell: 'told', say: 'said', stand: 'stood', catch: 'caught',
  leave: 'left', pay: 'paid', lose: 'lost', send: 'sent', spend: 'spent', grow: 'grew|grown', throw: 'threw|thrown', write: 'wrote|written',
  speak: 'spoke|spoken', feel: 'felt', meet: 'met', become: 'became', begin: 'began|begun', buy: 'bought', fight: 'fought', lead: 'led', let: 'let', hang: 'hung' };
/* 예문에서 단어·숙어 위치 찾기 (활용형, be동사, 사이에 낀 목적어 허용) */
function clozeOf(w) {
  if (!w.ex) return null;
  const parts = [];
  for (const t of prep(first(w)).split(/\s+/).filter(Boolean)) {
    if (isPH(t)) { if (parts.length && parts[parts.length - 1] !== '*') parts.push('*'); }
    else parts.push(t.toLowerCase());
  }
  while (parts[parts.length - 1] === '*') parts.pop();
  if (!parts.length) return null;
  const tokRe = t => {
    if (IRR[t]) return '(' + reEsc(t) + "[a-z']*|" + IRR[t] + ')';
    if (t === 'be') return "(be|am|is|are|was|were|been|being|'m|'re|'s)";
    if (t === "one's") return "(one's|my|your|his|her|its|our|their|[a-z]+'s)";
    if (t === 'oneself') return '(oneself|myself|yourself|himself|herself|itself|ourselves|yourselves|themselves)';
    if (t.length >= 4) return '(' + reEsc(t.slice(0, -1)) + "[a-z']*)";
    if (t.length >= 3) return '(' + reEsc(t) + "[a-z']*)";
    return '(' + reEsc(t) + ')';
  };
  let body = '', prev = null;
  for (const p of parts) {
    if (p === '*') { body += "(?:\\s+[\\w'-]+){1,3}"; prev = '*'; continue; }
    body += (prev === null ? '' : '\\s+') + tokRe(p); prev = p;
  }
  let m = null;
  try { m = new RegExp('(?<![A-Za-z])' + body + '(?![A-Za-z])', 'id').exec(w.ex); } catch (e) { return null; }
  if (!m) return null;
  const segs = []; let pos = 0; const blanks = [];
  for (let g = 1; g < m.length; g++) {
    if (!m.indices[g]) continue;
    const [s, e] = m.indices[g];
    segs.push({ t: w.ex.slice(pos, s) }); segs.push({ b: true, t: w.ex.slice(s, e) }); blanks.push(w.ex.slice(s, e)); pos = e;
  }
  segs.push({ t: w.ex.slice(pos) });
  return { segs, ans: blanks.join(' '), n: blanks.length };
}
function distractors(w, n, field) {
  const key = x => norm(x[field]);
  const seen = new Set([key(w)]), out = [];
  const pool = [...shuffle(S.words.filter(x => x.deck === w.deck)), ...shuffle(S.words.filter(x => x.deck !== w.deck))];
  for (const x of pool) { if (out.length >= n) break; if (x.id === w.id || seen.has(key(x))) continue; seen.add(key(x)); out.push(x); }
  return out;
}
function diffHtml(input, target) {
  return [...input].map((c, i) => c.toLowerCase() === (target[i] || '').toLowerCase() ? esc(c) : `<span class="x">${esc(c)}</span>`).join('');
}

/* ---------- study modes ---------- */
const R = {};
R.flash = w => {
  const en = ses.dir === 'en';
  const qa = en ? `<div class="qword">${esc(w.word)}</div>` : `<div class="qword ko">${esc(w.mean)}</div>`;
  const ans = en ? `<div class="qword ko">${esc(w.mean)}</div>` : `<div class="qword">${esc(w.word)}</div>`;
  stage.innerHTML = `<div class="card flip" id="fc">${head(w)}<div class="qlabel">${en ? '이 단어의 뜻은?' : '이 뜻의 영어 단어는?'}</div>${qa}
    <div class="back" hidden>${ans}${w.ex ? `<div class="qex">${esc(w.ex)}</div>` : ''}</div>
    <div class="tapnote">카드를 누르거나 스페이스바를 눌러 뒤집기</div></div>
    <div class="actions" id="fa" hidden><button class="primary btn-dont" data-a="0">몰라요 (1)</button><button class="primary btn-know" data-a="1">알아요 (2)</button></div>`;
  let flipped = false, done = false;
  const flip = () => {
    flipped = !flipped; $('#fc .back').hidden = !flipped; $('#fa').hidden = false;
    $('#fc .tapnote').textContent = flipped ? '스스로 채점해 주세요' : '카드를 누르거나 스페이스바를 눌러 뒤집기';
    if (flipped && !en) autoSay(sp(w));
  };
  const answer = ok => { if (done) return; done = true; record(w, ok); advance(); };
  $('#fc').addEventListener('click', flip);
  $('#fa').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) answer(b.dataset.a === '1'); });
  keyH = e => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
    else if (!$('#fa').hidden && (e.key === '1' || e.key === 'ArrowLeft')) answer(false);
    else if (!$('#fa').hidden && (e.key === '2' || e.key === 'ArrowRight')) answer(true);
  };
  if (en) autoSay(sp(w));
};

R.mcq = w => {
  const en = ses.dir === 'en', field = en ? 'mean' : 'word';
  const opts = shuffle([w, ...distractors(w, 3, field)]);
  stage.innerHTML = `<div class="card">${head(w, en)}<div class="qlabel">${en ? '알맞은 뜻을 고르세요' : '알맞은 영어 단어를 고르세요'}</div>
    ${en ? `<div class="qword">${esc(w.word)}</div>` : `<div class="qword ko">${esc(w.mean)}</div>`}</div>
    <div class="answers">${opts.map((o, i) => `<button class="opt ${en ? '' : 'en'}" data-i="${i}"><span class="k">${i + 1}</span><span>${esc(o[field])}</span></button>`).join('')}</div>
    <div id="fb"></div>`;
  if (opts.length < 2) $('.answers').insertAdjacentHTML('afterend', '<p class="hint" style="text-align:center">단어를 더 등록하면 보기가 늘어나요.</p>');
  let done = false; const tok = ses;
  const go = () => { if (ses === tok && done !== 'gone') { done = 'gone'; advance(); } };
  const pick = i => {
    if (done || !opts[i]) return; done = true;
    const ok = opts[i].id === w.id || norm(opts[i][field]) === norm(w[field]);
    $$('.opt').forEach((b, j) => { b.disabled = true; if (opts[j] === w) b.classList.add('right'); });
    if (!ok) $$('.opt')[i].classList.add('wrongpick');
    record(w, ok);
    $('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'no'}">${ok ? '정답!' : '아쉬워요.'} <span class="en">${esc(w.word)}</span> · ${esc(w.mean)}${w.ex ? `<div class="qex">${esc(w.ex)}</div>` : ''}</div>
      ${ok ? '' : '<div class="actions"><button class="primary" id="nx">다음 (Enter)</button></div>'}`;
    if (!en) autoSay(sp(w));
    if (ok) setTimeout(go, 900); else $('#nx').onclick = go;
  };
  $('.answers').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) pick(+b.dataset.i); });
  keyH = e => { if (/^[1-4]$/.test(e.key)) pick(+e.key - 1); else if (e.key === 'Enter' && done === true) go(); };
  if (en) autoSay(sp(w));
};

function typedQ(w, { label, body, accept, hint = true, speakBtn = false, extra = '', onRender }) {
  const target = accept[0];
  stage.innerHTML = `<div class="card">${head(w, speakBtn)}<div class="qlabel">${label}</div>${body}${hint ? '<div class="hintline" id="hl"></div>' : ''}</div>
    <form class="answer-in" id="af"><input id="ai" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${/[~(]|\b(sb|sth)\b|-ing|to-v/i.test(w.word) ? '영어로 입력 (~, sb 같은 표시는 생략 가능)' : '영어로 입력'}"><button class="primary">확인</button></form>
    <div class="actions" id="ab">${extra}${hint ? '<button class="ghost" data-x="hint">힌트 한 글자</button>' : ''}<button class="ghost" data-x="skip">모르겠어요</button></div><div id="fb"></div>`;
  const inp = $('#ai'); let hints = 0, done = false; const tok = ses;
  const lettersAt = [...target].map((c, i) => /[A-Za-z]/.test(c) ? i : -1).filter(i => i >= 0);
  const drawHint = () => { if (!hint) return; const open = new Set(lettersAt.slice(0, hints)); $('#hl').textContent = [...target].map((c, i) => c === ' ' ? '\u00a0' : (/[A-Za-z]/.test(c) && !open.has(i) ? '_' : c)).join(' '); };
  const go = () => { if (ses === tok && done !== 'gone') { done = 'gone'; advance(); } };
  const finish = (ok, v) => {
    if (done) return; done = true;
    inp.disabled = true; $('#af button').disabled = true; $('#ab').hidden = true;
    const counted = ok && hints < 2;
    record(w, counted);
    const shown = target.toLowerCase() !== w.word.toLowerCase() ? `${esc(target)} <small>(${esc(w.word)})</small>` : esc(w.word);
    $('#fb').innerHTML = `<div class="feedback ${counted ? 'ok' : 'no'}">${ok ? (counted ? '정답!' : '맞았어요! 힌트를 많이 써서 다시 복습할게요.') : '정답은'} <span class="en">${shown}</span> · ${esc(w.mean)}
      ${!ok && v ? `<div class="diff">입력: ${diffHtml(v, target)}</div>` : ''}${w.ex && !body.includes('cloze') ? `<div class="qex">${esc(w.ex)}</div>` : ''}</div>
      <div class="actions"><button class="primary" id="nx">다음 (Enter)</button></div>`;
    $('#nx').onclick = go;
    autoSay(sp(w));
    if (counted) setTimeout(go, 1400);
  };
  $('#af').addEventListener('submit', e => {
    e.preventDefault(); const v = inp.value; if (!v.trim()) return inp.focus();
    finish(isRight(v, accept), v);
  });
  $('#ab').addEventListener('click', e => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    if (b.dataset.x === 'skip') finish(false, '');
    else if (b.dataset.x === 'hint') { hints = Math.min(lettersAt.length, hints + 1); drawHint(); inp.focus(); }
  });
  keyH = e => { if (e.key === 'Enter' && done === true) { e.preventDefault(); go(); } };
  drawHint(); onRender && onRender();
  setTimeout(() => inp.focus(), 40);
}
R.type = w => typedQ(w, {
  label: '뜻을 보고 영어 단어를 쓰세요', accept: accepts(w),
  body: `<div class="qword ko">${esc(w.mean)}</div>`,
});
R.listen = w => typedQ(w, {
  label: '발음을 듣고 단어를 받아 쓰세요', accept: accepts(w), hint: true,
  body: `<button class="speak" style="position:static;width:96px;height:96px;margin:8px auto" data-say="${esc(sp(w))}" aria-label="다시 듣기">${SPK}</button>`,
  extra: '<button class="ghost" type="button" id="slow">천천히 듣기</button>',
  onRender: () => { say(sp(w)); $('#slow').onclick = () => say(sp(w), 0.55); },
});
R.cloze = w => {
  const c = clozeOf(w);
  if (!c) return R.type(w);
  typedQ(w, {
    label: c.n > 1 ? `빈칸 ${c.n}곳에 들어갈 말을 순서대로 띄어 쓰세요` : '빈칸에 알맞은 말을 쓰세요', accept: [c.ans, ...accepts(w)],
    body: `<div class="cloze">${c.segs.map(g => g.b ? '<u>&nbsp;</u>' : esc(g.t)).join('')}</div><div class="qex" style="font-style:normal;font-family:inherit">뜻: ${esc(w.mean)}</div>`,
  });
};

R.scramble = w => {
  const phrase = isPhrase(w);
  const chars = phrase ? first(w).split(/\s+/) : [...letters(w)];
  const target = chars.join(phrase ? ' ' : '');
  let order = shuffle(chars.map((_, i) => i));
  for (let t = 0; t < 8 && chars.length > 1 && order.map(i => chars[i]).join(phrase ? ' ' : '') === target; t++) order = shuffle(order);
  let built = [], done = false; const tok = ses;
  stage.innerHTML = `<div class="card">${head(w, false)}<div class="qlabel">${phrase ? '단어를 순서대로 눌러 표현을 완성하세요' : '알파벳을 순서대로 눌러 단어를 완성하세요'}</div>
    <div class="qword ko">${esc(w.mean)}</div><div class="built" id="bt"></div></div>
    <div class="tiles" id="tl"></div>
    <div class="actions" id="ab"><button class="ghost" data-x="undo">${phrase ? '하나 지우기' : '한 글자 지우기'}</button><button class="ghost" data-x="reset">처음부터</button><button class="ghost" data-x="skip">모르겠어요</button></div><div id="fb"></div>`;
  const draw = () => {
    $('#bt').innerHTML = built.map((ti, k) => `<button class="tile" data-b="${k}">${esc(chars[ti])}</button>`).join('');
    $('#tl').innerHTML = order.map(ti => `<button class="tile" data-t="${ti}" ${built.includes(ti) ? 'disabled' : ''}>${esc(chars[ti])}</button>`).join('');
  };
  const go = () => { if (ses === tok && done !== 'gone') { done = 'gone'; advance(); } };
  const check = () => {
    if (built.length !== chars.length) return;
    const ok = built.map(i => chars[i]).join(phrase ? ' ' : '').toLowerCase() === target.toLowerCase();
    end(ok);
  };
  const end = ok => {
    if (done) return; done = true; record(w, ok); $('#ab').hidden = true;
    $('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'no'}">${ok ? '정답!' : '정답은'} <span class="en">${esc(w.word)}</span> · ${esc(w.mean)}</div><div class="actions"><button class="primary" id="nx">다음 (Enter)</button></div>`;
    $('#nx').onclick = go; autoSay(sp(w));
    if (ok) setTimeout(go, 1200);
  };
  const add = ti => { if (done || built.includes(ti)) return; built.push(ti); draw(); check(); };
  $('#tl').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) add(+b.dataset.t); });
  $('#bt').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b && !done) { built.splice(+b.dataset.b, 1); draw(); } });
  $('#ab').addEventListener('click', e => {
    const b = e.target.closest('[data-x]'); if (!b || done) return;
    if (b.dataset.x === 'undo') built.pop(); else if (b.dataset.x === 'reset') built = []; else return end(false);
    draw();
  });
  keyH = e => {
    if (e.key === 'Enter' && done === true) return go();
    if (done) return;
    if (e.key === 'Backspace') { e.preventDefault(); built.pop(); draw(); return; }
    if (e.key.length === 1) { const ti = order.find(i => !built.includes(i) && chars[i][0].toLowerCase() === e.key.toLowerCase()); if (ti !== undefined) add(ti); }
  };
  draw();
};

/* 스펠링 빈칸 채우기: 군데군데 빠진 알파벳만 채운다 */
R.blank = w => {
  const target = first(w);
  const inParen = new Set();
  target.replace(/\([^)]*\)|\[[^\]]*\]/g, (m, at) => { for (let i = 0; i < m.length; i++) inParen.add(at + i); return m; });
  const cand = [], all = [];
  let pos = 0;
  for (const t of target.split(/(\s+)/)) {
    if (!t) continue;
    if (/^\s+$/.test(t)) { pos += t.length; continue; }
    const ph = isPH(t.replace(/[()[\]]/g, '')) || /^to-?(v|inf|부정사|동사원형)$/i.test(t);
    for (let k = 0; k < t.length; k++) {
      const p = pos + k;
      if (!/[A-Za-z]/.test(t[k])) continue;
      all.push(p);
      if (!ph && !inParen.has(p) && t.length >= 3 && !(k === 0 && t.length > 3)) cand.push(p);
    }
    pos += t.length;
  }
  let pool = cand.length ? cand : all.slice(all.length > 1 ? 1 : 0);
  let n = Math.max(1, Math.round(pool.length * 0.45));
  if (all.length >= 2) n = Math.min(n, all.length - 1);
  const hidden = new Set(shuffle(pool).slice(0, n));
  const html = target.split(/(\s+)/).filter(Boolean).reduce((acc, t) => {
    if (/^\s+$/.test(t)) { acc.h += '<span class="sp"></span>'; acc.p += t.length; return acc; }
    acc.h += '<span class="tk">' + [...t].map((c, k) => hidden.has(acc.p + k)
      ? `<input class="cell" data-p="${acc.p + k}" maxlength="1" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="빈칸">`
      : `<span class="ch">${esc(c)}</span>`).join('') + '</span>';
    acc.p += t.length; return acc;
  }, { h: '', p: 0 }).h;
  let done = false; const tok = ses;
  stage.innerHTML = `<div class="card">${head(w, false)}<div class="qlabel">빈칸에 빠진 알파벳을 채우세요</div>
    <div class="qword ko">${esc(w.mean)}</div><div class="spell" id="sp">${html}</div></div>
    <div class="actions" id="ab"><button class="primary" data-x="check">확인 (Enter)</button><button class="ghost" data-x="skip">모르겠어요</button></div><div id="fb"></div>`;
  const cells = $$('#sp .cell');
  const go = () => { if (ses === tok && done !== 'gone') { done = 'gone'; advance(); } };
  const right = c => c.value.toLowerCase() === target[+c.dataset.p].toLowerCase();
  const end = ok => {
    if (done) return; done = true;
    cells.forEach(c => { c.disabled = true; c.classList.add(right(c) ? 'ok' : 'no'); if (!right(c)) c.value = target[+c.dataset.p]; });
    record(w, ok); $('#ab').hidden = true;
    const shown = [...target].map((c, i) => hidden.has(i) ? `<mark>${esc(c)}</mark>` : esc(c)).join('');
    $('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'no'}">${ok ? '정답!' : '정답은'} <span class="en">${shown}</span> · ${esc(w.mean)}${w.ex ? `<div class="qex">${esc(w.ex)}</div>` : ''}</div>
      <div class="actions"><button class="primary" id="nx">다음 (Enter)</button></div>`;
    $('#nx').onclick = go; autoSay(sp(w));
    if (ok) setTimeout(go, 1300);
  };
  const check = () => {
    const empty = cells.find(c => !c.value);
    if (empty) { empty.focus(); toast('빈칸을 모두 채워 주세요.'); return; }
    end(cells.every(right));
  };
  cells.forEach((c, i) => {
    c.addEventListener('input', () => {
      c.value = c.value.replace(/[^A-Za-z'-]/g, '').slice(-1);
      if (c.value && cells[i + 1]) cells[i + 1].focus();
      if (cells.every(x => x.value) && cells.every(right)) end(true);
    });
    c.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); check(); }
      else if (e.key === 'Backspace' && !c.value && cells[i - 1]) { e.preventDefault(); cells[i - 1].value = ''; cells[i - 1].focus(); }
      else if (e.key === 'ArrowLeft' && cells[i - 1]) cells[i - 1].focus();
      else if (e.key === 'ArrowRight' && cells[i + 1]) cells[i + 1].focus();
    });
    c.addEventListener('focus', () => c.select());
  });
  $('#ab').addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b || done) return; b.dataset.x === 'skip' ? end(false) : check(); });
  keyH = e => { if (e.key === 'Enter' && done === true) { e.preventDefault(); go(); } };
  setTimeout(() => cells[0] && cells[0].focus(), 40);
};

/* 뜻 쓰기: 영어를 보고 뜻을 직접 입력, 애매하면 스스로 채점 */
const kn = s => String(s).replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[~\s.,'"·…!?\-]/g, '').toLowerCase();
function meaningMatch(v, mean) {
  const x = kn(v); if (!x) return false;
  const parts = [...mean.split(/[,;/·\n]|\d+\./), mean].map(kn).filter(Boolean);
  return parts.some(p => p === x || (x.length >= 2 && ((p.includes(x) && x.length >= p.length * 0.6) || (x.includes(p) && p.length >= 2))));
}
R.meaning = w => {
  stage.innerHTML = `<div class="card">${head(w)}<div class="qlabel">이 ${isPhrase(w) ? '표현' : '단어'}의 뜻을 쓰세요</div><div class="qword">${esc(w.word)}</div></div>
    <form class="answer-in" id="af"><input id="ai" class="ko-in" autocomplete="off" placeholder="뜻을 한국어로 입력"><button class="primary">확인</button></form>
    <div class="actions" id="ab"><button class="ghost" data-x="skip">모르겠어요</button></div><div id="fb"></div>`;
  const inp = $('#ai'); let state = 'ask'; const tok = ses;
  const go = () => { if (ses === tok && state !== 'gone') { state = 'gone'; advance(); } };
  const end = (ok, v) => {
    if (state === 'done' || state === 'gone') return; state = 'done';
    record(w, ok);
    $('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'no'}">${ok ? '정답!' : '정답은'} <span class="en">${esc(w.word)}</span> · ${esc(w.mean)}
      ${v && !ok ? `<div>내 답: ${esc(v)}</div>` : ''}${w.ex ? `<div class="qex">${esc(w.ex)}</div>` : ''}</div>
      <div class="actions"><button class="primary" id="nx">다음 (Enter)</button></div>`;
    $('#nx').onclick = go;
    if (ok) setTimeout(go, 1300);
  };
  const judge = v => {
    state = 'judge';
    $('#fb').innerHTML = `<div class="feedback">정답 뜻: <b>${esc(w.mean)}</b><div>내 답: ${esc(v)}</div><div class="hint">비슷한 뜻이면 맞은 걸로 해 주세요.</div></div>
      <div class="actions"><button class="primary btn-know" id="jy">맞았어요 (1)</button><button class="primary btn-dont" id="jn">틀렸어요 (2)</button></div>`;
    $('#jy').onclick = () => end(true, v); $('#jn').onclick = () => end(false, v);
  };
  $('#af').addEventListener('submit', e => {
    e.preventDefault(); if (state !== 'ask') return;
    const v = inp.value.trim(); if (!v) return inp.focus();
    inp.disabled = true; $('#af button').disabled = true; $('#ab').hidden = true;
    meaningMatch(v, w.mean) ? end(true, v) : judge(v);
  });
  $('#ab').addEventListener('click', e => { if (e.target.closest('[data-x=skip]') && state === 'ask') { inp.disabled = true; $('#ab').hidden = true; end(false, ''); } });
  keyH = e => {
    if (state === 'judge' && e.key === '1') end(true, inp.value.trim());
    else if (state === 'judge' && e.key === '2') end(false, inp.value.trim());
    else if (state === 'done' && e.key === 'Enter') { e.preventDefault(); go(); }
  };
  autoSay(sp(w));
  setTimeout(() => inp.focus(), 40);
};

R.match = () => {
  const n = ses.items.length - ses.i, size = n <= 7 ? n : 6;
  const words = ses.items.slice(ses.i, ses.i + size);
  const left = shuffle(words), right = shuffle(words);
  const missed = new Set(); let sel = null, left2 = words.length, mistakes = 0; const tok = ses;
  $('#pl-count').textContent = `${ses.i + 1}–${ses.i + size} / ${ses.items.length}`;
  stage.innerHTML = `<p class="sub" style="text-align:center">단어와 뜻을 차례로 눌러 짝을 지으세요 · 실수 <b id="mm">0</b>번</p>
    <div class="match"><div class="col">${left.map(w => `<button class="mt en" data-side="L" data-id="${esc(w.id)}">${esc(w.word)}</button>`).join('')}</div>
    <div class="col">${right.map(w => `<button class="mt" data-side="R" data-id="${esc(w.id)}">${esc(w.mean)}</button>`).join('')}</div></div>`;
  const byId = id => words.find(w => w.id === id);
  stage.querySelector('.match').addEventListener('click', e => {
    const b = e.target.closest('.mt'); if (!b || b.classList.contains('done') || ses !== tok) return;
    if (!sel || sel.dataset.side === b.dataset.side) { if (sel) sel.classList.remove('sel'); sel = b; b.classList.add('sel'); if (b.dataset.side === 'L') autoSay(sp(byId(b.dataset.id))); return; }
    const L = sel.dataset.side === 'L' ? sel : b, Rb = sel.dataset.side === 'L' ? b : sel;
    const lw = byId(L.dataset.id), rw = byId(Rb.dataset.id);
    sel.classList.remove('sel'); sel = null;
    if (lw.id === rw.id || norm(lw.mean) === norm(rw.mean)) {
      L.classList.add('done'); Rb.classList.add('done'); left2--;
      if (!left2) setTimeout(() => {
        if (ses !== tok) return;
        words.forEach(w => record(w, !missed.has(w.id)));
        ses.i += words.length; next();
      }, 350);
    } else {
      missed.add(lw.id); mistakes++; $('#mm').textContent = mistakes;
      [L, Rb].forEach(x => { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); });
    }
  });
};

/* ---------- result ---------- */
function finish() {
  const res = ses.res, okN = res.filter(r => r.ok).length;
  const wrong = [...new Map(res.filter(r => !r.ok).map(r => [r.w.id, r.w])).values()];
  const pct = res.length ? Math.round(okN / res.length * 100) : 0;
  const prev = { mode: ses.mode, dir: ses.dir, items: ses.items };
  keyH = null; ses = null;
  $('#pl-fill').style.width = '100%';
  $('#pl-count').textContent = '끝!';
  stage.innerHTML = `<div class="card result"><h1>${pct >= 90 ? '완벽해요!' : pct >= 70 ? '잘했어요!' : pct >= 40 ? '조금만 더!' : '틀린 단어를 다시 봐요'}</h1>
    <div class="score">${pct}<small>%</small></div><p class="sub" style="text-align:center;margin-top:8px">${res.length}문제 중 ${okN}개 정답</p>
    ${wrong.length ? `<div class="tablewrap" style="text-align:left;margin-top:14px"><table class="words"><thead><tr><th>틀린 단어</th><th>뜻</th></tr></thead><tbody>${wrong.map(w => `<tr><td class="w">${esc(w.word)}</td><td>${esc(w.mean)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    </div>
    <div class="actions">
      ${wrong.length ? '<button class="primary" id="r-wrong">틀린 단어만 다시</button>' : ''}
      <button class="ghost" id="r-again">같은 방법으로 한 번 더</button>
      <button class="ghost" id="r-other">다른 방법으로 학습</button>
      <button class="ghost" id="r-home">홈으로</button>
    </div>`;
  if (wrong.length) $('#r-wrong').onclick = () => start(prev.mode, wrong, prev.dir);
  $('#r-again').onclick = () => start(prev.mode, prev.items, prev.dir);
  $('#r-other').onclick = () => show('study');
  $('#r-home').onclick = () => show('home');
}

/* ---------- words management ---------- */
function deckOptions(sel, extra = '') {
  sel.innerHTML = S.decks.map(d => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('') + extra;
}
function renderWords() {
  if (!S.decks.some(d => d.id === wDeck)) wDeck = S.decks[0].id;
  deckOptions($('#w-deck')); $('#w-deck').value = wDeck;
  drawTable();
}
function drawTable() {
  const q = norm($('#w-search').value || ''), sort = $('#w-sort').value;
  let ws = S.words.filter(w => w.deck === wDeck);
  const total = ws.length;
  if (q) ws = ws.filter(w => norm(w.word).includes(q) || w.mean.toLowerCase().includes(q) || norm(w.ex).includes(q));
  const cmp = { new: (a, b) => b.added - a.added, az: (a, b) => a.word.localeCompare(b.word), wrong: (a, b) => b.ng - a.ng || a.ok - b.ok, box: (a, b) => b.box - a.box }[sort];
  ws.sort(cmp);
  const all = S.words.filter(w => w.deck === wDeck);
  $('#w-info').textContent = `단어 ${total}개 · 외움 ${all.filter(w => w.box >= 5).length}개 · 복습할 단어 ${all.filter(isDue).length}개${q ? ` · 검색 결과 ${ws.length}개` : ''}`;
  const LIM = 300, shown = ws.slice(0, LIM);
  $('#w-table').innerHTML = total ? `<thead><tr><th></th><th>단어</th><th>뜻</th><th>예문</th><th>외운 정도</th><th>맞음/틀림</th><th></th></tr></thead><tbody>${shown.map(w => `<tr>
      <td data-l="별표"><button class="rowbtn ${w.star ? 'on' : ''}" data-wa="star" data-id="${esc(w.id)}" aria-label="별표">★</button></td>
      <td class="w" data-l="단어">${esc(w.word)}</td><td data-l="뜻">${esc(w.mean)}</td><td class="ex" data-l="예문">${esc(w.ex)}</td>
      <td data-l="외운 정도"><span class="lv" title="${esc(BOX_NAMES[w.box])}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= w.box ? 'f' : ''}"></i>`).join('')}</span></td>
      <td class="n" data-l="맞음/틀림">${w.ok} / ${w.ng}</td>
      <td data-l="" style="white-space:nowrap"><button class="rowbtn" data-wa="say" data-id="${esc(w.id)}">발음</button><button class="rowbtn" data-wa="edit" data-id="${esc(w.id)}">편집</button><button class="rowbtn" data-wa="del" data-id="${esc(w.id)}">삭제</button></td></tr>`).join('')}</tbody>`
    : `<tbody><tr><td class="empty">이 단어장은 비어 있어요. 위에서 직접 입력하거나 <button class="ghost" data-act="go-import">엑셀로 가져오기</button></td></tr></tbody>`;
  if (ws.length > LIM) $('#w-table').insertAdjacentHTML('beforeend', `<tbody><tr><td colspan="7" class="empty">처음 ${LIM}개만 보여요. 검색으로 찾아보세요.</td></tr></tbody>`);
}
$('#w-deck').addEventListener('change', e => { wDeck = e.target.value; drawTable(); });
$('#w-search').addEventListener('input', drawTable);
$('#w-sort').addEventListener('change', drawTable);
$('#addform').addEventListener('submit', e => {
  e.preventDefault();
  const word = $('#a-word').value.trim(), mean = $('#a-mean').value.trim(), ex = $('#a-ex').value.trim();
  if (!word || !mean) return;
  if (S.words.some(w => w.deck === wDeck && norm(w.word) === norm(word))) { toast(`"${word}"은(는) 이미 이 단어장에 있어요.`); return; }
  S.words.push(newWord(wDeck, word, mean, ex)); save();
  $('#a-word').value = $('#a-mean').value = $('#a-ex').value = '';
  $('#a-word').focus(); $('#w-sort').value = 'new'; drawTable(); toast(`"${word}" 추가!`);
});
$('#w-table').addEventListener('click', async e => {
  const b = e.target.closest('[data-wa]'); if (!b) return;
  const w = S.words.find(x => x.id === b.dataset.id); if (!w) return;
  const a = b.dataset.wa;
  if (a === 'say') say(sp(w));
  else if (a === 'star') { w.star = !w.star; save(); b.classList.toggle('on', w.star); }
  else if (a === 'del') { if (await ask('단어 삭제', `"${w.word}"을(를) 삭제할까요? 학습 기록도 함께 지워져요.`, '삭제', true)) { S.words = S.words.filter(x => x !== w); save(); drawTable(); } }
  else if (a === 'edit') {
    const r = await dialog(`<form><h2>단어 편집</h2>
      <label>영어 단어<input name="word" value="${esc(w.word)}" required autocomplete="off"></label>
      <label>뜻<input name="mean" value="${esc(w.mean)}" required autocomplete="off"></label>
      <label>예문<input name="ex" value="${esc(w.ex)}" autocomplete="off"></label>
      <label>단어장<select name="deck">${S.decks.map(d => `<option value="${esc(d.id)}" ${d.id === w.deck ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" name="reset"> 학습 기록 초기화 (새 단어로)</label>
      <div class="actions"><button type="button" class="ghost" data-m="x">취소</button><button class="primary">저장</button></div></form>`,
      s => Object.fromEntries([...s.querySelectorAll('[name]')].map(i => [i.name, i.type === 'checkbox' ? i.checked : i.value.trim()])));
    if (!r || !r.word || !r.mean) return;
    Object.assign(w, { word: r.word, mean: r.mean, ex: r.ex, deck: r.deck });
    if (r.reset) Object.assign(w, { box: 0, due: 0, ok: 0, ng: 0, seen: 0 });
    save(); drawTable(); toast('저장했어요.');
  }
});
$('#w-newdeck').addEventListener('click', async () => {
  const name = await promptBox('새 단어장 이름'); if (!name) return;
  const d = { id: uid(), name }; S.decks.push(d); wDeck = d.id; save(); renderWords();
});
$('#w-renamedeck').addEventListener('click', async () => {
  const d = S.decks.find(x => x.id === wDeck); const name = await promptBox('단어장 이름 변경', d.name); if (!name) return;
  d.name = name; save(); renderWords();
});
$('#w-deldeck').addEventListener('click', async () => {
  const d = S.decks.find(x => x.id === wDeck); const n = S.words.filter(w => w.deck === d.id).length;
  if (!await ask('단어장 삭제', `"${d.name}" 단어장과 단어 ${n}개를 모두 삭제할까요? 되돌릴 수 없어요.`, '삭제', true)) return;
  S.decks = S.decks.filter(x => x !== d); S.words = S.words.filter(w => w.deck !== d.id); fix(S); save(); renderWords();
});
const csvCell = v => /[",\n\r]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
$('#w-export').addEventListener('click', () => {
  const ws = S.words.filter(w => w.deck === wDeck);
  const csv = [['단어', '뜻', '예문', '단계', '맞음', '틀림'], ...ws.map(w => [w.word, w.mean, w.ex, w.box, w.ok, w.ng])].map(r => r.map(csvCell).join(',')).join('\r\n');
  textModal('CSV 내보내기', csv, deckName(wDeck) + '.csv', '엑셀이나 구글 시트에 그대로 붙여넣거나 파일로 저장할 수 있어요.');
});

/* ---------- import ---------- */
let imp = [];
function renderImport() {
  const cur = $('#i-deck').value;
  deckOptions($('#i-deck'), '<option value="__new">+ 새 단어장 만들기</option>');
  if (cur && [...$('#i-deck').options].some(o => o.value === cur)) $('#i-deck').value = cur;
  $('#i-newname').hidden = $('#i-deck').value !== '__new';
  drawPreview();
}
function drawPreview() {
  $('#i-count').textContent = imp.length + '개';
  $('#i-go').disabled = !imp.length;
  $('#i-preview').innerHTML = imp.length
    ? `<thead><tr><th>단어</th><th>뜻</th><th>예문</th></tr></thead><tbody>${imp.slice(0, 200).map(r => `<tr><td class="w">${esc(r.word)}</td><td>${esc(r.mean)}</td><td class="ex">${esc(r.ex)}</td></tr>`).join('')}${imp.length > 200 ? `<tr><td colspan="3" class="empty">…외 ${imp.length - 200}개</td></tr>` : ''}</tbody>`
    : '<tbody><tr><td class="empty">파일을 올리거나 단어를 붙여넣으면 여기에 미리 보여요.</td></tr></tbody>';
}
function rowsToEntries(rows) {
  let out = [];
  for (const r of rows) {
    const c = (r || []).map(x => String(x ?? '').trim());
    while (c.length && !c[0]) c.shift();
    if (/^\d+[.)]?$/.test(c[0] || '') && c[1] && c[2]) c.shift();
    let [word, mean, ex = ''] = c;
    if (!word || !mean) continue;
    if (!out.length && (/^(단어|영어|영단어|word|words|english|vocab(ulary)?|term)$/i.test(word) || /^(뜻|의미|해석|meaning|definition|korean|한국어)$/i.test(mean))) continue;
    out.push({ word, mean, ex });
  }
  const swapped = out.filter(e => /[가-힣]/.test(e.word) && /^[A-Za-z]/.test(e.mean)).length;
  if (out.length && swapped > out.length / 2) out = out.map(e => ({ word: e.mean, mean: e.word, ex: e.ex }));
  return out;
}
const isSentence = s => /[A-Za-z]/.test(s) && !/[가-힣]/.test(s) && s.trim().split(/\s+/).length >= 3;
function parseLine(line) {
  line = line.trim().replace(/^\d+[.)]\s+/, '');
  if (!line) return null;
  let parts;
  if (line.includes('\t')) parts = line.split('\t');
  else if (/\s[-–—]\s/.test(line)) parts = line.split(/\s[-–—]\s/);
  else if (line.includes('|')) parts = line.split('|');
  else if (line.includes(';')) parts = line.split(';');
  else if (line.includes(',')) parts = line.split(',');
  else if (line.includes(':')) { const i = line.indexOf(':'); parts = [line.slice(0, i), line.slice(i + 1)]; }
  else { const m = line.match(/^([A-Za-z~(][^가-힣]*?)\s+([~(\[]?[가-힣].*)$/); if (!m) return null; parts = [m[1], m[2]]; }
  parts = parts.map(s => s.trim());
  const word = parts[0], rest = parts.slice(1).filter(Boolean);
  let ex = '';
  if (rest.length >= 2 && isSentence(rest[rest.length - 1])) ex = rest.pop();
  return [word, rest.join(', '), ex];
}
const parseText = t => rowsToEntries(t.split(/\r?\n/).map(parseLine).filter(Boolean));
function parseCSV(text, d) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"' && !cell) q = true;
    else if (ch === d) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
async function readText(file) {
  const buf = await file.arrayBuffer();
  let t = new TextDecoder('utf-8').decode(buf);
  if (t.includes('�')) { try { t = new TextDecoder('euc-kr').decode(buf); } catch (e) {} }
  return t.replace(/^﻿/, '');
}
let xlsxP = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  const tryLoad = src => new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src;
    s.onload = () => window.XLSX ? res(window.XLSX) : rej(new Error('load'));
    s.onerror = () => { s.remove(); rej(new Error('load')); };
    document.head.appendChild(s);
  });
  return xlsxP || (xlsxP = tryLoad('vendor/xlsx.full.min.js')
    .catch(() => tryLoad('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'))
    .catch(e => { xlsxP = null; throw e; }));
}
async function loadFile(file) {
  const msg = $('#i-msg'), ext = (file.name.split('.').pop() || '').toLowerCase();
  msg.textContent = `"${file.name}" 읽는 중…`;
  try {
    if (ext === 'xlsx' || ext === 'xls' || ext === 'xlsm' || ext === 'ods') {
      const X = await loadXLSX();
      const wb = X.read(await file.arrayBuffer(), { type: 'array' });
      imp = [];
      for (const name of wb.SheetNames) { imp = rowsToEntries(X.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: '' })); if (imp.length) break; }
    } else {
      const t = await readText(file);
      if (ext === 'csv' || ext === 'tsv') {
        const first = t.split(/\r?\n/)[0] || '';
        const d = first.includes('\t') ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
        imp = rowsToEntries(parseCSV(t, d));
      } else imp = parseText(t);
    }
    $('#i-text').value = '';
    msg.textContent = imp.length ? `"${file.name}"에서 단어 ${imp.length}개를 찾았어요. 확인하고 등록하세요.` : `"${file.name}"에서 단어를 찾지 못했어요. A열 단어, B열 뜻인지 확인해 주세요.`;
    if (imp.length) { $('#i-deck').value = '__new'; $('#i-newname').hidden = false; $('#i-newname').value = file.name.replace(/\.[^.]+$/, ''); }
  } catch (e) {
    msg.textContent = (ext.startsWith('xls') ? '엑셀 읽기 도구를 불러오지 못했어요. 인터넷 연결을 확인하거나, 엑셀에서 복사해 붙여넣기를 써 주세요.' : '파일을 읽지 못했어요.');
  }
  drawPreview();
}
$('#i-file').addEventListener('change', e => { const f = e.target.files[0]; if (f) loadFile(f); e.target.value = ''; });
const drop = $('#drop');
['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) loadFile(f); });
let pasteT;
$('#i-text').addEventListener('input', () => { clearTimeout(pasteT); pasteT = setTimeout(() => { imp = parseText($('#i-text').value); $('#i-msg').textContent = ''; drawPreview(); }, 200); });
$('#i-deck').addEventListener('change', e => { $('#i-newname').hidden = e.target.value !== '__new'; if (e.target.value === '__new') $('#i-newname').focus(); });
$('#i-sample').addEventListener('click', () => {
  openModal(`<h2>엑셀 양식</h2><p class="sub">첫 번째 시트의 A열에 영어 단어, B열에 뜻, C열에 예문을 적으면 돼요. 제목 줄은 있어도 없어도 괜찮아요.</p>
    <div class="tablewrap"><table class="words"><thead><tr><th></th><th>A</th><th>B</th><th>C</th></tr></thead><tbody>
    <tr><td>1</td><td>단어</td><td>뜻</td><td>예문</td></tr><tr><td>2</td><td class="w">apple</td><td>사과</td><td class="ex">I eat an apple every day.</td></tr>
    <tr><td>3</td><td class="w">brave</td><td>용감한</td><td class="ex">The brave girl saved the cat.</td></tr></tbody></table></div>
    <div class="actions"><button class="ghost" data-m="x">닫기</button><button class="primary" id="fill-sample">예시 붙여넣어 보기</button></div>`);
  $('#fill-sample').onclick = () => {
    $('#i-text').value = 'apple\t사과\tI eat an apple every day.\nbrave\t용감한\tThe brave girl saved the cat.\ncomfortable, 편안한, This sofa is very comfortable.\ndecide - 결정하다\nexplore: 탐험하다';
    $('#i-text').dispatchEvent(new Event('input')); closeModal();
  };
});
$('#i-go').addEventListener('click', () => {
  let deck = $('#i-deck').value;
  if (deck === '__new') {
    const name = $('#i-newname').value.trim() || ('단어장 ' + (S.decks.length + 1));
    const d = { id: uid(), name }; S.decks.push(d); deck = d.id;
  }
  const dedup = $('#i-dedup').checked;
  const have = new Set(S.words.filter(w => w.deck === deck).map(w => norm(w.word)));
  let added = 0, skipped = 0; const t = Date.now();
  imp.forEach((r, i) => {
    const k = norm(r.word);
    if (dedup && have.has(k)) { skipped++; return; }
    have.add(k); S.words.push({ ...newWord(deck, r.word, r.mean, r.ex), added: t + i }); added++;
  });
  save(); imp = []; $('#i-text').value = '';
  renderImport(); $('#i-deck').value = deck; $('#i-newname').hidden = true;
  $('#i-msg').innerHTML = `"${esc(deckName(deck))}"에 ${added}개 등록했어요${skipped ? ` (중복 ${skipped}개 건너뜀)` : ''}. <button class="ghost" data-act="study-deck" data-deck="${esc(deck)}">바로 학습하기</button>`;
});

/* ---------- backup ---------- */
$('#b-copy').addEventListener('click', () => {
  const t = JSON.stringify(S);
  try { navigator.clipboard.writeText(t).then(() => toast('백업 코드를 복사했어요. 메모장 등에 붙여넣어 보관하세요.'), () => textModal('백업 코드', t, 'voca-backup.json')); }
  catch (e) { textModal('백업 코드', t, 'voca-backup.json'); }
});
$('#b-file').addEventListener('click', () => textModal('백업', JSON.stringify(S), `voca-backup-${dayKey()}.json`, '파일로 저장하거나 복사해서 보관하세요.'));
$('#b-restore').addEventListener('click', async () => {
  const ta = $('#b-text');
  if (ta.hidden || !ta.value.trim()) { ta.hidden = false; ta.focus(); toast('백업 코드를 붙여넣고 한 번 더 누르세요.'); return; }
  let d; try { d = JSON.parse(ta.value.trim().replace(/^﻿/, '')); } catch (e) { toast('백업 코드가 올바르지 않아요.'); return; }
  if (!d || !Array.isArray(d.words) || !Array.isArray(d.decks)) { toast('백업 코드가 올바르지 않아요.'); return; }
  if (!await ask('백업 복원', `지금 있는 단어를 모두 지우고 백업(단어 ${d.words.length}개)으로 바꿀까요?`, '복원', true)) return;
  S = d; fix(S); save(); ta.value = ''; ta.hidden = true; toast('복원했어요.'); show('home');
});

show('home');
}
