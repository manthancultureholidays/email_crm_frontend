import { useState, useCallback, useEffect, useRef } from 'react';
import { FiCheckCircle, FiXCircle, FiX } from 'react-icons/fi';
import './Toast.css';

export function useToast() {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const show = useCallback((message, type = 'success') => {
    const id = ++idRef.current;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const dismiss = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return { toasts, show, dismiss };
}

export default function Toast({ toasts, dismiss }) {
  return (
    <div className="toast-stack">
      {toasts.map(t => (
        <ToastItem key={t.id} toast={t} dismiss={dismiss} />
      ))}
    </div>
  );
}

function ToastItem({ toast, dismiss }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    requestAnimationFrame(() => setVisible(true));
    const t = setTimeout(() => setVisible(false), 3000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className={`toast toast--${toast.type}${visible ? ' toast--in' : ''}`}>
      {toast.type === 'success' ? <FiCheckCircle size={15} /> : <FiXCircle size={15} />}
      <span>{toast.message}</span>
      <button className="toast-close" onClick={() => dismiss(toast.id)}><FiX size={13} /></button>
    </div>
  );
}
