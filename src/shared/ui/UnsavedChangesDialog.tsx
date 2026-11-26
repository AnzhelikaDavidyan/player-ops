import type { Blocker } from 'react-router'
import { Dialog } from './Dialog'
import form from './form/Form.module.scss'

/** The prompt for a navigation useUnsavedChangesGuard held back. */
export function UnsavedChangesDialog({ blocker }: { blocker: Blocker }) {
  const stay = () => blocker.state === 'blocked' && blocker.reset()

  return (
    <Dialog
      open={blocker.state === 'blocked'}
      title="Leave without saving?"
      onClose={stay}
      actions={
        <>
          <button type="button" className={form.secondary} onClick={stay}>
            Keep editing
          </button>
          <button
            type="button"
            className={form.danger}
            onClick={() => blocker.state === 'blocked' && blocker.proceed()}
          >
            Discard changes
          </button>
        </>
      }
    >
      <p>Your changes on this form are not saved yet.</p>
    </Dialog>
  )
}
