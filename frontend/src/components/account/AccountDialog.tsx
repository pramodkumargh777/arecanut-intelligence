import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useCopy } from "../../services/language";
import { ACCOUNT_COPY } from "./accountCopy";

/** A small native dialog: the browser keeps focus inside, closes it on Escape and returns focus. A bottom sheet on phones. */
export function AccountDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const copy = useCopy(ACCOUNT_COPY);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => { const dialog = ref.current; if (dialog && !dialog.open) dialog.showModal(); }, []);
  return <dialog ref={ref} className="account-dialog" aria-labelledby={titleId} data-nosnippet="" onClose={onClose}
    // A press on the backdrop lands on the dialog element itself; everything inside is in the body below.
    onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
    <div className="account-dialog-body">
      <button type="button" className="icon-button account-dialog-close" aria-label={copy.close} onClick={() => ref.current?.close()}><X size={18} /></button>
      <h2 id={titleId}>{title}</h2>
      {children}
    </div>
  </dialog>;
}
