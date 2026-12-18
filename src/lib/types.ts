// data/*.json 구조
export interface OxQuestion {
  id: string;
  type: 'ox';
  statement: string;
  answer: boolean;
  explanation: string;
}
export interface Concept {
  id: string;
  subject: number; // subjects.json의 id (1~4)
  week: number; // data/plan.json의 주차 (1~10). 새 개념은 이 순서로 나온다
  title: string;
  definition: string;
  easy: string;
  examPoint: string;
  prerequisites: string[];
  questions: OxQuestion[];
}
export interface GlossaryEntry { term: string; meaning: string }
export interface Subject { id: number; name: string; topUnit: string; topUnitWeightPct: number }
export interface PlanWeek { week: number; start: string; title: string; topics: string }

// 로컬 진도 (localStorage)
export interface QProgress { b: number; d: string; r: number; w: number }
export interface DayLog { n: number; q: number; done: 0 | 1 }
export interface State {
  p: Record<string, QProgress>;
  seen: Record<string, 1>;
  log: Record<string, DayLog>;
}
export const emptyState = (): State => ({ p: {}, seen: {}, log: {} });

/** 난수 함수 주입용 (테스트에서 고정값 사용) */
export type Rng = () => number;
