import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient } from '@tanstack/react-query';
import App from './App';
import i18n from './i18n';
import { AppProviders } from './superops-ui';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppProviders i18n={i18n} queryClient={queryClient}>
      <App />
    </AppProviders>
  </React.StrictMode>
);
