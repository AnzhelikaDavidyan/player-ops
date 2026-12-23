import { useState } from 'react'
import form from '@/shared/ui/form/Form.module.scss'
import styles from './NoteForm.module.scss'

export interface NoteFormProps {
  onAddNote: (text: string) => void
}
export function NoteForm({ onAddNote }: NoteFormProps) {
  const [text, setText] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    console.log('Note saved:', text)
    onAddNote(text)
    setText('') // Clear the text area after saving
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
      <button type="submit" className={form.primary} disabled={!text.trim()}>
        Add note
      </button>
    </form>
  )
}
