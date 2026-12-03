import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { installApi } from './lib/api.ts';
import { ErrorBoundary } from './ui/ErrorBoundary.tsx';
import { ToastProvider } from './ui/Toast.tsx';
import './styles.css';

installApi();

const container = document.getElementById('root');
if (!container) throw new Error('Không tìm thấy #root');

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <ToastProvider>
        <App />
      </ToastProvider>
    </ErrorBoundary>
  </StrictMode>,
);
