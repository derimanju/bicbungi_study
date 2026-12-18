// 용어 풀이 링크 — 긴 단어 우선 매칭 (docs/SPEC.md 2.5)
import type { GlossaryEntry } from './types';

export const esc = (s: string): string =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function termRegex(glossary: GlossaryEntry[]): RegExp {
  const keys = glossary.map(g => g.term).sort((a, b) => b.length - a.length).map(reEsc);
  return new RegExp(keys.join('|'), 'g');
}

/** 텍스트를 HTML로 만들고, 용어집 단어를 버튼으로 감싼다 */
export function linkTerms(text: string, re: RegExp): string {
  return esc(text).replace(re, m => `<button class="term" data-t="${m}">${m}</button>`);
}

/** 텍스트에 나오는 용어 목록 (긴 단어 우선, 겹침 없이) */
export function findTerms(text: string, re: RegExp): string[] {
  return [...new Set(text.match(new RegExp(re.source, 'g')) ?? [])];
}
