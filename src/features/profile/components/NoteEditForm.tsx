import type { Note } from '@/types'
import { useState } from 'react'
import form from '@/shared/ui/form/Form.module.scss'
import styles from './NoteItem.module.scss'

export function NoteEditForm({
  note,
  onCancel,
  onSave,
}: {
  note: Note
  onCancel: () => void
  onSave: (noteId: string, text: string) => Promise<void>
}) {
  const [text, setText] = useState(note.text)
  const [isSaving, setIsSaving] = useState(false)
  const [hasError, setHasError] = useState(false)

  const trimmed = text.trim()
  const canSave = trimmed !== '' && trimmed !== note.text

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setHasError(false)
    try {
      await onSave(note.id, trimmed)
      onCancel()
    } catch {
      setHasError(true)
    } finally {
      setIsSaving(false)
    }
  }
  return (
    <form onSubmit={handleSubmit} className={styles.editForm}>
      <div className={form.field}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Edit note"
          rows={3}
          maxLength={280}
        />
      </div>
      {hasError && (
        <p role="alert" className={form.formError}>
          Could not save the note. Try again.
        </p>
      )}
      <div className={styles.actions}>
        <button
          type="submit"
          className={form.primary}
          disabled={!canSave || isSaving}
        >
          Save
        </button>
        <button type="button" onClick={onCancel} className={form.secondary}>
          Cancel
        </button>
      </div>
    </form>
  )
}
