import { ErrorBoundary } from './components/ErrorBoundary';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/bowlby-one/latin-400.css';
import '@fontsource/rozha-one/latin-400.css';
import './styles/app.css';
import './styles/seated.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { isNative } from './net/lan';
import { followCutout } from './lib/cutout';

followCutout();
createRoot(document.getElementById('root')!).render(<ErrorBoundary><App /></ErrorBoundary>);

if (import.meta.env.PROD && !isNative() && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}
