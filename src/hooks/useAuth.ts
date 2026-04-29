import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export type AuthState =
  | { status: 'loading' }
  | { status: 'unconfigured' }
  | { status: 'ready'; session: Session | null }
  | { status: 'error'; message: string }

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>(
    supabase ? { status: 'loading' } : { status: 'unconfigured' },
  )

  useEffect(() => {
    if (!supabase) return

    let cancelled = false

    async function bootstrap() {
      if (!supabase) return
      const { data, error } = await supabase.auth.getSession()
      if (cancelled) return
      if (error) {
        setState({ status: 'error', message: error.message })
        return
      }
      if (data.session) {
        setState({ status: 'ready', session: data.session })
        return
      }
      const anon = await supabase.auth.signInAnonymously()
      if (cancelled) return
      if (anon.error) {
        setState({
          status: 'error',
          message: anon.error.message.includes('Anonymous')
            ? 'Anonymous sign-in is disabled in the Supabase project. Enable it under Authentication → Providers → Anonymous.'
            : anon.error.message,
        })
        return
      }
      setState({ status: 'ready', session: anon.data.session })
    }

    bootstrap()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ status: 'ready', session })
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [])

  return state
}
