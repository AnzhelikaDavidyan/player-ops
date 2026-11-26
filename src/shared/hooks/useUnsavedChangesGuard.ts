import { useEffect, useRef } from 'react'
import { useBlocker } from 'react-router'

/**
 * Asks before leaving a form with unsaved edits: in-app navigation goes
 * through the router's blocker (render <UnsavedChangesDialog>), a reload or
 * closed tab through the browser's own prompt.
 */
export function useUnsavedChangesGuard(dirty: boolean) {
  // Set right before a navigation the form starts itself, such as after a save.
  const bypass = useRef(false)

  const blocker = useBlocker(
    ({ currentLocation: from, nextLocation: to }) =>
      dirty &&
      !bypass.current &&
      (from.pathname !== to.pathname || from.search !== to.search),
  )

  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  return {
    blocker,
    allowNavigation: () => {
      bypass.current = true
    },
  }
}
