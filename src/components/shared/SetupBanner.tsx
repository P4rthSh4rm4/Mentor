import { AlertTriangle } from 'lucide-react'
import { isSupabaseConfigured } from '@/lib/supabase'

export function SetupBanner() {
  if (isSupabaseConfigured) return null

  return (
    <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Supabase Backend Not Connected:</strong> Copy{' '}
            <code className="rounded bg-amber-500/20 px-1 py-0.5">.env.example</code> to{' '}
            <code className="rounded bg-amber-500/20 px-1 py-0.5">.env</code> with your
            Supabase URL &amp; Anon Key and run{' '}
            <code className="rounded bg-amber-500/20 px-1 py-0.5">
              supabase/migrations/001_initial_schema.sql
            </code>{' '}
            to activate auth, database CRUD, storage, and realtime messaging.
          </span>
        </div>
      </div>
    </div>
  )
}
