import { useEffect, useId, useRef, type ReactNode } from 'react'
import styles from './Dialog.module.scss'

interface DialogProps {
  open: boolean
  title: string
  /** Esc, or the parent closing it. */
  onClose: () => void
  children: ReactNode
  /** Buttons for the footer; the first one gets focus. */
  actions: ReactNode
}

/** Modal on the native <dialog>: focus trap, Esc and backdrop for free. */
export function Dialog({
  open,
  title,
  onClose,
  children,
  actions,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={onClose}
    >
      {open && (
        <>
          <h2 id={titleId}>{title}</h2>
          <div className={styles.body}>{children}</div>
          <footer>{actions}</footer>
        </>
      )}
    </dialog>
  )
}
