import styles from './NoteForm.module.scss'
import type { Note } from './NotesTab'

export function NotesList({ notes }: { notes: Note[] }) {
  return (
    <ul className={styles.notesList}>
      {notes.map((note) => (
        <li key={note.id} className={styles.noteItem}>
          <p>{note.text}</p>
          <small>{new Date(note.createdAt).toLocaleString()}</small>
        </li>
      ))}
    </ul>
  )
}
