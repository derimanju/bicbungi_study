// 화면 — prototype/index.html과 같은 동작. 규칙은 src/lib의 순수 함수에 있다.
import { concepts, glossary, plan, PLAN_END, subjects } from '../lib/data';
import { diffDays, isWeekend, today } from '../lib/dates';
import { calendar, currentWeek, GOAL_NEW, GOAL_Q, isDayComplete, newLeftToday, streak } from '../lib/goal';
import { esc, linkTerms, termRegex } from '../lib/glossary';
import { openPairCount, resetPairLog, startPairs, syncPairLog } from './pairs';
import { toLines } from '../lib/layout';
import { figure } from '../lib/figures';
import { isIdle, newSession, recordEvent, type RecEvent, type StudySession } from '../lib/session';
import { allQuestionIds, applyAnswer, dueIds, nextInterval, scheduleTomorrow, weakIds } from '../lib/srs';
import { loadState, saveSession, saveState, SESSIONS_KEY } from '../lib/storage';
import { hasRuntime, loadProgress, saveProgress, syncSessions } from '../lib/cloud';
import { mergeState, sameState } from '../lib/merge';
import { freshConcepts, unseenCount, isFailRisk, newConceptItems, practiceItems, shuffle, subjectStat, type Item } from '../lib/study';
import { emptyState, type Concept, type DayLog, type OxQuestion, type State } from '../lib/types';

type Mode = 'new' | 'rev' | 'weak' | 'prac';
interface Ses { m: Mode; items: Item[]; i: number; ok: number; tot: number; ans: boolean }

const C = concepts;
const CI: Record<string, Concept> = Object.fromEntries(C.map(c => [c.id, c]));
const QI: Record<string, { q: OxQuestion; c: Concept }> = Object.fromEntries(
  C.flatMap(c => c.questions.map(q => [q.id, { q, c }])),
);
const QIDS = allQuestionIds(C);
const SUBJ = Object.fromEntries(subjects.map(s => [s.id, s]));
const G = Object.fromEntries(glossary.map(g => [g.term, g.meaning]));
const RE = termRegex(glossary);
const lk = (s: string) => linkTerms(s, RE);

let st: State = loadState(C);
let ses: Ses | null = null;
let app: HTMLElement;

// 클라우드 진도: 웹페이지에서는 저장된 진도를 먼저 받아 합친 뒤에 공부를 시작한다
let cloud: 'wait' | 'on' | 'off' = hasRuntime() ? 'wait' : 'off';
const save = () => {
  saveState(st);
  if (cloud === 'on') saveProgress(st);
};
const due = () => dueIds(st, QIDS, today());
const weak = () => weakIds(st, QIDS);
const fresh = () => freshConcepts(C, st, newLeftToday(st.log[today()]));
const anyUnseen = () => freshConcepts(C, st, 1).length > 0;
const lg = (d = today()): DayLog => st.log[d] ?? (st.log[d] = { n: 0, q: 0, done: 0 });
const subjShort = (id: number | undefined) => (id != null && SUBJ[id] ? SUBJ[id].name.split(' ')[0] : '기타');
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

const head = `<header class="top"><div><h1 style="font-size:30px">빅분기 필기<br>개념카드 <span style="color:var(--red)">+ OX</span></h1></div></header>`;

function evalToday() {
  const t = today(), l = lg(t);
  if (!l.done && isDayComplete({ log: l, date: t, dueCount: due().length, freshCount: unseenCount(C, st) })) {
    l.done = 1;
    save();
  }
}

