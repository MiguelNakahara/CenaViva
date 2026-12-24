import React from 'react';
import { ToastProvider } from './ToastContext';
import { ModalProvider } from './ModalContext';

/**
 * Wrapper único que você coloca em volta do <App /> no main.jsx / index.jsx.
 * Quando precisar adicionar mais providers no futuro (AuthContext, ThemeContext...),
 * é só aninhar aqui — nenhum outro arquivo muda.
 *
 * Uso em main.jsx:
 *   <AppProviders>
 *     <App />
 *   </AppProviders>
 */
export default function AppProviders({ children }) {
  return (
    <ToastProvider>
      <ModalProvider>
        {children}
      </ModalProvider>
    </ToastProvider>
  );
}
