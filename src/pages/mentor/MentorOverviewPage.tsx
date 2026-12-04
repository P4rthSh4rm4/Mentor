import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Inbox,
  Loader2,
  UserCheck,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { formatDateTime, getInitials } from '@/lib/utils'
import type { Mentorship, MentorshipRequest, Session } from '@/types/database'

export function MentorOverviewPage() {
  const { user, profile, mentorProfile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [mentorships, setMentorships] = useState<Mentorship[]>([])
  const [requests, setRequests] = useState<MentorshipRequest[]>([])
  const [sessions, setSessions] = useState<Session[]>([])

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false)
      return
    }
    const client = supabase

    const load = async () => {
      setLoading(true)
      const [mRes, rRes, sRes] = await Promise.all([
        client
          .from('mentorships')
          .select('*, student:profiles!mentorships_student_id_fkey(*)')
          .eq('mentor_id', user.id)
          .order('created_at', { ascending: false }),
        client
          .from('mentorship_requests')
          .select('*, student:profiles!mentorship_requests_student_id_fkey(*)')
          .eq('mentor_id', user.id)
          .eq('status', 'pending')
          .order('created_at', { ascending: false }),
        client
          .from('sessions')
          .select('*, student:profiles!sessions_student_id_fkey(*)')
          .eq('mentor_id', user.id)
          .order('scheduled_at', { ascending: true }),
      ])

      setMentorships((mRes.data as unknown as Mentorship[]) ?? [])
      setRequests((rRes.data as unknown as MentorshipRequest[]) ?? [])
      setSessions((sRes.data as unknown as Session[]) ?? [])
      setLoading(false)
    }

    load()
  }, [user])

  const activeMentees = useMemo(
    () => mentorships.filter((m) => m.status === 'active'),
    [mentorships]
  )

  const upcomingSessions = useMemo(
    () =>
      sessions.filter(
        (s) =>
          (s.status === 'pending' || s.status === 'confirmed' || s.status === 'rescheduled') &&
          new Date(s.scheduled_at).getTime() >= Date.now() - 3600_000
      ),
    [sessions]
  )

  const completedSessions = useMemo(
    () => sessions.filter((s) => s.status === 'completed'),
    [sessions]
  )

  const chartData = useMemo(
    () =>
      activeMentees.map((m) => ({
        name: m.student?.full_name?.split(' ')[0] || 'Student',
        progress: m.progress,
      })),
    [activeMentees]
  )

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-gradient-to-r from-violet-600/10 via-indigo-600/5 to-transparent p-6 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="violet">Mentor Overview</Badge>
            <Badge
              variant={
                mentorProfile?.verification_status === 'verified' ? 'success' : 'warning'
              }
              className="capitalize"
            >
              {mentorProfile?.verification_status ?? 'pending'} profile
            </Badge>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">
            Welcome back, {profile?.full_name?.split(' ')[0]}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor mentee progress, review pending requests, and manage upcoming sessions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button asChild variant="outline" size="sm">
            <Link to="/mentor/requests">
              <Inbox className="h-4 w-4" />
              Requests ({requests.length})
            </Link>
          </Button>
          <Button asChild variant="default" size="sm" className="bg-violet-600 hover:bg-violet-500">
            <Link to="/mentor/tasks">Assign Task</Link>
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Total Students</span>
              <Users className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 text-3xl font-bold">{mentorships.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Active Mentees</span>
              <UserCheck className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-3xl font-bold">{activeMentees.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Upcoming Sessions</span>
              <Calendar className="h-4 w-4 text-violet-500" />
            </div>
            <p className="mt-2 text-3xl font-bold">{upcomingSessions.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Completed Sessions</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-3xl font-bold">{completedSessions.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Pending Requests</span>
              <Inbox className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-3xl font-bold">{requests.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Progress Overview Chart + Student List */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Student Progress Overview</CardTitle>
            <CardDescription>
              Completion percentages across your active mentees
            </CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <div className="flex h-60 items-center justify-center text-sm text-muted-foreground">
                Accept mentorship requests to visualize student progress here.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <YAxis domain={[0, 100]} stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="progress" fill="#7c3aed" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Active Mentees</CardTitle>
              <CardDescription>Current learning progress</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/mentor/students">
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {activeMentees.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No active mentees yet.
              </p>
            ) : (
              <div className="space-y-4">
                {activeMentees.slice(0, 5).map((m) => (
                  <div key={m.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="h-7 w-7">
                          <AvatarImage src={m.student?.avatar_url ?? undefined} />
                          <AvatarFallback>{getInitials(m.student?.full_name)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{m.student?.full_name}</span>
                      </div>
                      <span className="text-xs font-semibold text-primary">
                        {m.progress}%
                      </span>
                    </div>
                    <Progress value={m.progress} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Sessions & Pending Requests */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming Sessions</CardTitle>
              <CardDescription>Scheduled or awaiting confirmation</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/mentor/sessions">
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {upcomingSessions.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No upcoming sessions scheduled.
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingSessions.slice(0, 4).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-border/70 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-medium">{s.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {s.student?.full_name} · {formatDateTime(s.scheduled_at)}
                      </p>
                    </div>
                    <Badge
                      variant={s.status === 'confirmed' ? 'success' : 'warning'}
                      className="capitalize"
                    >
                      {s.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Incoming Mentorship Requests</CardTitle>
              <CardDescription>Students waiting for your decision</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/mentor/requests">
                Review <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {requests.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No pending mentorship requests.
              </p>
            ) : (
              <div className="space-y-3">
                {requests.slice(0, 4).map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-border/70 p-3.5"
                  >
                    <p className="text-sm font-medium">{r.student?.full_name}</p>
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                      {r.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