// ── 홈 ──────────────────────────────────────────────
function home() {
  ses = null;
  evalToday();
  const nf = fresh(), dq = due(), wk = weak();
  const seen = Object.keys(st.seen).filter(id => CI[id]).length;
  app.innerHTML = head + `
  <div style="display:flex;gap:24px;align-items:end;margin-top:18px">
   <div><div class="big">${seen}<span style="font-size:24px;color:var(--mute)">/${C.length}</span></div><div class="note">배운 개념</div></div>
   <div><div class="big" style="color:var(--red)">${dq.length}</div><div class="note">오늘 복습할 문제</div></div>
  </div>
  ${planHTML()}
  ${calHTML()}
  ${cloud === 'wait' ? '<p class="note" id="cloudNote" style="margin:22px 0 0">저장된 진도를 불러오는 중…</p>' : ''}
  <div class="cta">
   <button class="btn main" id="bNew" ${nf.length && cloud !== 'wait' ? '' : 'disabled'}>새 개념 배우기<small>${nf.length ? `${nf[0].week}주차 계획 순서대로 · ${nf.length}개 개념` : anyUnseen() ? `오늘 새 개념 ${GOAL_NEW}개 완료 · 내일 이어서 (문제는 계속 풀 수 있어요)` : '모든 개념을 봤어요'}</small></button>
   <button class="btn" id="bRev" ${dq.length && cloud !== 'wait' ? '' : 'disabled'}>오늘 복습<small>${dq.length ? dq.length + '문제' : '예정된 복습 없음'}</small></button>
   <button class="btn" id="bWeak" ${wk.length && cloud !== 'wait' ? '' : 'disabled'}>약점만 다시 풀기<small>${wk.length ? `약점 ${wk.length}문제` : '아직 약점 문제가 없어요'}</small></button>
   <button class="btn" id="bPair" ${openPairCount(st.seen) && cloud !== 'wait' ? '' : 'disabled'}>용어 직접 쓰기<small>${openPairCount(st.seen) ? '오늘 공부·복습한 개념부터 · 5문제' : '개념을 1개 이상 배우면 열려요'}</small></button>
   <button class="btn" id="bPrac" ${seen && cloud !== 'wait' ? '' : 'disabled'}>무한 연습<small>${seen ? '배운 개념을 새로운 방식으로 · 10문제씩' : '개념을 1개 이상 배우면 열려요'}</small></button>
  </div>
  ${cloud === 'wait' ? '' : seenListHTML()}
  <h2 style="font-size:20px;margin:28px 0 6px">과목별 정답률</h2>
  <p class="note" style="margin:0 0 6px">과목마다 40점 미만이면 과락. 정답률 50% 미만이면 경고합니다.</p>
  ${subjects.map(s => {
    const x = subjectStat(C, s.id, st);
    return `<div class="subj">
    <div><b>${esc(s.name)}</b><div class="note">빈출: ${esc(s.topUnit)} (교재 추정 ${s.topUnitWeightPct}%)</div></div>
    <div style="text-align:right"><div class="pct">${x.pct === null ? '–' : x.pct + '%'}</div>${isFailRisk(x) ? '<div class="risk">과락 위험</div>' : ''}</div>
    <div class="bar"><i style="width:${x.pct || 0}%"></i></div></div>`;
  }).join('')}
  <p class="note" style="margin-top:24px">개념 ${C.length}개, OX ${QIDS.length}문제가 들어 있어요. 카드는 기본 용어 중심이라, 분류·단계 이름은 교재 기준으로 공부하세요. 진도와 공부한 시각은 이 기기에 저장되고, claude.ai 웹페이지에서는 내 계정에도 저장돼요(나만 볼 수 있음).
   <button id="bReset" class="link">진도 초기화</button></p>`;
  $('bNew')!.onclick = () => start('new');
  $('bRev')!.onclick = () => start('rev');
  $('bWeak')!.onclick = () => start('weak');
  $('bPrac')!.onclick = () => start('prac');
  $('bPair')!.onclick = () => writeTerms();
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b => (b.onclick = () => view(b.dataset.view!)));
  const rb = $('bReset')!;
  let armed = false;
  rb.onclick = () => {
    if (!armed) { armed = true; rb.textContent = '한 번 더 누르면 초기화됩니다'; return; }
    st = emptyState();
    saveState(st);
    resetPairLog();
    if (cloud === 'on') saveProgress(st, true);
    home();
  };
}

