import form from '@/shared/ui/form/Form.module.scss'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { noteSchema, type NoteValues } from '../model/noteSchema'
import styles from './NoteForm.module.scss'

export interface NoteFormProps {
  onAddNote: (text: string) => Promise<void>
}
export function NoteForm({ onAddNote }: NoteFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    control,
    formState: { errors, isSubmitting },
  } = useForm<NoteValues>({
    resolver: zodResolver(noteSchema), // միացնում է schema-ն
    defaultValues: { text: '' },
  })
  const text = useWatch({ control, name: 'text' })

  const onSubmit = async (values: NoteValues) => {
    try {
      await onAddNote(values.text)
      reset()
    } catch {
      setError('root', { message: 'Could not save the note. Try again.' }) // API-ի սխալի տեքստը
    }
  }

  return (
    <form className={styles.noteForm} onSubmit={handleSubmit(onSubmit)}>
      <div className={form.field}>
        <label htmlFor="note-text">Note</label>
        <textarea
          id="note-text"
          rows={3}
          {...register('text', {
            onBlur: (event) => {
              if (!event.target.value.trim()) clearErrors('text')
            },
          })}
        />
        <small className={text.length >= 260 ? form.error : undefined}>
          {text.length} / 280
        </small>
        {errors.text && (
          <small className={form.error}>{errors.text.message}</small>
        )}
      </div>

      {errors.root && (
        <p role="alert" className={form.formError}>
          {errors.root.message}
        </p>
      )}
      <button type="submit" className={form.primary} disabled={isSubmitting}>
        Add note
      </button>
    </form>
  )
}
