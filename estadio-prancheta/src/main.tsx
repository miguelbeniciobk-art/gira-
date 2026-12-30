import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/estilo.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
