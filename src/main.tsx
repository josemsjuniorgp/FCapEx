import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './estilo.css';
import App from './App';
import { ErroGeral } from './app/ErroGeral';
import { iniciarMonitoramento } from './app/monitoramento';

iniciarMonitoramento();   // só liga com VITE_SENTRY_DSN; sem a chave não carrega nada
createRoot(document.getElementById('root')!).render(<StrictMode><ErroGeral><App /></ErroGeral></StrictMode>);