function calHTML() {
  const t = today();
  const { rows, past, hit } = calendar(plan[0].start, PLAN_END, st.log, t);
  const cls = { done: 'cd', today: 'ct', missed: 'cm', future: '', off: 'co' } as const;
  // 줄 이름: 그 줄 마지막 날(일요일)이 속한 계획 주차
  const body = rows.map(row => `<div class="cw">${currentWeek(plan, row[6].date)?.week ?? ''}주</div>` + row.map(c => {
    const [, m, d] = c.date.split('-').map(Number);
    if (c.state === 'off') return `<div class="cc co"></div>`;
    const pct = Math.round(c.progress * 100);
    const tip = c.state === 'done' ? ' 완료' : pct ? ` ${pct}%` : '';
    return `<div class="cc ${cls[c.state]}" style="--p:${pct}%" title="${m}/${d}${tip}">${d === 1 ? m + '/1' : d}</div>`;
  }).join('')).join('');
  const tl = lg(t), wd = !isWeekend(t);
  const todo = tl.done ? '오늘 목표 완료!'
    : `오늘 목표: 문제 ${Math.min(tl.q, GOAL_Q)}/${GOAL_Q}${wd ? ` · 새 개념 ${Math.min(tl.n, GOAL_NEW)}/${GOAL_NEW}` : ''} · 남은 복습 ${due().length}`;
  return `<section style="margin-top:22px">
   <div style="display:flex;justify-content:space-between;align-items:end;gap:12px">
    <h2 style="font-size:20px">학습 완료 캘린더</h2>
    <div class="note" style="text-align:right">연속 <b style="color:var(--red);font-size:18px">${streak(st.log, t)}</b>일 · 달성 ${hit}/${past}일</div></div>
   <div class="fb ${tl.done ? '' : 'no'}" style="margin:10px 0">${todo}</div>
   <div class="cal"><div></div>${['월', '화', '수', '목', '금', '토', '일'].map(x => `<div class="ch">${x}</div>`).join('')}${body}</div>
   <p class="note" style="margin:8px 0 0">칸이 아래에서부터 차오른 높이 = 그날 목표 달성률. 다 채우면 검정으로 꽉 찹니다.<br>완료 기준 · 매일: 20문제 이상 풀기 + 오늘 복습 모두 풀기 · 평일은 새 개념 3개 추가 (복습이 없으면 무한 연습으로 채우기)</p></section>`;
}

function planHTML() {
  const t = today(), w = currentWeek(plan, t), dd = diffDays(t, PLAN_END);
  const md = (s: string) => { const [, m, d] = s.split('-').map(Number); return `${m}/${d}`; };
  const top = w
    ? `<div class="note">${w.week}주차 / ${plan.length}주 · 개념 완성까지 D-${dd}</div><h2 style="font-size:24px;margin:6px 0">${esc(w.title)}</h2><div>${esc(w.topics)}</div>`
    : `<div class="note">${md(plan[0].start)} 시작 · 개념 완성까지 D-${dd}</div><h2 style="font-size:24px;margin:6px 0">시작 전 워밍업</h2><div>지금 있는 카드로 앱 흐름에 익숙해지기</div>`;
  return `<section class="plan">${top}
   <div class="note" style="margin-top:10px">평일: 새 개념 3개 + 복습 · 주말: 복습만 · 하루 30분</div>
   <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">${plan.length}주 전체 계획 보기</summary>
   ${plan.map(p => `<div class="wk ${w && w.week === p.week ? 'now' : ''}"><span>${p.week}주 ${md(p.start)}</span><span><b>${esc(p.title)}</b><br>${esc(p.topics)}</span></div>`).join('')}
   <div class="note" style="margin-top:8px">2027년 시험일은 아직 미공고. 2월 말 개념 완성을 목표로 잡은 계획입니다.</div></details></section>`;
}

/** 용어 직접 쓰기. only를 주면 방금 공부한 개념만 */
function writeTerms(only?: string[]) {
  ses = null;
  rec({ k: 'start', mode: 'pair' });
  startPairs(app, st, () => rec({ k: 't' }), home, only);
  scrollTo(0, 0);
}

// ── 배운 개념 다시 보기 (읽기만 — 진도·기록은 바뀌지 않음) ──
function seenListHTML() {
  const list = C.filter(c => st.seen[c.id]);
  if (!list.length) return '';
  return `<details class="seen" style="margin-top:18px"><summary style="cursor:pointer;font-weight:700;min-height:44px">배운 개념 다시 보기 (${list.length}) · 📈 = 그래프 있음</summary>
   ${subjects.map(s => {
    const cs = list.filter(c => c.subject === s.id);
    return cs.length ? `<div class="note" style="margin:10px 0 4px">${esc(s.name)}</div>`
      + cs.map(c => `<button class="btn wide" data-view="${c.id}" style="margin-bottom:6px">${esc(c.title)}${figure(c.id) ? ' 📈' : ''}</button>`).join('') : '';
  }).join('')}</details>`;
}

