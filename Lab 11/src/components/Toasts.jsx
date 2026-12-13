import { useStore } from '../context/StoreContext.jsx';

export default function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toast-container position-fixed bottom-0 end-0 p-3">
      {toasts.map((t) => (
        <div key={t.id} className={`toast show align-items-center text-bg-${t.type} border-0`} role="status">
          <div className="d-flex">
            <div className="toast-body">{t.message}</div>
            <button type="button" className="btn-close btn-close-white me-2 m-auto" aria-label="Close" onClick={() => dismissToast(t.id)} />
          </div>
        </div>
      ))}
    </div>
  );
}
