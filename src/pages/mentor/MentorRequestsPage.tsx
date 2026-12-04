import { useEffect, useState } from 'react'
import { Check, Inbox, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/contexts/AuthContext'
import { requireSupabase, supabase } from '@/lib/supabase'
import { formatRelativeTime, getInitials } from '@/lib/utils'
import type { MentorshipRequest, Profile, StudentProfile } from '@/types/database'

interface EnrichedRequest extends MentorshipRequest {
  student?: Profile
  studentDetails?: StudentProfile | null
}

export function MentorRequestsPage() {
  const { user, profile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [requests, setRequests] = useState<EnrichedRequest[]>([])
  const [processingId, setProcessingId] = useState<string | null>(null)

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false)
      return
    }
    const client = supabase

    const load = async () => {
      setLoading(true)
      const { data, error } = await client
        .from('mentorship_requests')
        .select('*, student:profiles!mentorship_requests_student_id_fkey(*)')
        .eq('mentor_id', user.id)
        .order('created_at', { ascending: false })

      if (error) {
        toast.error(error.message)
      } else if (data) {
        const rows = data as unknown as MentorshipRequest[]
        const studentIds = rows.map((r) => r.student_id)
        const spMap: Record<string, StudentProfile> = {}

        if (studentIds.length > 0) {
          const { data: spData } = await client
            .from('student_profiles')
            .select('*')
            .in('user_id', studentIds)
          ;(spData as StudentProfile[] | null)?.forEach((sp) => {
            spMap[sp.user_id] = sp
          })
        }

        setRequests(
          rows.map((r) => ({
            ...r,
            studentDetails: spMap[r.student_id] ?? null,
          }))
        )
      }
      setLoading(false)
    }

    load()
  }, [user])

  const handleAccept = async (req: EnrichedRequest) => {
    setProcessingId(req.id)
    try {
      const client = requireSupabase()
      const { error } = await client.rpc('accept_mentorship_request', {
        p_request_id: req.id,
      })
      if (error) throw error

      setRequests((prev) =>
        prev.map((r) => (r.id === req.id ? { ...r, status: 'accepted' } : r))
      )
      toast.success(`Accepted ${req.student?.full_name ?? 'student'} into your mentees!`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to accept request')
    } finally {
      setProcessingId(null)
    }
  }

  const handleReject = async (req: EnrichedRequest) => {
    setProcessingId(req.id)
    try {
      const client = requireSupabase()
      const { error } = await client
        .from('mentorship_requests')
        .update({ status: 'rejected' })
        .eq('id', req.id)
      if (error) throw error

      await client.rpc('create_notification_for_user', {
        p_user_id: req.student_id,
        p_title: 'Mentorship Request Update',
        p_description: `${profile?.full_name ?? 'A mentor'} declined your mentorship request at this time.`,
        p_link: '/student/mentors',
      })

      setRequests((prev) =>
        prev.map((r) => (r.id === req.id ? { ...r, status: 'rejected' } : r))
      )
      toast.success('Request declined')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to decline request')
    } finally {
      setProcessingId(null)
    }
  }

  const pending = requests.filter((r) => r.status === 'pending')
  const processed = requests.filter((r) => r.status !== 'pending')

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Mentorship Requests</h2>
        <p className="text-sm text-muted-foreground">
          Review student introductions, goals, and backgrounds before accepting
        </p>
      </div>

      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">Pending ({pending.length})</TabsTrigger>
          <TabsTrigger value="processed">Reviewed ({processed.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-4">
          {pending.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No pending requests"
              description="Incoming mentorship requests from students will appear here."
            />
          ) : (
            pending.map((req) => (
              <Card key={req.id}>
                <CardContent className="p-6 space-y-4">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="flex items-center gap-3.5">
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={req.student?.avatar_url ?? undefined} />
                        <AvatarFallback>{getInitials(req.student?.full_name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className="font-semibold">{req.student?.full_name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {req.studentDetails?.college || 'Student'} ·{' '}
                          {req.studentDetails?.degree || 'Learner'} ·{' '}
                          {formatRelativeTime(req.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        disabled={processingId === req.id}
                        onClick={() => handleReject(req)}
                      >
                        <X className="h-4 w-4" />
                        Decline
                      </Button>
                      <Button
                        size="sm"
                        className="bg-violet-600 hover:bg-violet-500"
                        disabled={processingId === req.id}
                        onClick={() => handleAccept(req)}
                      >
                        {processingId === req.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                        Accept Mentee
                      </Button>
                    </div>
                  </div>

                  {req.goals && (
                    <div className="rounded-xl bg-secondary/40 p-3 text-xs">
                      <span className="font-semibold text-foreground">Goals: </span>
                      <span className="text-muted-foreground">{req.goals}</span>
                    </div>
                  )}

                  <p className="text-sm leading-relaxed text-foreground/90">{req.message}</p>

                  {req.studentDetails?.skills && req.studentDetails.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {req.studentDetails.skills.map((s) => (
                        <Badge key={s} variant="secondary" className="text-[11px]">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="processed" className="space-y-3">
          {processed.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No reviewed requests yet"
              description="Accepted and declined requests appear here for your records."
            />
          ) : (
            processed.map((req) => (
              <Card key={req.id}>
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="font-semibold">{req.student?.full_name}</p>
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      {req.message}
                    </p>
                  </div>
                  <Badge
                    variant={req.status === 'accepted' ? 'success' : 'destructive'}
                    className="capitalize"
                  >
                    {req.status}
                  </Badge>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
