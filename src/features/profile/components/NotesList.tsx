import type { Note } from '@/types'
import { NoteItem } from './NoteItem'
import styles from './Profile.module.scss'
import { useState } from 'react'

export function NotesList({
  notes,
  onDeleteNote,
  onSaveNote,
}: {
  notes: Note[]
  onDeleteNote: (noteId: string) => void
  onSaveNote: (noteId: string, text: string) => Promise<void>
}) {
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <ul className={styles.list}>
      {notes.map((note) => (
        <NoteItem
          key={note.id}
          note={note}
          onDeleteNote={onDeleteNote}
          onSaveNote={onSaveNote}
          isEditing={openId === note.id}
          onEdit={setOpenId}
          onCancel={() => setOpenId(null)}
        />
      ))}
    </ul>
  )
}
