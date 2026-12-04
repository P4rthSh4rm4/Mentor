import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import type { UserRole } from '@/types/database'

interface ProtectedRouteProps {
  allowedRole: UserRole
  allowIncompleteSetup?: boolean
  children: React.ReactNode
}

export function ProtectedRoute({
  allowedRole,
  allowIncompleteSetup = false,
  children,
}: ProtectedRouteProps) {
  const { user, profile, loading, needsProfileSetup, isConfigured } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Verifying secure session...</p>
        </div>
      </div>
    )
  }

  if (!isConfigured || !user || !profile) {
    return (
      <Navigate
        to={allowedRole === 'student' ? '/student/login' : '/mentor/login'}
        state={{ from: location.pathname }}
        replace
      />
    )
  }

  if (profile.role !== allowedRole) {
    return (
      <Navigate
        to={profile.role === 'student' ? '/student/dashboard' : '/mentor/dashboard'}
        replace
      />
    )
  }

  if (!allowIncompleteSetup && needsProfileSetup && !location.pathname.endsWith('/setup')) {
    return <Navigate to={`/${allowedRole}/setup`} replace />
  }

  return <>{children}</>
}
