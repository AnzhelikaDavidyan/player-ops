import { useState } from 'react'
import form from '@/shared/ui/form/Form.module.scss'
import styles from './NoteForm.module.scss'

export interface NoteFormProps {
  onAddNote: (text: string) => Promise<void>
}
export function NoteForm({ onAddNote }: NoteFormProps) {
  const [text, setText] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [hasError, setHasError] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setHasError(false)
    try {
      await onAddNote(text.trim())
      setText('') // Clear the text area after saving
    } catch {
      setHasError(true)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form className={styles.noteForm} onSubmit={handleSubmit}>
      <div className={form.field}>
        <label htmlFor="note-text">Note</label>
        <textarea
          id="note-text"
          rows={3}
          maxLength={280}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <small className={text.length >= 260 ? form.error : undefined}>
          {text.length} / 280
        </small>
      </div>
      {hasError && (
        <p role="alert" className={form.formError}>
          Could not save the note. Try again.
        </p>
      )}
      <button
        type="submit"
        className={form.primary}
        disabled={!text.trim() || isSaving}
      >
        Add note
      </button>
    </form>
  )
}
