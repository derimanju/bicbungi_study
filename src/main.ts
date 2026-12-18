import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { mount } from './ui/app';

mount(document.getElementById('app')!);
// 오프라인 지원. 서비스 워커를 막는 환경(예: claude.ai 아티팩트)에서는 조용히 건너뛴다.
try {
  registerSW({ immediate: true, onRegisterError: () => {} });
} catch {
  /* 무시 */
}
