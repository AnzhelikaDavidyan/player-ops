import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { useAppSelector } from '@/app/hooks'
import { selectRole } from '@/features/session/sessionSlice'
import { useUnsavedChangesGuard } from '@/shared/hooks/useUnsavedChangesGuard'
import { Field } from '@/shared/ui/form/Field'
import form from '@/shared/ui/form/Form.module.scss'
import { UnsavedChangesDialog } from '@/shared/ui/UnsavedChangesDialog'
import { COUNTRIES, VIP_TIERS } from '@/types'
import {
  useCreatePlayerMutation,
  useLazyPlayerExistsQuery,
} from '../api/playersApi'
import {
  NEW_PLAYER_STATUSES,
  newPlayerDefaults,
  newPlayerSchema,
  todayIso,
  toPlayer,
  type NewPlayerInput,
  type NewPlayerValues,
} from '../model/newPlayerSchema'
import styles from './AddPlayerPage.module.scss'

export function AddPlayerPage() {
  const navigate = useNavigate()
  const role = useAppSelector(selectRole)
  const [createPlayer] = useCreatePlayerMutation()
  const [checkExists] = useLazyPlayerExistsQuery()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<NewPlayerInput, unknown, NewPlayerValues>({
    resolver: zodResolver(newPlayerSchema),
    defaultValues: newPlayerDefaults(),
    // Quiet while typing the first time; live once a field has been left.
    mode: 'onTouched',
  })
  const { blocker, allowNavigation } = useUnsavedChangesGuard(isDirty)

  const onSubmit = async (values: NewPlayerValues) => {
    try {
      // Uniqueness needs the server, so it runs on submit, not per keystroke.
      const [usernameTaken, emailTaken] = await Promise.all([
        checkExists({ username: values.username }).unwrap(),
        checkExists({ email: values.email }).unwrap(),
      ])
      if (usernameTaken)
        setError('username', { message: 'This username is taken' })
      if (emailTaken)
        setError('email', { message: 'Another player has this email' })
      if (usernameTaken || emailTaken) return

      const player = await createPlayer({
        player: toPlayer(values),
        role,
      }).unwrap()
      allowNavigation()
      navigate(`/players/${player.id}`, { replace: true })
    } catch {
      setError('root', {
        message: 'The player was not saved. Check the API and try again.',
      })
    }
  }

  return (
    <>
      <Link className={styles.back} to="/players">
        ← Back to players
      </Link>

      <form
        className={styles.card}
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        aria-labelledby="add-player-title"
      >
        <header>
          <h2 id="add-player-title">New player</h2>
          <p>
            For accounts opened outside the site, such as at a retail desk.
            Balance and deposits start at zero.
          </p>
        </header>

        <fieldset disabled={isSubmitting}>
          <legend>Account</legend>
          <Field
            label="Username"
            error={errors.username}
            hint="3–24 characters: a–z, 0–9 and _"
          >
            {(props) => (
              <input
                {...props}
                {...register('username')}
                autoComplete="off"
                spellCheck={false}
              />
            )}
          </Field>
          <Field label="Email" error={errors.email}>
            {(props) => (
              <input
                {...props}
                {...register('email')}
                type="email"
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="Country" error={errors.country}>
            {(props) => (
              <select {...props} {...register('country')}>
                <option value="" disabled>
                  Choose…
                </option>
                {COUNTRIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Registered on" error={errors.registeredAt}>
            {(props) => (
              <input
                {...props}
                {...register('registeredAt')}
                type="date"
                max={todayIso()}
              />
            )}
          </Field>
        </fieldset>

        <fieldset disabled={isSubmitting}>
          <legend>Standing</legend>
          <Field label="Status" error={errors.status}>
            {(props) => (
              <select {...props} {...register('status')}>
                {NEW_PLAYER_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="VIP tier" error={errors.vipTier}>
            {(props) => (
              <select {...props} {...register('vipTier')}>
                {VIP_TIERS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            )}
          </Field>
          <Field
            label="Risk score"
            error={errors.riskScore}
            hint="0–100. Amber from 45, red from 75"
          >
            {(props) => (
              <input
                {...props}
                {...register('riskScore', { valueAsNumber: true })}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
              />
            )}
          </Field>
        </fieldset>

        {errors.root && (
          <p className={form.formError} role="alert">
            {errors.root.message}
          </p>
        )}

        <footer>
          <Link className={form.secondary} to="/players">
            Cancel
          </Link>
          <button
            type="submit"
            className={form.primary}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Saving…' : 'Create player'}
          </button>
        </footer>
      </form>
      <UnsavedChangesDialog blocker={blocker} />
    </>
  )
}
