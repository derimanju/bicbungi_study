// 콘텐츠 규칙 검사 (CLAUDE.md "콘텐츠 작성 규칙") — tests/content.test.ts, scripts/check-content.ts에서 사용
import type { Concept, GlossaryEntry } from './types';

/** 전문 용어로 보이는 단어: 이런 꼬리말로 끝나는 한글 단어, 영문 약어 */
const JARGON = /[가-힣]+(?:분포|척도|가설|사건|변수|오류|검정|추출|계수|편차|분산|함수|정리|분석|모형|집단|사분위수|추정)|\b[A-Z][A-Za-z]*[A-Z][A-Za-z0-9]*(?:-[A-Z][A-Za-z0-9]*)*\b/g;

/** 설명 안에서 바로 풀어 준 약어 등, 따로 풀이가 없어도 되는 말 */
export const ALLOW = new Set(['HDFS', 'MapReduce', 'YARN', 'AdaBoost', 'GBM', 'XGBoost', 'ROC', 'AUC', 'H0', 'H1', 'AB']); // AB = 혈액형

const titleParts = (t: string) => t.split(/ vs | · | \(|\)/).map(x => x.trim()).filter(x => x.length > 1);

export interface Issue { id: string; kind: string; detail: string }

export function checkContent(concepts: Concept[], glossary: GlossaryEntry[], weeks = 10): Issue[] {
  const issues: Issue[] = [];
  const byId = new Map(concepts.map(c => [c.id, c]));
  const known = [...glossary.map(g => g.term), ...concepts.flatMap(c => titleParts(c.title))];
  const qids = new Set<string>();
  const knownSet = new Set(known);
  /** 그대로 풀이가 있거나, 풀이 있는 말끼리 이어 붙인 말이면 통과 (예: 이산 + 확률변수) */
  const covered = (w: string): boolean =>
    !w || ALLOW.has(w) || knownSet.has(w) || known.some(k => k.length < w.length && w.endsWith(k) && covered(w.slice(0, -k.length)));

  for (const c of concepts) {
    // 용어 풀이 누락
    const texts = [c.definition, c.easy, c.examPoint, ...c.questions.flatMap(q => [q.statement, q.explanation])];
    const missing = new Set<string>();
    for (const t of texts) for (const w of t.match(JARGON) ?? []) if (!covered(w)) missing.add(w);
    for (const w of missing) issues.push({ id: c.id, kind: '용어 풀이 없음', detail: w });

    // OX: 최소 2개, O 1개 + X 1개 이상
    const ox = c.questions.filter(q => q.type === 'ox');
    if (ox.length < 2 || !ox.some(q => q.answer) || !ox.some(q => !q.answer))
      issues.push({ id: c.id, kind: 'OX 부족', detail: `O ${ox.filter(q => q.answer).length} · X ${ox.filter(q => !q.answer).length}` });

    // 필수 칸
    for (const k of ['title', 'definition', 'easy', 'examPoint'] as const)
      if (!c[k]?.trim()) issues.push({ id: c.id, kind: '빈 칸', detail: k });

    // 계획 주차
    if (!Number.isInteger(c.week) || c.week < 1 || c.week > weeks)
      issues.push({ id: c.id, kind: '주차 오류', detail: String(c.week) });

    // 선수 개념: 존재하고, 같은 주차 이전이어야 함
    for (const p of c.prerequisites) {
      const pc = byId.get(p);
      if (!pc) issues.push({ id: c.id, kind: '선수 개념 없음', detail: p });
      else if (p === c.id) issues.push({ id: c.id, kind: '자기 자신이 선수 개념', detail: p });
      else if (pc.week > c.week) issues.push({ id: c.id, kind: '선수 개념이 더 늦은 주차', detail: `${p}(${pc.week}주) > ${c.week}주` });
    }

    // 문제 id 중복·형식
    for (const q of c.questions) {
      if (qids.has(q.id)) issues.push({ id: c.id, kind: '문제 id 중복', detail: q.id });
      qids.add(q.id);
      if (!q.id.startsWith(c.id + '-q')) issues.push({ id: c.id, kind: '문제 id 형식', detail: q.id });
    }
  }
  // 선수 개념 순환
  const visiting = new Set<string>(), done = new Set<string>();
  const visit = (id: string, path: string[]) => {
    if (done.has(id)) return;
    if (visiting.has(id)) { issues.push({ id, kind: '선수 개념 순환', detail: [...path, id].join(' → ') }); return; }
    visiting.add(id);
    for (const p of byId.get(id)?.prerequisites ?? []) visit(p, [...path, id]);
    visiting.delete(id);
    done.add(id);
  };
  concepts.forEach(c => visit(c.id, []));
  // 용어 풀이 자체에 풀이 없는 전문 용어
  for (const g of glossary)
    for (const w of g.meaning.match(JARGON) ?? [])
      if (!covered(w)) issues.push({ id: '용어:' + g.term, kind: '풀이 속 용어 풀이 없음', detail: w });
  return issues;
}
