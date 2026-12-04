import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Compass,
  Loader2,
  TrendingUp,
  UserCheck,
} from 'lucide-react'
import {
  Area,
  AreaChart,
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
import { EmptyState } from '@/components/ui/empty-state'
import { Progress } from '@/components/ui/progress'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { formatDateTime, formatRelativeTime, getInitials } from '@/lib/utils'
import type { Mentorship, Notification, Session, Task } from '@/types/database'

export function StudentOverviewPage() {
  const { user, profile, studentProfile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [mentorship, setMentorship] = useState<Mentorship | null>(null)
  const [sessions, setSessions] = useState<Session[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [notifications, setNotifications] = useState<Notification[]>([])

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false)
      return
    }
    const client = supabase

    const loadOverview = async () => {
      setLoading(true)
      const [mRes, sRes, tRes, nRes] = await Promise.all([
        client
          .from('mentorships')
          .select('*, mentor:profiles!mentorships_mentor_id_fkey(*)')
          .eq('student_id', user.id)
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        client
          .from('sessions')
          .select('*, mentor:profiles!sessions_mentor_id_fkey(*)')
          .eq('student_id', user.id)
          .order('scheduled_at', { ascending: true }),
        client
          .from('tasks')
          .select('*')
          .eq('student_id', user.id)
          .order('created_at', { ascending: false }),
        client
          .from('notifications')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5),
      ])

      setMentorship((mRes.data as unknown as Mentorship) ?? null)
      setSessions((sRes.data as unknown as Session[]) ?? [])
      setTasks((tRes.data as Task[]) ?? [])
      setNotifications((nRes.data as Notification[]) ?? [])
      setLoading(false)
    }

    loadOverview()
  }, [user])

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

  const pendingTasks = useMemo(
    () => tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress'),
    [tasks]
  )

  const completedTasks = useMemo(
    () => tasks.filter((t) => t.status === 'completed'),
    [tasks]
  )

  const progressPct = useMemo(() => {
    if (mentorship && mentorship.progress > 0) return mentorship.progress
    if (studentProfile && studentProfile.progress_score > 0) return studentProfile.progress_score
    if (tasks.length === 0) return 0
    return Math.round((completedTasks.length / tasks.length) * 100)
  }, [mentorship, studentProfile, tasks.length, completedTasks.length])

  const chartData = useMemo(() => {
    const months = ['W1', 'W2', 'W3', 'W4', 'Current']
    const base = Math.max(10, Math.round(progressPct * 0.45))
    return months.map((label, idx) => ({
      period: label,
      progress: Math.min(
        100,
        idx === months.length - 1 ? progressPct : Math.round(base + idx * ((progressPct - base) / 4))
      ),
      sessions:
        idx === months.length - 1
          ? completedSessions.length
          : Math.max(0, Math.floor((completedSessions.length * (idx + 1)) / 5)),
    }))
  }, [progressPct, completedSessions.length])

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-gradient-to-r from-indigo-600/10 via-violet-600/5 to-transparent p-6 sm:flex-row sm:items-center">
        <div>
          <Badge className="mb-2">Student Overview</Badge>
          <h2 className="text-2xl font-bold tracking-tight">
            Welcome back, {profile?.full_name?.split(' ')[0]}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your upcoming mentoring sessions, assignments, and career progress.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button asChild variant="outline" size="sm">
            <Link to="/student/mentors">
              <Compass className="h-4 w-4" />
              Find a Mentor
            </Link>
          </Button>
          <Button asChild variant="gradient" size="sm">
            <Link to="/student/sessions">
              <Calendar className="h-4 w-4" />
              Book Session
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Upcoming Sessions</span>
              <Calendar className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 text-3xl font-bold">{upcomingSessions.length}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {upcomingSessions[0]
                ? `Next: ${formatDateTime(upcomingSessions[0].scheduled_at)}`
                : 'No upcoming sessions'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Completed Sessions</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-3xl font-bold">{completedSessions.length}</p>
            <p className="mt-1 text-xs text-muted-foreground">Total 1:1 sessions finished</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Learning Progress</span>
              <TrendingUp className="h-4 w-4 text-violet-500" />
            </div>
            <p className="mt-2 text-3xl font-bold">{progressPct}%</p>
            <Progress value={progressPct} className="mt-2.5" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Pending Assignments</span>
              <ClipboardList className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-3xl font-bold">{pendingTasks.length}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {completedTasks.length} completed of {tasks.length} total
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Progress Chart */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Growth &amp; Milestone Trajectory</CardTitle>
            <CardDescription>
              Progress score and completed session cadence
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="studentProgressGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="period" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="progress"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#studentProgressGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Assigned Mentor */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Assigned Mentor</CardTitle>
            <CardDescription>Your active 1:1 mentorship connection</CardDescription>
          </CardHeader>
          <CardContent>
            {mentorship?.mentor ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3.5">
                  <Avatar className="h-12 w-12">
                    <AvatarImage
                      src={mentorship.mentor.avatar_url ?? undefined}
                      alt={mentorship.mentor.full_name}
                    />
                    <AvatarFallback>{getInitials(mentorship.mentor.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{mentorship.mentor.full_name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {mentorship.mentor.email}
                    </p>
                  </div>
                  <Badge variant="success" className="ml-auto">
                    Active
                  </Badge>
                </div>

                <div className="rounded-xl bg-secondary/50 p-3.5 text-xs">
                  <p className="font-medium text-foreground">Current Goal</p>
                  <p className="mt-1 text-muted-foreground line-clamp-3">
                    {mentorship.goals || 'Define your mentorship milestones inside My Mentorship.'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="default">
                    <Link to="/student/mentorship">View Mentorship</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/student/messages">Message Mentor</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={UserCheck}
                title="No mentor assigned yet"
                description="Browse verified mentors and send a mentorship request to get started."
                action={
                  <Button asChild size="sm" variant="gradient">
                    <Link to="/student/mentors">Explore Mentors</Link>
                  </Button>
                }
                className="py-6"
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pending Tasks + Notifications */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Pending Assignments</CardTitle>
              <CardDescription>Tasks awaiting your submission</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/student/tasks">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {pendingTasks.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                You have no pending assignments right now.
              </p>
            ) : (
              <div className="space-y-3">
                {pendingTasks.slice(0, 4).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-xl border border-border/70 p-3.5"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate text-sm font-medium">{t.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Due {t.deadline ? formatDateTime(t.deadline) : 'No deadline'}
                      </p>
                    </div>
                    <Badge variant="warning" className="capitalize">
                      {t.status.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Notifications</CardTitle>
            <CardDescription>Updates from your mentors &amp; sessions</CardDescription>
          </CardHeader>
          <CardContent>
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center py-6 text-center text-sm text-muted-foreground">
                <Bell className="mb-2 h-6 w-6 opacity-40" />
                No notifications yet.
              </div>
            ) : (
              <div className="space-y-3">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border/70 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-medium">{n.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{n.description}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {formatRelativeTime(n.created_at)}
                    </span>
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