function view(id: string) {
  app.innerHTML = `<button id="bHome" class="link" style="min-height:44px">← 홈</button><section class="card">${conceptHTML(CI[id])}</section>
   <button class="btn main wide" id="bH">홈으로</button>`;
  $('bHome')!.onclick = home;
  $('bH')!.onclick = home;
  scrollTo(0, 0);
}

// ── 학습 세션 ────────────────────────────────────────
function start(m: Mode) {
  let items: Item[];
  if (m === 'new') items = newConceptItems(fresh());
  else if (m === 'prac') items = practiceItems(10, C, glossary, st);
  else items = shuffle(m === 'rev' ? due() : weak(), Math.random).map(id => ({ k: 'q', id }) as Item);
  ses = { m, items, i: 0, ok: 0, tot: 0, ans: false };
  rec({ k: 'start', mode: m });
  step();
}

function bar(s: Ses) {
  return `<div class="prog"><i style="width:${Math.round((s.i * 100) / s.items.length)}%"></i></div>
 <div style="display:flex;justify-content:space-between;margin-top:6px" class="note"><button id="bHome" class="link" style="min-height:32px">← 홈</button><span>${s.i + 1} / ${s.items.length}</span></div>`;
}

/** 설명 한 칸: 문장·항목마다 한 줄, 줄 머리 용어는 굵게 (src/lib/layout.ts) */
function sec(label: string, text: string, title: string) {
  const ls = toLines(text, title).map(l =>
    (l.term ? `<b class="tm">${lk(l.term)}</b>${/[:=]$/.test(l.term) ? ' ' : ''}` : '') + lk(l.body));
  const body = ls.length > 1 ? `<ul class="pts">${ls.map(x => `<li>${x}</li>`).join('')}</ul>` : `<p class="pt">${ls[0] ?? ''}</p>`;
  return `<div class="row"><b>${label}</b>${body}</div>`;
}

function fig(id: string) {
  const f = figure(id);
  return f ? `<figure class="row fig"><b>그림으로 보기</b>${f.svg}<figcaption>${esc(f.cap)}</figcaption></figure>` : '';
}

function conceptHTML(c: Concept) {
  return `<div class="tag">${esc(SUBJ[c.subject].name)} · 개념 카드</div><h2>${esc(c.title)}</h2>
  ${sec('한 줄 정의', c.definition, c.title)}
  ${fig(c.id)}
  ${sec('쉽게 말하면', c.easy, c.title)}
  ${sec('시험 포인트', c.examPoint, c.title)}
  <p class="note" style="margin:10px 0 0">밑줄 친 용어를 누르면 쉬운 풀이가 나와요.</p>`;
}

function next() {
  if (!ses) return;
  ses.ans = false;
  ses.i++;
  step();
}

function step() {
  const s = ses!;
  if (s.i >= s.items.length) return done();
  const it = s.items[s.i];
  if (it.k === 'c') {
    const c = CI[it.id];
    if (!st.seen[c.id]) { st.seen[c.id] = 1; lg().n++; rec({ k: 'c', subject: subjShort(c.subject) }); }
    save();
    app.innerHTML = bar(s) + `<section class="card">${conceptHTML(c)}</section>
     <button class="btn main wide" id="bGo">이해했어요 · 바로 확인하기 →</button>`;
    $('bGo')!.onclick = next;
  } else if (it.k === 'm') {
    const c = it.c ? CI[it.c] : null;
    app.innerHTML = bar(s) + `<section class="card"><div class="tag">${c ? esc(SUBJ[c.subject].name) + ' · ' : ''}${esc(it.lab)}</div>
      <div class="q" style="min-height:0">${esc(it.pr)}</div>${it.txt ? `<div class="quote">${lk(it.txt)}</div>` : ''}
      <div id="mc" style="display:grid;gap:8px;margin-top:14px">${it.ch.map((x, i) => `<button class="btn" data-i="${i}">${esc(x)}</button>`).join('')}</div><div id="fb"></div></section>`;
    document.querySelectorAll<HTMLButtonElement>('#mc button').forEach(b => (b.onclick = () => choose(+b.dataset.i!)));
  } else {
    const { q, c } = QI[it.id];
    app.innerHTML = bar(s) + `<section class="card" id="qc"><div class="tag">${esc(SUBJ[c.subject].name)} · ${esc(c.title)}</div>
      <div class="q">${lk(q.statement)}</div><div id="fb"></div></section>
      <div class="ox" id="ox"><button data-v="1" aria-label="맞다">O</button><button data-v="0" aria-label="틀리다">X</button><button class="idk" data-v="idk">모르겠어요</button></div>
      <p class="note hint">카드를 오른쪽으로 밀면 O, 왼쪽으로 밀면 X</p>`;
    document.querySelectorAll<HTMLButtonElement>('#ox button').forEach(b => (b.onclick = () => answer(b.dataset.v!)));
    swipe($('qc')!);
  }
  const h = $('bHome');
  if (h) h.onclick = home;
}

