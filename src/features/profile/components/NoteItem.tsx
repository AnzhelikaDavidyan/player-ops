import { formatDateTime } from '@/shared/lib/format'
import type { Note } from '@/types'
import { NoteEditForm } from './NoteEditForm'
import styles from './NoteItem.module.scss'
import profile from './Profile.module.scss'

export function NoteItem({
  note,
  onDeleteNote,
  onSaveNote,
  isEditing,
  onEdit,
  onCancel,
}: {
  note: Note
  onDeleteNote: (id: string) => void
  onSaveNote: (noteId: string, text: string) => Promise<void>
  isEditing: boolean
  onEdit: (id: string) => void
  onCancel: () => void
}) {
  return (
    <li>
      {isEditing ? (
        <NoteEditForm note={note} onCancel={onCancel} onSave={onSaveNote} />
      ) : (
        <>
          <div className={styles.content}>
            <p>{note.text}</p>
            <small>{formatDateTime(note.createdAt)}</small>
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={profile.button}
              onClick={() => onEdit(note.id)}
            >
              Edit
            </button>
            <button
              type="button"
              className={profile.deleteButton}
              onClick={() => onDeleteNote(note.id)}
            >
              Delete
            </button>
          </div>
        </>
      )}
    </li>
  )
}
