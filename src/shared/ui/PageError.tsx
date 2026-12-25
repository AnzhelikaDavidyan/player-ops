import { useEffect } from 'react'
import { Link, useRouteError } from 'react-router'
import styles from './PageError.module.scss'

/** Shown in place of a page that threw while rendering. */
export function PageError() {
  const error = useRouteError()

  // Details are for developers; the user only sees the friendly text below.
  useEffect(() => {
    console.error('Page failed to render', error)
  }, [error])

  return (
    <div className={styles.card} role="alert">
      <h2>Something went wrong</h2>
      <p>This page could not be shown. Reload it, or go back to the players.</p>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.reload}
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
        <Link to="/players">Go to players</Link>
      </div>
    </div>
  )
}
