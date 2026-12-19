// 개념 설명을 읽기 쉽게 줄 단위로 나눈다 (데이터는 그대로, 화면에서만 나눔).
// 규칙: 문장마다 한 줄 → "A = B, C = D" 목록은 항목마다 한 줄 →
//       ", 표본은 …"처럼 카드 제목의 용어로 시작하는 부분은 새 줄 → 줄 머리의 용어는 굵게.

/** term: 줄 머리의 굵은 용어 ("1종 오류:", "평균 =", "모집단"), body: 나머지 */
export interface Line { term: string; body: string }

/** 카드 제목에서 용어 목록: "배깅 vs 부스팅" → [배깅, 부스팅], "확률변수 (이산 · 연속)" → [확률변수, 이산, 연속] */
export function titleTerms(title: string): string[] {
  return title.split(/ vs | · |\(|\)/).map(s => s.trim()).filter(s => s.length > 0)
    .sort((a, b) => b.length - a.length);
}

const startsWithTerm = (s: string, terms: string[]) => terms.find(t => s.startsWith(t));

/** 문장 → 줄들 */
function splitSentence(s: string, terms: string[]): string[] {
  // 긴 머리말 + 콜론 ("모수 검정의 "대타" 목록: …") → 머리말을 따로 한 줄
  const ci = s.indexOf(': ');
  if (ci > 14 && !s.slice(0, ci).includes('(')) return [s.slice(0, ci + 1), ...splitSentence(s.slice(ci + 2), terms)];
  const parts = s.split(', ');
  if (parts.length < 2) return [s];
  // "A = B, C = D" 목록
  if (parts.every(p => /^[^=:]{1,14}( = |: )/.test(p))) return parts;
  // "모집단은 …, 표본은 …"처럼 앞뒤가 모두 제목 용어로 시작할 때만 나눈다
  if (!startsWithTerm(parts[0], terms)) return [s];
  const out = [parts[0]];
  for (const p of parts.slice(1)) {
    if (startsWithTerm(p, terms) && !p.startsWith(out[out.length - 1])) out.push(p);
    else out[out.length - 1] += ', ' + p;
  }
  return out;
}

/** 줄 머리의 용어 떼어내기: "1종 오류: …", "라쏘 = L1", "모집단은 …" */
function headTerm(line: string, terms: string[]): Line {
  const m = line.match(/^([^:=()]{1,14}?)(: | = )(.+)$/);
  if (m && !/[.,"'“]/.test(m[1]) && !m[3].includes(' = ')) return { term: m[1] + (m[2] === ': ' ? ':' : ' ='), body: m[3] };
  const t = startsWithTerm(line, terms);
  if (t && /^[은는이가의(]/.test(line.slice(t.length))) return { term: t, body: line.slice(t.length) };
  return { term: '', body: line };
}

export function toLines(text: string, title: string): Line[] {
  const terms = titleTerms(title);
  return text
    .split(/(?<=[.!?])\s+(?=\S)/) // 문장 끝 (0.5 같은 소수점은 뒤에 공백이 없어 안 나뉨)
    .flatMap(s => splitSentence(s.trim(), terms))
    .filter(s => s.length > 0)
    .map(s => headTerm(s, terms));
}
