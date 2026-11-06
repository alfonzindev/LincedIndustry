import { ReactNode, createContext, useCallback, useContext, useRef, useState } from 'react';
import { Modal } from './Modal';

export interface ConfirmOptions {
  title: string; message?: string; details?: [string, string][]; confirmText?: string; tone?: 'primary' | 'danger';
}
interface Ctx {
  confirm: (o: ConfirmOptions) => Promise<boolean>;
  ok: (m: string) => void;
  err: (m: string) => void;
}
const FeedbackCtx = createContext<Ctx>(null as unknown as Ctx);
export const useFeedback = () => useContext(FeedbackCtx);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [dlg, setDlg] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<(v: boolean) => void>();
  const [toasts, setToasts] = useState<{ id: number; msg: string; err: boolean }[]>([]);

  const confirm = useCallback((o: ConfirmOptions) => new Promise<boolean>((res) => { resolver.current = res; setDlg(o); }), []);
  const close = (v: boolean) => { resolver.current?.(v); setDlg(null); };
  const push = (msg: string, err: boolean) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, err }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  };

  return (
    <FeedbackCtx.Provider value={{ confirm, ok: (m) => push(m, false), err: (m) => push(m, true) }}>
      {children}
      <Modal
        open={!!dlg} onClose={() => close(false)} title={dlg?.title ?? ''} size="sm"
        footer={<>
          <button className="btn" onClick={() => close(false)}>Cancelar</button>
          <button className={`btn ${dlg?.tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)}>{dlg?.confirmText ?? 'Confirmar'}</button>
        </>}
      >
        {dlg?.message && <p style={{ margin: 0 }}>{dlg.message}</p>}
        {dlg?.details && (
          <ul className="confirm-list">
            {dlg.details.map(([k, v]) => <li key={k}><span>{k}</span><b>{v}</b></li>)}
          </ul>
        )}
      </Modal>
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.err ? 'err' : ''}`}>{t.msg}</div>)}
      </div>
    </FeedbackCtx.Provider>
  );
}