function swipe(el: HTMLElement) {
  let x0: number | null = null;
  el.addEventListener('pointerdown', e => { x0 = e.clientX; });
  el.addEventListener('pointerup', e => {
    if (x0 === null || !ses || ses.ans) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 70) answer(dx > 0 ? '1' : '0');
  });
}

function answer(v: string) {
  const s = ses!;
  if (s.ans) return;
  const it = s.items[s.i] as { k: 'q'; id: string };
  const { q, c } = QI[it.id];
  const idk = v === 'idk', ok = !idk && (v === '1') === q.answer;
  s.ans = true; s.tot++; if (ok) s.ok++;
  const p = applyAnswer(st.p[q.id], ok, today(), s.m === 'prac');
  st.p[q.id] = p;
  lg().q++;
  save();
  rec({ k: 'q', subject: subjShort(c.subject), ok });
  const lab = ok ? '정답!' : idk ? '괜찮아요, 지금 배우면 됩니다.' : '아쉬워요.';
  $('fb')!.innerHTML = `<div class="fb ${ok ? '' : 'no'}"><b>${lab}</b> 정답은 <b>${q.answer ? 'O' : 'X'}</b><br>${lk(q.explanation)}
   ${s.m === 'prac' ? '' : ok ? `<div class="note" style="margin-top:6px">다음 복습: ${nextInterval(p)}일 뒤</div>` : `<div class="note" style="margin-top:6px">내일 다시 나옵니다.</div>`}</div>
   ${ok ? '' : `<details style="margin-top:12px" ${idk || s.m !== 'new' ? 'open' : ''}><summary style="cursor:pointer;font-weight:700">개념 다시 보기</summary>${conceptHTML(c)}</details>`}`;
  $('ox')!.outerHTML = `<button class="btn main wide" id="bNext">다음 →</button>`;
  const nb = $('bNext')!;
  nb.onclick = next;
  nb.focus();
}

function choose(i: number) {
  const s = ses!;
  if (s.ans) return;
  const it = s.items[s.i] as Extract<Item, { k: 'm' }>;
  const ok = i === it.a;
  s.ans = true; s.tot++; if (ok) s.ok++;
  lg().q++;
  const c = it.c ? CI[it.c] : null;
  rec({ k: 'q', subject: subjShort(c?.subject), ok });
  if (!ok && c) {
    const q0 = c.questions[0].id;
    st.p[q0] = scheduleTomorrow(st.p[q0], today());
  }
  save();
  document.querySelectorAll<HTMLButtonElement>('#mc button').forEach((b, j) => {
    if (j === it.a) b.style.cssText = 'border:3px solid var(--ok)';
    else if (j === i) b.style.cssText = 'border-color:var(--red);opacity:.6';
  });
  $('fb')!.innerHTML = `<div class="fb ${ok ? '' : 'no'}"><b>${ok ? '정답!' : '아쉬워요.'}</b> ${lk(it.e)}</div>${!ok && c ? `<details open style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">개념 다시 보기</summary>${conceptHTML(c)}</details>` : ''}`;
  const nb = document.createElement('button');
  nb.className = 'btn main wide';
  nb.style.marginTop = '12px';
  nb.textContent = '다음 →';
  app.appendChild(nb);
  nb.onclick = next;
  nb.focus();
}

