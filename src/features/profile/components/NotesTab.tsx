import { NoteForm } from './NoteForm'
import styles from './Profile.module.scss'
import { NotesList } from './NotesList'
import {
  useAddPlayerNoteMutation,
  useDeletePlayerNoteMutation,
  useGetPlayerNotesQuery,
} from '../api/profileApi'
import { LoadError, LoadingRows } from './TabStates'

export function NotesTab({ playerId }: { playerId: string }) {
  const {
    data: notes = [],
    isLoading,
    isError,
    refetch,
  } = useGetPlayerNotesQuery(playerId)

  const [addNote] = useAddPlayerNoteMutation()
  const [deleteNote] = useDeletePlayerNoteMutation()

  const handleAddNote = (text: string) => {
    const newNote = {
      id: crypto.randomUUID(),
      playerId,
      text,
      createdAt: new Date().toISOString(),
    }
    addNote(newNote)
  }

  const handleDeleteNote = (noteId: string) => {
    deleteNote({ id: noteId, playerId })
  }

  return (
    <section className={styles.panel}>
      <header className={styles.panelHead}>
        <h2>
          Notes for {playerId} {notes.length > 0 && `(${notes.length})`}
        </h2>
      </header>
      <NoteForm onAddNote={handleAddNote} />

      {isLoading ? (
        <LoadingRows label={'loading notes'} rows={3} />
      ) : isError ? (
        <LoadError onRetry={refetch} what="the notes" />
      ) : notes.length ? (
        <NotesList notes={notes} onDeleteNote={handleDeleteNote} />
      ) : (
        <div className={styles.empty}>
          <p>No notes yet</p>
        </div>
      )}
    </section>
  )
}
