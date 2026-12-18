import conceptsJson from '../../data/concepts.json';
import glossaryJson from '../../data/glossary.json';
import planJson from '../../data/plan.json';
import subjectsJson from '../../data/subjects.json';
import type { Concept, GlossaryEntry, PlanWeek, Subject } from './types';

export const concepts = conceptsJson as Concept[];
export const glossary = glossaryJson as GlossaryEntry[];
export const plan = planJson as PlanWeek[];
export const subjects = subjectsJson as Subject[];

/** 개념 완성 목표일 = 마지막 주 시작 + 6일 */
export const PLAN_END = '2027-02-28';
