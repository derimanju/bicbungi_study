import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { mount } from './ui/app';

mount(document.getElementById('app')!);
registerSW({ immediate: true });
