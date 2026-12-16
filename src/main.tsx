import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { DerivProvider } from './context/DerivContext';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><DerivProvider><App /></DerivProvider></React.StrictMode>,
);

// Service worker: makes Chrome offer "Install app" / "Add to Home screen" (production builds only).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
