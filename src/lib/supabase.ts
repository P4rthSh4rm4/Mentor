import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) as string | undefined

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Copy .env.example to .env and add your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
    )
  }
  return supabase
}

export async function uploadPrivateFile(
  bucket: 'resumes' | 'submissions' | 'attachments',
  userId: string,
  file: File
): Promise<{ path: string; name: string }> {
  const client = requireSupabase()
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const filePath = `${userId}/${Date.now()}-${safeName}`
  const { error } = await client.storage.from(bucket).upload(filePath, file, {
    upsert: true,
    contentType: file.type || undefined,
  })
  if (error) throw error
  return { path: filePath, name: file.name }
}

export async function getSignedFileUrl(
  bucket: 'resumes' | 'submissions' | 'attachments',
  path: string
): Promise<string> {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path
  }
  const client = requireSupabase()
  const { data, error } = await client.storage.from(bucket).createSignedUrl(path, 3600)
  if (error) throw error
  return data.signedUrl
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const client = requireSupabase()
  const ext = file.name.split('.').pop() || 'png'
  const filePath = `${userId}/avatar-${Date.now()}.${ext}`
  const { error } = await client.storage.from('avatars').upload(filePath, file, {
    upsert: true,
    contentType: file.type || undefined,
  })
  if (error) throw error
  const { data } = client.storage.from('avatars').getPublicUrl(filePath)
  return data.publicUrl
}
