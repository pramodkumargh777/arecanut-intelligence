import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useCopy } from "../../services/language";
import { ACCOUNT_COPY } from "./accountCopy";

/** A native dialog: the browser keeps focus inside, closes it on Escape and returns focus. A bottom sheet on phones. */
export function AccountDialog({ title, size = "regular", onClose, children }: { title: string; size?: "regular" | "small"; onClose: () => void; children: ReactNode }) {
  const copy = useCopy(ACCOUNT_COPY);
  const ref = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  // Focus starts on the title, so a screen reader hears why the dialog opened and no button looks already chosen.
  useEffect(() => { const dialog = ref.current; if (dialog && !dialog.open) { dialog.showModal(); heading.current?.focus(); } }, []);
  return <dialog ref={ref} className={`account-dialog account-dialog-${size}`} aria-labelledby={titleId} data-nosnippet="" onClose={onClose}
    // A press on the backdrop lands on the dialog element itself; everything inside is in the body below.
    onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
    <div className="account-dialog-body">
      <button type="button" className="account-dialog-close" aria-label={copy.close} title={copy.close} onClick={() => ref.current?.close()}><X size={18} aria-hidden="true" /></button>
      <h2 id={titleId} ref={heading} tabIndex={-1}>{title}</h2>
      {children}
    </div>
  </dialog>;
}

/** Asks before something is deleted for good. */
export function ConfirmDialog({ title, text, confirm, busy, problem, onConfirm, onClose }: { title: string; text: string; confirm: string; busy: boolean; problem?: string; onConfirm: () => void; onClose: () => void }) {
  const copy = useCopy(ACCOUNT_COPY);
  return <AccountDialog title={title} size="small" onClose={onClose}>
    <p>{text}</p>
    {problem && <p className="account-problem" role="alert">{problem}</p>}
    <div className="account-dialog-actions">
      <button type="button" className="button-secondary" onClick={onClose}>{copy.cancel}</button>
      <button type="button" className="account-delete" aria-busy={busy} disabled={busy} onClick={onConfirm}>{confirm}</button>
    </div>
  </AccountDialog>;
}
