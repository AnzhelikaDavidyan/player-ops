import { useId, type ReactNode } from 'react'
import type { FieldError } from 'react-hook-form'
import styles from './Form.module.scss'

export interface ControlProps {
  id: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
}

interface FieldProps {
  label: string
  error: FieldError | undefined
  hint?: ReactNode
  /** Shown on the label's line, right-aligned (a badge, a counter). */
  aside?: ReactNode
  /** Renders the control with the ids that tie it to its label and messages. */
  children: (props: ControlProps) => ReactNode
}

/** Label, control, then the error, or the hint while there is no error. */
export function Field({ label, error, hint, aside, children }: FieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined

  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby':
          [errorId, hintId].filter(Boolean).join(' ') || undefined,
      })}
      {error ? (
        <small id={errorId} className={styles.error}>
          {error.message}
        </small>
      ) : (
        hint && <small id={hintId}>{hint}</small>
      )}
    </div>
  )
}
