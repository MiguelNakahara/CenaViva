import React, { useEffect, useRef } from 'react';
import {
  FaCircleCheck,
  FaCircleXmark,
  FaCircleExclamation,
  FaCircleInfo,
  FaXmark,
} from 'react-icons/fa6';

const CONFIG = {
  success: {
    Icon: FaCircleCheck,
    label: 'Sucesso',
  },
  error: {
    Icon: FaCircleXmark,
    label: 'Erro',
  },
  warning: {
    Icon: FaCircleExclamation,
    label: 'Aviso',
  },
  info: {
    Icon: FaCircleInfo,
    label: 'Informação',
  },
};

export default function ToastItem({ toast, onDismiss, onPause, onResume }) {
  const { id, type, title, message, duration, exiting } = toast;
  const { Icon, label } = CONFIG[type] ?? CONFIG.info;

  // Anima a barra de progresso para consumir exatamente a mesma duração
  // do timer real, dando ao usuário uma leitura clara de "quanto tempo falta".
  const barRef = useRef(null);

  useEffect(() => {
    if (!barRef.current || duration <= 0) return;
    // Força o reflow antes de iniciar a animação para garantir que o browser
    // registre o estado inicial (width: 100%) antes de transicionar para 0%.
    barRef.current.style.transition = 'none';
    barRef.current.style.width = '100%';
    void barRef.current.offsetWidth; // reflow
    barRef.current.style.transition = `width ${duration}ms linear`;
    barRef.current.style.width = '0%';
  }, [duration]);

  const handleMouseEnter = () => {
    // Pausa a animação da barra visualmente congelando a transição CSS
    if (barRef.current) barRef.current.style.transitionDuration = '99999s';
    onPause(id);
  };

  const handleMouseLeave = () => {
    // Retoma a animação — o tempo residual é calculado pelo context
    if (barRef.current) barRef.current.style.transitionDuration = '';
    // Usa a largura atual da barra como proxy do tempo restante
    const remaining = barRef.current
      ? (parseFloat(barRef.current.style.width) / 100) * duration
      : duration / 2;
    onResume(id, remaining);
  };

  return (
    <div
      className={`toast toast--${type} ${exiting ? 'toast--exiting' : ''}`}
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="toast__icon-wrap">
        <Icon className="toast__icon" aria-label={label} />
      </div>

      <div className="toast__body">
        {title && <p className="toast__title">{title}</p>}
        {message && <p className="toast__message">{message}</p>}
      </div>

      <button
        type="button"
        className="toast__close"
        onClick={() => onDismiss(id)}
        aria-label="Fechar notificação"
      >
        <FaXmark />
      </button>

      {duration > 0 && (
        <div className="toast__progress-track">
          <div ref={barRef} className="toast__progress-bar" />
        </div>
      )}
    </div>
  );
}
