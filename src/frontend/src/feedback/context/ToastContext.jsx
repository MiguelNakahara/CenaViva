import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

const ToastContext = createContext(null);

const DEFAULT_DURATION = 4000; // ms antes do toast some sozinho
let nextId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  // Guarda os timers de auto-remoção para podermos cancelá-los quando o
  // usuário pausar o hover sobre o toast — experiência bem mais agradável.
  const timers = useRef({});

  const remove = useCallback((id) => {
    // Primeiro marca como "saindo" para disparar a animação de saída,
    // e só remove do DOM depois que a transição CSS termina (300ms).
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, exiting: true } : t))
    );
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 350);
  }, []);

  const scheduleRemoval = useCallback(
    (id, duration) => {
      timers.current[id] = setTimeout(() => remove(id), duration);
    },
    [remove]
  );

  const cancelRemoval = useCallback((id) => {
    clearTimeout(timers.current[id]);
    delete timers.current[id];
  }, []);

  const add = useCallback(
    ({ type = 'info', title, message, duration = DEFAULT_DURATION }) => {
      const id = ++nextId;
      setToasts((prev) => [...prev, { id, type, title, message, duration, exiting: false }]);
      if (duration > 0) scheduleRemoval(id, duration);
      return id;
    },
    [scheduleRemoval]
  );

  // Atalhos semânticos para os quatro tipos — o código de uso fica limpo:
  // toast.success({ title: 'Salvo!', message: 'Suas alterações foram salvas.' })
  const toast = {
    success: (opts) => add({ type: 'success', ...opts }),
    error:   (opts) => add({ type: 'error',   duration: 6000, ...opts }),
    warning: (opts) => add({ type: 'warning', ...opts }),
    info:    (opts) => add({ type: 'info',    ...opts }),
    dismiss: remove,
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastStack
        toasts={toasts}
        onDismiss={remove}
        onPause={cancelRemoval}
        onResume={(id, duration) => scheduleRemoval(id, duration)}
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

// ---------------------------------------------------------------------------
// ToastStack — renderizado via portal no body para ficar acima de tudo,
// incluindo modais e overlays.
// ---------------------------------------------------------------------------
import { createPortal } from 'react-dom';
import ToastItem from '../components/ToastItem';

function ToastStack({ toasts, onDismiss, onPause, onResume }) {
  if (!toasts.length) return null;
  return createPortal(
    <div className="toast-stack" role="region" aria-label="Notificações">
      {toasts.map((toast) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          onDismiss={onDismiss}
          onPause={onPause}
          onResume={onResume}
        />
      ))}
    </div>,
    document.body
  );
}
