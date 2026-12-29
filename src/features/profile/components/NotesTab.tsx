import { NoteForm } from './NoteForm'
import styles from './Profile.module.scss'
import { NotesList } from './NotesList'
import {
  useAddPlayerNoteMutation,
  useDeletePlayerNoteMutation,
  useGetPlayerNotesQuery,
  useUpdatePlayerNoteMutation,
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
  const [updateNote] = useUpdatePlayerNoteMutation()

  const handleAddNote = async (text: string) => {
    const newNote = {
      id: crypto.randomUUID(),
      playerId,
      text,
      createdAt: new Date().toISOString(),
    }
    await addNote(newNote).unwrap()
  }

  const handleDeleteNote = (noteId: string) => {
    deleteNote({ id: noteId, playerId })
  }

  const handleSaveNote = async (noteId: string, text: string) => {
    await updateNote({
      playerId: playerId,
      text: text,
      id: noteId,
    }).unwrap()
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
        <NotesList
          notes={notes}
          onDeleteNote={handleDeleteNote}
          onSaveNote={handleSaveNote}
        />
      ) : (
        <div className={styles.empty}>
          <p>No notes yet</p>
        </div>
      )}
    </section>
  )
}
