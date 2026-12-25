import { useState } from 'react'
import { NoteForm } from './NoteForm'
import styles from './Profile.module.scss'
import { NotesList } from './NotesList'

export interface Note {
  id: string
  text: string
  createdAt: string
}
export function NotesTab({ playerId }: { playerId: string }) {
  const [notes, setNotes] = useState<Note[]>([])

  const handleAddNote = (text: string) => {
    const newNote: Note = {
      id: crypto.randomUUID(),
      text,
      createdAt: new Date().toISOString(),
    }
    setNotes((prev) => [newNote, ...prev])
  }

  const handleDeleteNote = (noteId: string) => {
    setNotes((prev) => prev.filter((note) => note.id !== noteId))
  }

  return (
    <section className={styles.panel}>
      <header className={styles.panelHead}>
        <h2>
          Notes for {playerId} {notes.length > 0 && `(${notes.length})`}
        </h2>
      </header>
      <NoteForm onAddNote={handleAddNote} />

      {notes.length ? (
        <NotesList notes={notes} onDeleteNote={handleDeleteNote} />
      ) : (
        <div className={styles.empty}>
          <p>No notes yet</p>
        </div>
      )}
    </section>
  )
}