function done() {
  const s = ses!;
  evalToday();
  const r = s.tot ? Math.round((s.ok * 100) / s.tot) : 0;
  // 이번에 푼 개념 (연습 모드는 제외)
  const ids = s.m === 'prac' ? [] : [...new Set(s.items.flatMap(it => (it.k === 'q' ? [QI[it.id].c.id] : [])))];
  app.innerHTML = head + `<section class="card" style="text-align:center">
   <div class="note">이번 학습 결과</div><div class="big" style="font-size:72px;margin:8px 0">${r}%</div>
   <p>${s.tot}문제 중 ${s.ok}문제 정답</p>
   <p class="note">${s.m === 'prac' ? '연습에서 틀린 개념은 내일 복습에 다시 나옵니다.' : '틀린 문제는 내일, 맞힌 문제는 1 → 3 → 7 → 14일 간격으로 다시 나옵니다.'}</p>
   <p class="note">오늘 푼 문제 ${lg().q} / ${GOAL_Q}</p></section>
   ${s.m === 'prac' ? '<button class="btn main wide" id="bMore" style="margin-bottom:10px">10문제 더 풀기</button>' : ''}
   ${ids.length ? '<button class="btn main wide" id="bWrite" style="margin-bottom:10px">방금 공부한 용어 써보기</button>' : ''}
   <button class="btn ${s.m === 'prac' || ids.length ? '' : 'main'} wide" id="bH">홈으로</button>`;
  $('bH')!.onclick = home;
  const bw = $('bWrite');
  if (bw) bw.onclick = () => writeTerms(ids);
  const bm = $('bMore');
  if (bm) bm.onclick = () => start('prac');
}

// ── 용어 풀이 팝업 ───────────────────────────────────
function setupGlossaryPopup() {
  const pop = $('pop')!;
  document.addEventListener('pointerdown', e => {
    if ((e.target as Element).closest('.term')) e.stopPropagation();
  }, true);
  document.addEventListener('click', e => {
    const t = (e.target as Element).closest<HTMLElement>('.term');
    if (t) {
      e.stopPropagation();
      const w = t.dataset.t!;
      pop.innerHTML = `<b>${esc(w)}</b><br>${esc(G[w] ?? '')}<div style="font-size:13px;opacity:.7;margin-top:6px">아무 곳이나 누르면 닫혀요</div>`;
      pop.style.display = 'block';
      return;
    }
    pop.style.display = 'none';
  });
}

// ── 학습 세션 기록 ───────────────────────────────────
function openSession() {
  const { id, data } = newSession(Date.now(), Math.random().toString(36).slice(2, 6));
  return { id, d: data };
}
const R: { id: string; d: StudySession; dirty: boolean; t?: ReturnType<typeof setTimeout> } = { ...openSession(), dirty: true };
function rec(ev: RecEvent) {
  R.d = recordEvent(R.d, ev, Date.now());
  R.dirty = true;
  clearTimeout(R.t);
  R.t = setTimeout(flush, 4000);
}
function flush() {
  clearTimeout(R.t);
  if (!R.dirty) return;
  R.dirty = false;
  saveSession(R.id, R.d);
  void syncSessions(SESSIONS_KEY);
}
function setupSessionRecording() {
  flush();
  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') return flush();
    if (isIdle(R.d, Date.now())) {
      flush();
      Object.assign(R, openSession(), { dirty: true });
      flush();
    }
  });
  addEventListener('pagehide', flush);
}

async function setupCloudProgress() {
  if (cloud !== 'wait') return;
  const timeout = new Promise<null>(r => setTimeout(() => r(null), 8000));
  const remote = await Promise.race([loadProgress(), timeout]);
  if (remote === null) { cloud = 'off'; if (!ses) home(); return; } // 못 읽음 → 이 기기 진도로만
  const merged = remote === 'none' ? st : mergeState(st, remote);
  st = merged;
  saveState(st);
  await Promise.race([syncPairLog(), new Promise(r => setTimeout(r, 4000))]);
  cloud = 'on';
  if (remote === 'none' || !sameState(merged, remote)) saveProgress(st, true);
  if (!ses) home();
}

export function mount(root: HTMLElement) {
  app = root;
  setupGlossaryPopup();
  setupSessionRecording();
  home();
  void setupCloudProgress();
}
