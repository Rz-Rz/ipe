import { useEffect, useRef, type ReactNode } from "react";

export function Surface({ title, busy = false, close, children }: { title: string; busy?: boolean; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className="surface" aria-labelledby="surface-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}>
    <div className="surface-heading"><h2 id="surface-title">{title}</h2><button disabled={busy} onClick={close}>Close</button></div>
    {children}
  </dialog>;
}
