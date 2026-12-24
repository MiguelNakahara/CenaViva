import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import ModalDialog from '../components/ModalDialog';

const ModalContext = createContext(null);

const EMPTY_STATE = {
  open: false,
  type: 'info',
  title: '',
  message: '',
  confirmLabel: 'Confirmar',
  cancelLabel: 'Cancelar',
  hideCancelButton: false,
};

export function ModalProvider({ children }) {
  const [state, setState] = useState(EMPTY_STATE);
  // Quando o modal é do tipo "confirm", guardamos o resolver da Promise aqui
  // para poder retornar true/false de forma assíncrona ao chamador.
  const resolverRef = useRef(null);

  const close = useCallback(() => {
    setState((prev) => ({ ...prev, open: false }));
    // Pequeno delay para a animação de fechamento terminar antes de limpar
    setTimeout(() => setState(EMPTY_STATE), 350);
  }, []);

  // modal.show() — abre um modal informativo (apenas botão "OK")
  const show = useCallback(({ type = 'info', title, message, confirmLabel = 'OK' }) => {
    setState({
      open: true,
      type,
      title,
      message,
      confirmLabel,
      cancelLabel: '',
      hideCancelButton: true,
    });
  }, []);

  // modal.confirm() — retorna uma Promise que resolve em true (confirmou)
  // ou false (cancelou / fechou). Uso:
  //   const ok = await modal.confirm({ title: 'Deletar?', message: '...' })
  //   if (ok) deletar()
  const confirm = useCallback(({ type = 'warning', title, message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar' }) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setState({ open: true, type, title, message, confirmLabel, cancelLabel, hideCancelButton: false });
    });
  }, []);

  const handleConfirm = useCallback(() => {
    resolverRef.current?.(true);
    resolverRef.current = null;
    close();
  }, [close]);

  const handleCancel = useCallback(() => {
    resolverRef.current?.(false);
    resolverRef.current = null;
    close();
  }, [close]);

  const modal = { show, confirm };

  return (
    <ModalContext.Provider value={modal}>
      {children}
      {createPortal(
        <ModalDialog
          {...state}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />,
        document.body
      )}
    </ModalContext.Provider>
  );
}

export function useModal() {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('useModal must be used inside <ModalProvider>');
  return ctx;
}
