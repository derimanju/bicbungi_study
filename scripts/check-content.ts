// 사용: npm run check:content — 콘텐츠 규칙 위반을 표로 출력
import { concepts, glossary, plan } from '../src/lib/data';
import { checkContent } from '../src/lib/contentCheck';

const issues = checkContent(concepts, glossary, plan.length);
if (!issues.length) {
  console.log(`문제 없음 · 개념 ${concepts.length}개, 용어 ${glossary.length}개`);
} else {
  console.table(issues);
  process.exitCode = 1;
}
