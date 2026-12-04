import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, requireSupabase, supabase } from '@/lib/supabase'
import type { MentorProfile, Profile, StudentProfile, UserRole } from '@/types/database'

interface AuthContextValue {
  user: User | null
  session: Session | null
  profile: Profile | null
  studentProfile: StudentProfile | null
  mentorProfile: MentorProfile | null
  loading: boolean
  isConfigured: boolean
  needsProfileSetup: boolean
  refreshProfile: () => Promise<void>
  signUp: (params: {
    email: string
    password: string
    fullName: string
    role: UserRole
  }) => Promise<{ needsEmailConfirmation: boolean }>
  signIn: (params: {
    email: string
    password: string
    expectedRole: UserRole
  }) => Promise<Profile>
  signOut: () => Promise<void>
  sendPasswordReset: (email: string) => Promise<void>
  resendVerificationEmail: (email: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null)
  const [mentorProfile, setMentorProfile] = useState<MentorProfile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfiles = useCallback(
    async (userId: string): Promise<{ profile: Profile | null; error?: string }> => {
      if (!supabase) return { profile: null, error: 'Supabase client is not configured.' }

      const { data: profileData, error: profileErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (profileErr) {
        console.error('Error fetching profile:', profileErr.message)
        return { profile: null, error: profileErr.message }
      }

      if (!profileData) {
        setProfile(null)
        setStudentProfile(null)
        setMentorProfile(null)
        return { profile: null }
      }

      const typedProfile = profileData as Profile
      setProfile(typedProfile)

      if (typedProfile.role === 'student') {
        const { data: sp } = await supabase
          .from('student_profiles')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle()
        setStudentProfile((sp as StudentProfile) ?? null)
        setMentorProfile(null)
      } else {
        const { data: mp } = await supabase
          .from('mentor_profiles')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle()
        setMentorProfile((mp as MentorProfile) ?? null)
        setStudentProfile(null)
      }

      return { profile: typedProfile }
    },
    []
  )

  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      await loadProfiles(user.id)
    }
  }, [loadProfiles, user?.id])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let active = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      setUser(data.session?.user ?? null)
      if (data.session?.user) {
        await loadProfiles(data.session.user.id)
      }
      if (active) setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      if (nextSession?.user) {
        await loadProfiles(nextSession.user.id)
      } else {
        setProfile(null)
        setStudentProfile(null)
        setMentorProfile(null)
      }
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [loadProfiles])

  const signUp: AuthContextValue['signUp'] = async ({ email, password, fullName, role }) => {
    const client = requireSupabase()
    const redirectTo = `${window.location.origin}/${role}/setup`
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: {
          full_name: fullName.trim(),
          role,
        },
      },
    })

    if (error) throw error

    if (data.session && data.user) {
      await loadProfiles(data.user.id)
      return { needsEmailConfirmation: false }
    }

    return { needsEmailConfirmation: true }
  }

  const signIn: AuthContextValue['signIn'] = async ({ email, password, expectedRole }) => {
    const client = requireSupabase()
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw error
    if (!data.user) throw new Error('Authentication failed. Please try again.')

    let { profile: loaded, error: loadErr } = await loadProfiles(data.user.id)

    // If user existed in auth.users before SQL trigger was installed, try provisioning via RPC
    if (!loaded && !loadErr) {
      const metaRole = data.user.user_metadata?.role
      const fallbackRole: UserRole =
        metaRole === 'mentor' || metaRole === 'student' ? metaRole : expectedRole
      const fallbackName =
        (data.user.user_metadata?.full_name as string | undefined) ||
        data.user.email?.split('@')[0] ||
        'User'

      const { error: rpcErr } = await client.rpc('ensure_user_profile', {
        p_role: fallbackRole,
        p_full_name: fallbackName,
      })

      if (!rpcErr) {
        const retry = await loadProfiles(data.user.id)
        loaded = retry.profile
        loadErr = retry.error
      }
    }

    if (loadErr) {
      await client.auth.signOut()
      throw new Error(`Database profile error: ${loadErr}`)
    }

    if (!loaded) {
      await client.auth.signOut()
      throw new Error(
        `No ${expectedRole} profile was found for this account. Please register a new ${expectedRole} account on the Sign Up tab.`
      )
    }

    if (loaded.role !== expectedRole) {
      await client.auth.signOut()
      setProfile(null)
      setStudentProfile(null)
      setMentorProfile(null)
      throw new Error(
        `This email is registered as a ${loaded.role}. Please sign in through the ${loaded.role} portal or use a different email for a ${expectedRole} account.`
      )
    }

    return loaded
  }

  const signOut = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setSession(null)
    setUser(null)
    setProfile(null)
    setStudentProfile(null)
    setMentorProfile(null)
  }

  const sendPasswordReset = async (email: string) => {
    const client = requireSupabase()
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    })
    if (error) throw error
  }

  const resendVerificationEmail = async (email: string) => {
    const client = requireSupabase()
    const { error } = await client.auth.resend({
      type: 'signup',
      email: email.trim(),
    })
    if (error) throw error
  }

  const needsProfileSetup = Boolean(
    profile &&
      ((profile.role === 'student' && (!studentProfile?.college || !studentProfile?.career_goals)) ||
        (profile.role === 'mentor' && (!mentorProfile?.bio || mentorProfile.expertise.length === 0)))
  )

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        studentProfile,
        mentorProfile,
        loading,
        isConfigured: isSupabaseConfigured,
        needsProfileSetup,
        refreshProfile,
        signUp,
        signIn,
        signOut,
        sendPasswordReset,
        resendVerificationEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
