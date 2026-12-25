// 용어 직접 쓰기 화면. 진도·복습 일정·오늘 목표는 바꾸지 않고, 쓰기 기록만 따로 저장한다.
import pairsJson from '../../data/pairs.json';
import termsJson from '../../data/terms.json';
import { concepts } from '../lib/data';
import { today } from '../lib/dates';
import type { State } from '../lib/types';
import { loadPairLog, savePairLog } from '../lib/cloud';
import { esc } from '../lib/glossary';
import { shuffle } from '../lib/study';
import { buildPairs, chosung, isCorrect, mergePairLog, openPairs, pickPairs, recordPair, todayConcepts, type CuratedPair, type PairLog, type Side } from '../lib/pairs';

const PAIRS = buildPairs(concepts, termsJson as Record<string, Side[]>, pairsJson as CuratedPair[]);
const KEY = 'bdq-pairs-v1';
const MARK = 'ⓐⓑⓒⓓⓔⓕ';
let cloudOn = false;

const readLog = (): PairLog => {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? 'null') as PairLog) ?? {}; } catch { return {}; }
};
let log = readLog();
const persist = () => {
  try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* 무시 */ }
  if (cloudOn) void savePairLog(log);
};

/** 웹페이지에서 계정에 저장된 짝 기록을 받아 합친다. 못 읽으면 이 기기에만 저장 */
export async function syncPairLog(): Promise<void> {
  const remote = await loadPairLog();
  if (remote === null) return;
  log = mergePairLog(log, remote);
  cloudOn = true;
  persist();
}
export const resetPairLog = () => { log = {}; persist(); };
export const openPairCount = (seen: Record<string, 1>) => openPairs(PAIRS, seen).length;

/** only를 주면 그 개념들의 카드 문제만 (방금 공부한 용어) */
export function startPairs(app: HTMLElement, st: State, onAnswer: () => void, home: () => void, only?: string[]) {
  const open = openPairs(PAIRS, st.seen).filter(p => !only || only.includes(p.id));
  const queue = pickPairs(open, log, Math.random, todayConcepts(concepts, st, today()));
  const total = queue.length;
  const retried = new Set<string>();
  let i = 0, right = 0;

  const top = () => `<div class="prog"><i style="width:${Math.round((i * 100) / queue.length)}%"></i></div>
   <div style="display:flex;justify-content:space-between;margin-top:6px" class="note"><button id="pHome" class="link" style="min-height:32px">← 홈</button><span>${i + 1} / ${queue.length}</span></div>`;
  const on = (id: string, f: () => void) => { app.querySelector<HTMLElement>('#' + id)!.onclick = f; };

  function ask() {
    if (i >= queue.length) return finish();
    const p = queue[i];
    const sides = shuffle(p.sides, Math.random);
    app.innerHTML = top() + `<section class="card"><div class="tag">용어 직접 쓰기 · 설명을 보고 용어를 쓰세요</div>
      <form id="pf" autocomplete="off">${sides.map((s, n) => `<div class="row pr"><p class="pt"><b class="tm">${MARK[n]}</b> ${esc(s.desc)}</p>
        <input id="in${n}" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="용어 입력" aria-label="${MARK[n]} 용어">
        <button type="button" class="link" data-h="${n}">초성 힌트</button><div id="r${n}" aria-live="polite"></div></div>`).join('')}
        <button class="btn main wide" id="pGo" type="submit">정답 확인</button></form><div id="pd"></div></section>`;
    on('pHome', home);
    const input = (n: number) => app.querySelector<HTMLInputElement>('#in' + n)!;
    app.querySelectorAll<HTMLButtonElement>('[data-h]').forEach(b => (b.onclick = () => {
      b.textContent = '힌트: ' + chosung(sides[+b.dataset.h!].answer);
    }));
    input(0).focus();
    app.querySelector<HTMLFormElement>('#pf')!.onsubmit = e => {
      e.preventDefault();
      // Enter: 아래에 빈 칸이 남아 있으면 채점하지 않고 그 칸으로
      const cur = sides.findIndex((_, n) => input(n) === document.activeElement);
      const empty = sides.findIndex((_, n) => n > cur && !input(n).value.trim());
      if (cur >= 0 && empty >= 0) return input(empty).focus();
      grade();
    };

    function grade() {
      const ok = sides.map((s, n) => isCorrect(input(n).value, s));
      app.querySelector('#pGo')!.remove();
      app.querySelectorAll('[data-h]').forEach(b => b.remove());
      sides.forEach((s, n) => {
        input(n).readOnly = true;
        const r = app.querySelector<HTMLElement>('#r' + n)!;
        r.innerHTML = ok[n] ? `<div class="fb">맞았어요 · ${esc(s.answer)}</div>`
          : `<div class="fb no">정답: <b>${esc(s.answer)}</b><button type="button" class="link" data-o="${n}" style="margin-left:10px">맞음으로 처리</button></div>`;
      });
      app.querySelectorAll<HTMLButtonElement>('[data-o]').forEach(b => (b.onclick = () => {
        const n = +b.dataset.o!;
        ok[n] = true;
        app.querySelector('#r' + n)!.innerHTML = `<div class="fb">맞음 처리 · ${esc(sides[n].answer)}</div>`;
      }));
      app.querySelector('#pd')!.innerHTML = `<div class="quote"><b>${p.note.label}</b> · ${esc(p.note.text)}</div>
        <button class="btn main wide" id="pNext" style="margin-top:12px">다음 →</button>`;
      on('pNext', () => {
        const good = ok.every(Boolean);
        if (!retried.has(p.id)) {
          log = recordPair(log, p.id, good); // 첫 시도만 기록
          persist();
          if (good) right++;
          else { retried.add(p.id); queue.push(p); } // 틀린 것은 이번에 한 번 더
        }
        onAnswer();
        i++;
        ask();
      });
    }
  }

  function finish() {
    app.innerHTML = `<section class="card" style="text-align:center;margin-top:24px"><div class="note">용어 직접 쓰기 결과</div>
      <div class="big" style="font-size:56px;margin:8px 0">${right}/${total}</div><p>처음에 용어를 모두 맞힌 문제</p>
      <p class="note">틀린 것은 다음에 먼저 나옵니다. 하루 목표 문제 수에는 들어가지 않아요.</p></section>
      <button class="btn main wide" id="pH">홈으로</button>`;
    on('pH', home);
  }
  ask();
}
