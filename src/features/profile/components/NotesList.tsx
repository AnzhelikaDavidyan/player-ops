import styles from './Profile.module.scss'
import type { Note } from './NotesTab'
import { formatDateTime } from '@/shared/lib/format'

export function NotesList({ notes }: { notes: Note[] }) {
  return (
    <ul className={styles.list}>
      {notes.map((note) => (
        <li key={note.id}>
          <p>{note.text}</p>
          <small>{formatDateTime(note.createdAt)}</small>
        </li>
      ))}
    </ul>
  )
}
