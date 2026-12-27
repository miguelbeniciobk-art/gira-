import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';

// Carregados separadamente: o CSS do painel (com fundo) nunca chega ao overlay transparente.
const isOverlay = location.pathname.replace(/\/$/, '') === '/overlay';
const Page = isOverlay ? lazy(() => import('./overlay/Overlay')) : lazy(() => import('./Panel'));

createRoot(document.getElementById('root')!).render(
  <StrictMode><Suspense><Page /></Suspense></StrictMode>,
);
