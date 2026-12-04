import React, { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { SetupBanner } from '@/components/shared/SetupBanner'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import type { UserRole } from '@/types/database'

type AuthMode = 'login' | 'signup' | 'forgot'

export function AuthPortalPage({
  role,
  mode,
}: {
  role: UserRole
  mode: AuthMode
}) {
  const {
    profile,
    isConfigured,
    signIn,
    signUp,
    sendPasswordReset,
    resendVerificationEmail,
  } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [verificationSentTo, setVerificationSentTo] = useState<string | null>(null)
  const [resetSent, setResetSent] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null)

  if (profile) {
    return (
      <Navigate
        to={profile.role === 'mentor' ? '/mentor/dashboard' : '/student/dashboard'}
        replace
      />
    )
  }

  const isStudent = role === 'student'
  const otherRole: UserRole = isStudent ? 'mentor' : 'student'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setUnconfirmedEmail(null)

    if (!isConfigured) {
      const msg =
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.'
      setAuthError(msg)
      toast.error(msg)
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'login') {
        await signIn({ email, password, expectedRole: role })
        toast.success(`Welcome back to your ${role} workspace`)
        navigate(`/${role}/dashboard`)
      } else if (mode === 'signup') {
        if (fullName.trim().length < 2) {
          throw new Error('Please enter your full name (at least 2 characters).')
        }
        if (password.length < 8) {
          throw new Error('Password must be at least 8 characters long.')
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.')
        }

        const { needsEmailConfirmation } = await signUp({
          email,
          password,
          fullName,
          role,
        })

        if (needsEmailConfirmation) {
          setVerificationSentTo(email.trim())
          toast.success('Verification email sent! Check your inbox to activate your account.')
        } else {
          toast.success('Account created! Let’s complete your profile setup.')
          navigate(`/${role}/setup`)
        }
      } else {
        await sendPasswordReset(email)
        setResetSent(true)
        toast.success('Password reset instructions sent to your email.')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authentication failed'
      setAuthError(message)
      if (message.toLowerCase().includes('email not confirmed')) {
        setUnconfirmedEmail(email.trim())
      }
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendVerification = async (targetEmail: string) => {
    if (!targetEmail) return
    try {
      await resendVerificationEmail(targetEmail)
      toast.success('Verification link resent to ' + targetEmail)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not resend verification email')
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SetupBanner />

      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
        <BrandLogo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {!isStudent && (
            <Button asChild variant="ghost" size="sm">
              <Link to="/for-mentors">Mentor Overview</Link>
            </Button>
          )}
          <Button asChild variant="ghost" size="sm">
            <Link to="/">
              <ArrowLeft className="h-4 w-4" />
              Home
            </Link>
          </Button>
        </div>
      </div>

      <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-14">
        {/* Left info panel */}
        <div className="space-y-5 lg:col-span-5">
          {/* Role Portal Switcher */}
          <div className="inline-flex rounded-xl border border-border bg-secondary/60 p-1">
            <Link
              to={`/student/${mode === 'forgot' ? 'login' : mode}`}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all',
                isStudent
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Student Portal
            </Link>
            <Link
              to={`/mentor/${mode === 'forgot' ? 'login' : mode}`}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all',
                !isStudent
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Award className="h-3.5 w-3.5" />
              Mentor Portal
            </Link>
          </div>

          <h1 className="text-3xl font-bold tracking-tight">
            {mode === 'login' &&
              (isStudent ? 'Sign in to Student Workspace' : 'Sign in to Mentor Workspace')}
            {mode === 'signup' &&
              (isStudent
                ? 'Start Learning with Top Mentors'
                : 'Register as a Mentor')}
            {mode === 'forgot' && 'Reset Your Password'}
          </h1>

          <p className="text-sm leading-relaxed text-muted-foreground">
            {isStudent
              ? 'Find verified industry mentors, book 1:1 sessions, submit assignments, and track your career growth.'
              : 'Manage mentees, publish weekly availability slots, assign tasks, review submissions, and track student progress.'}
          </p>

          <div className="space-y-2.5 rounded-2xl border border-border bg-card/70 p-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Separate Role Accounts
            </div>
            <p>
              Student and Mentor accounts are isolated by role. Need to{' '}
              <Link
                to={`/${role}/${mode === 'signup' ? 'login' : 'signup'}`}
                className="font-medium text-primary hover:underline"
              >
                {mode === 'signup' ? `sign in as ${role}` : `create a new ${role} account`}
              </Link>{' '}
              or switch to the{' '}
              <Link
                to={`/${otherRole}/${mode === 'forgot' ? 'login' : mode}`}
                className="font-medium text-primary hover:underline"
              >
                {otherRole} portal
              </Link>
              ?
            </p>
          </div>
        </div>

        {/* Right card */}
        <Card
          className={cn(
            'lg:col-span-7 shadow-card',
            !isStudent && 'border-violet-500/30'
          )}
        >
          <CardHeader>
            {/* Quick Sign In / Sign Up Switcher inside Card */}
            {mode !== 'forgot' && (
              <div className="mb-3 grid grid-cols-2 rounded-xl bg-secondary/70 p-1">
                <Link
                  to={`/${role}/login`}
                  onClick={() => {
                    setAuthError(null)
                    setVerificationSentTo(null)
                  }}
                  className={cn(
                    'rounded-lg py-1.5 text-center text-xs font-semibold transition-all',
                    mode === 'login'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {isStudent ? 'Student Sign In' : 'Mentor Sign In'}
                </Link>
                <Link
                  to={`/${role}/signup`}
                  onClick={() => {
                    setAuthError(null)
                    setVerificationSentTo(null)
                  }}
                  className={cn(
                    'rounded-lg py-1.5 text-center text-xs font-semibold transition-all',
                    mode === 'signup'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {isStudent ? 'Student Sign Up' : 'Mentor Sign Up'}
                </Link>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-xl">
                {mode === 'login' && `${isStudent ? 'Student' : 'Mentor'} Sign In`}
                {mode === 'signup' && `Create ${isStudent ? 'Student' : 'Mentor'} Account`}
                {mode === 'forgot' && 'Forgot Password'}
              </CardTitle>
              <Badge variant={isStudent ? 'default' : 'violet'} className="capitalize">
                {role}
              </Badge>
            </div>
            <CardDescription>
              {mode === 'login' &&
                `Enter your ${role} credentials to access the ${role} dashboard.`}
              {mode === 'signup' &&
                `Register a new ${role} account. You will verify your email and complete your ${role} profile.`}
              {mode === 'forgot' &&
                'Enter your registered email address and we will send a recovery link.'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {authError && (
              <div className="mb-4 space-y-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs text-destructive">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Unable to sign in</p>
                    <p className="mt-0.5 leading-relaxed">{authError}</p>
                  </div>
                </div>
                {unconfirmedEmail && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-1 border-destructive/40 text-foreground"
                    onClick={() => handleResendVerification(unconfirmedEmail)}
                  >
                    Resend Confirmation Email to {unconfirmedEmail}
                  </Button>
                )}
              </div>
            )}

            {verificationSentTo ? (
              <div className="space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5">
                <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300">
                  <Mail className="h-5 w-5" />
                  <h3 className="font-semibold">Verify your email address</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  We sent a confirmation link to{' '}
                  <strong className="text-foreground">{verificationSentTo}</strong>. Click the
                  link in your inbox to verify your email and launch your {role} profile setup.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleResendVerification(verificationSentTo)}
                  >
                    Resend verification email
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setVerificationSentTo(null)
                      navigate(`/${role}/login`)
                    }}
                  >
                    Go to {isStudent ? 'Student' : 'Mentor'} Sign In
                  </Button>
                </div>
              </div>
            ) : resetSent ? (
              <div className="space-y-4 rounded-xl border border-primary/30 bg-primary/5 p-5">
                <div className="flex items-center gap-2 text-primary">
                  <CheckCircle2 className="h-5 w-5" />
                  <h3 className="font-semibold">Recovery email sent</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  Check <strong>{email}</strong> for a password reset link.
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link to={`/${role}/login`}>Return to Sign In</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full Name</Label>
                    <Input
                      id="fullName"
                      placeholder={isStudent ? 'e.g., Rohan Kapoor' : 'e.g., Aarav Mehta'}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                {mode !== 'forgot' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      {mode === 'login' && (
                        <Link
                          to={`/${role}/forgot-password`}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Forgot password?
                        </Link>
                      )}
                    </div>
                    <Input
                      id="password"
                      type="password"
                      placeholder={mode === 'signup' ? 'Minimum 8 characters' : '••••••••'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                )}

                {mode === 'signup' && (
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm Password</Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  variant={isStudent ? 'gradient' : 'default'}
                  className={cn('w-full', !isStudent && 'bg-violet-600 hover:bg-violet-500')}
                  disabled={submitting || !isConfigured}
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {mode === 'login' && `Sign In as ${isStudent ? 'Student' : 'Mentor'}`}
                  {mode === 'signup' && `Register as ${isStudent ? 'Student' : 'Mentor'}`}
                  {mode === 'forgot' && 'Send Reset Link'}
                </Button>

                <div className="pt-2 text-center text-xs text-muted-foreground">
                  {mode === 'login' && (
                    <>
                      Don&apos;t have a {role} account yet?{' '}
                      <Link
                        to={`/${role}/signup`}
                        className="font-medium text-primary hover:underline"
                      >
                        Create a {role} account
                      </Link>
                    </>
                  )}
                  {mode === 'signup' && (
                    <>
                      Already registered as a {role}?{' '}
                      <Link
                        to={`/${role}/login`}
                        className="font-medium text-primary hover:underline"
                      >
                        Sign in
                      </Link>
                    </>
                  )}
                  {mode === 'forgot' && (
                    <>
                      Remembered your password?{' '}
                      <Link
                        to={`/${role}/login`}
                        className="font-medium text-primary hover:underline"
                      >
                        Back to login
                      </Link>
                    </>
                  )}
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
