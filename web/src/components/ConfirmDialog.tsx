// Modal confirm dialog for destructive actions (Backup reset, import and restore, Whiteboard clear).
import { useEffect, useId, useRef, type ReactNode } from "react";
import { primary, secondary } from "./ui";

/** Opens as a modal on mount; Escape and Cancel call `onCancel`. Cancel has focus first. */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
  children,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Shown under `body`. */
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="m-auto max-w-[min(440px,calc(100vw-32px))] rounded-panel border border-control-border bg-ground p-6 text-text backdrop:bg-black/50"
    >
      <h2 id={titleId} className="m-0 text-[18px] font-semibold">
        {title}
      </h2>
      <p className="mt-3 mb-0">{body}</p>
      {children}
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <button type="button" className={secondary} onClick={onCancel} autoFocus>
          Cancel
        </button>
        <button type="button" className={primary} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
