import styles from './Profile.module.scss'
import type { Note } from './NotesTab'
import { formatDateTime } from '@/shared/lib/format'

export function NotesList({
  notes,
  onDeleteNote,
}: {
  notes: Note[]
  onDeleteNote: (noteId: string) => void
}) {
  return (
    <ul className={styles.list}>
      {notes.map((note) => (
        <li key={note.id}>
          <p>{note.text}</p>
          <small>{formatDateTime(note.createdAt)}</small>
          <button
            type="button"
            className={styles.deleteButton}
            onClick={() => onDeleteNote(note.id)}
          >
            Delete
          </button>
        </li>
      ))}
    </ul>
  )
}
