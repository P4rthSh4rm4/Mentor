import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  Clock,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/contexts/AuthContext'
import { requireSupabase, supabase } from '@/lib/supabase'
import { formatDateTime } from '@/lib/utils'
import type { AvailabilitySlot, MentorProfile, Mentorship, Session } from '@/types/database'

export function StudentSessionsPage() {
  const { user, profile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [mentorships, setMentorships] = useState<Mentorship[]>([])
  const [mentorProfiles, setMentorProfiles] = useState<Record<string, MentorProfile>>({})
  const [sessions, setSessions] = useState<Session[]>([])

  const [bookOpen, setBookOpen] = useState(false)
  const [selectedMentorshipId, setSelectedMentorshipId] = useState('')
  const [title, setTitle] = useState('1:1 Mentoring Session')
  const [scheduledAt, setScheduledAt] = useState('')
  const [duration, setDuration] = useState('45')
  const [booking, setBooking] = useState(false)

  const [rescheduleSession, setRescheduleSession] = useState<Session | null>(null)
  const [newDateTime, setNewDateTime] = useState('')
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const fetchAll = async () => {
    if (!user || !supabase) {
      setLoading(false)
      return
    }
    setLoading(true)
    const [{ data: msData }, { data: sData }] = await Promise.all([
      supabase
        .from('mentorships')
        .select('*, mentor:profiles!mentorships_mentor_id_fkey(*)')
        .eq('student_id', user.id)
        .eq('status', 'active'),
      supabase
        .from('sessions')
        .select('*, mentor:profiles!sessions_mentor_id_fkey(*)')
        .eq('student_id', user.id)
        .order('scheduled_at', { ascending: true }),
    ])

    const activeMs = (msData as unknown as Mentorship[]) ?? []
    setMentorships(activeMs)
    if (activeMs.length > 0 && !selectedMentorshipId) {
      setSelectedMentorshipId(activeMs[0].id)
    }

    if (activeMs.length > 0) {
      const mentorIds = activeMs.map((m) => m.mentor_id)
      const { data: mpData } = await supabase
        .from('mentor_profiles')
        .select('*')
        .in('user_id', mentorIds)
      const map: Record<string, MentorProfile> = {}
      ;(mpData as MentorProfile[] | null)?.forEach((mp) => {
        map[mp.user_id] = mp
      })
      setMentorProfiles(map)
    }

    setSessions((sData as unknown as Session[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    fetchAll()
  }, [user])

  const selectedMentorship = mentorships.find((m) => m.id === selectedMentorshipId)
  const mentorSlots: AvailabilitySlot[] = useMemo(() => {
    if (!selectedMentorship) return []
    return mentorProfiles[selectedMentorship.mentor_id]?.availability ?? []
  }, [selectedMentorship, mentorProfiles])

  const handleBookSession = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !selectedMentorship || !scheduledAt) {
      toast.error('Please select a mentor and date/time.')
      return
    }
    setBooking(true)
    try {
      const client = requireSupabase()
      const isoDate = new Date(scheduledAt).toISOString()
      const { data, error } = await client
        .from('sessions')
        .insert({
          mentorship_id: selectedMentorship.id,
          student_id: user.id,
          mentor_id: selectedMentorship.mentor_id,
          title: title.trim() || '1:1 Mentoring Session',
          scheduled_at: isoDate,
          duration: Number(duration),
          status: 'pending',
        })
        .select('*, mentor:profiles!sessions_mentor_id_fkey(*)')
        .single()

      if (error) throw error
      setSessions((prev) => [...prev, data as unknown as Session])

      await client.rpc('create_notification_for_user', {
        p_user_id: selectedMentorship.mentor_id,
        p_title: 'New Session Booking Request',
        p_description: `${profile?.full_name ?? 'A student'} requested a ${duration}-min session.`,
        p_link: '/mentor/sessions',
      })

      toast.success('Session booking request submitted!')
      setBookOpen(false)
      setScheduledAt('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to book session')
    } finally {
      setBooking(false)
    }
  }

  const handleCancel = async (sessionId: string) => {
    setUpdatingId(sessionId)
    try {
      const client = requireSupabase()
      const { error } = await client
        .from('sessions')
        .update({ status: 'cancelled' })
        .eq('id', sessionId)
      if (error) throw error
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, status: 'cancelled' } : s))
      )
      toast.success('Session cancelled')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel session')
    } finally {
      setUpdatingId(null)
    }
  }

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rescheduleSession || !newDateTime) return
    setUpdatingId(rescheduleSession.id)
    try {
      const client = requireSupabase()
      const iso = new Date(newDateTime).toISOString()
      const { error } = await client
        .from('sessions')
        .update({ scheduled_at: iso, status: 'rescheduled' })
        .eq('id', rescheduleSession.id)
      if (error) throw error

      setSessions((prev) =>
        prev.map((s) =>
          s.id === rescheduleSession.id
            ? { ...s, scheduled_at: iso, status: 'rescheduled' }
            : s
        )
      )
      toast.success('Session rescheduled')
      setRescheduleSession(null)
      setNewDateTime('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reschedule session')
    } finally {
      setUpdatingId(null)
    }
  }

  const upcoming = sessions.filter(
    (s) => s.status === 'pending' || s.status === 'confirmed' || s.status === 'rescheduled'
  )
  const completed = sessions.filter(
    (s) => s.status === 'completed' || s.status === 'cancelled'
  )

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  if (mentorships.length === 0) {
    return (
      <EmptyState
        icon={Calendar}
        title="Connect with a mentor to book sessions"
        description="Once a mentor accepts your request, their weekly availability slots and 1:1 booking calendar will appear here."
        action={
          <Button asChild variant="gradient">
            <Link to="/student/mentors">Find a Mentor</Link>
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      {/* Header + Mentor Available Slots */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Mentoring Sessions</h2>
          <p className="text-sm text-muted-foreground">
            View your mentor&apos;s availability and manage 1:1 bookings
          </p>
        </div>
        <Button variant="gradient" onClick={() => setBookOpen(true)}>
          <Plus className="h-4 w-4" />
          Book New Session
        </Button>
      </div>

      {/* Mentor Weekly Availability Slots */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            Mentor Available Time Slots
          </CardTitle>
          <CardDescription>
            {selectedMentorship?.mentor?.full_name}&apos;s published weekly availability
          </CardDescription>
        </CardHeader>
        <CardContent>
          {mentorSlots.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Your mentor has not published recurring slots yet — you can still propose any
              preferred date and time when booking.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {mentorSlots.map((slot) => (
                <div
                  key={slot.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-secondary/40 px-3.5 py-2 text-xs font-medium"
                >
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  <span>
                    {slot.day}: {slot.startTime} – {slot.endTime}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sessions Tabs */}
      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
          <TabsTrigger value="history">Completed &amp; Past ({completed.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="space-y-3">
          {upcoming.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No upcoming sessions"
              description="Book a 1:1 session with your mentor to review goals or get code feedback."
              action={
                <Button variant="outline" onClick={() => setBookOpen(true)}>
                  Schedule a Session
                </Button>
              }
            />
          ) : (
            upcoming.map((s) => (
              <Card key={s.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold">{s.title}</h3>
                      <Badge
                        variant={
                          s.status === 'confirmed'
                            ? 'success'
                            : s.status === 'rescheduled'
                            ? 'violet'
                            : 'warning'
                        }
                        className="capitalize"
                      >
                        {s.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Mentor: {s.mentor?.full_name} · {formatDateTime(s.scheduled_at)} ·{' '}
                      {s.duration} min
                    </p>
                    {s.meeting_link && (
                      <a
                        href={s.meeting_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-primary hover:underline"
                      >
                        Join Meeting Link <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={updatingId === s.id}
                      onClick={() => setRescheduleSession(s)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Reschedule
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      disabled={updatingId === s.id}
                      onClick={() => handleCancel(s.id)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-3">
          {completed.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No past sessions yet"
              description="Completed or cancelled sessions will appear here."
            />
          ) : (
            completed.map((s) => (
              <Card key={s.id}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{s.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Mentor: {s.mentor?.full_name} · {formatDateTime(s.scheduled_at)} ·{' '}
                        {s.duration} min
                      </p>
                    </div>
                    <Badge
                      variant={s.status === 'completed' ? 'success' : 'destructive'}
                      className="capitalize"
                    >
                      {s.status}
                    </Badge>
                  </div>
                  {s.session_notes && (
                    <p className="mt-3 rounded-xl bg-secondary/50 p-3 text-xs text-muted-foreground">
                      <strong>Session Notes:</strong> {s.session_notes}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Book Dialog */}
      <Dialog open={bookOpen} onOpenChange={setBookOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Book 1:1 Mentoring Session</DialogTitle>
            <DialogDescription>
              Propose a date and time for your session. Your mentor will confirm and share a
              meeting link.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleBookSession} className="space-y-4">
            <div className="space-y-2">
              <Label>Mentor</Label>
              <Select
                value={selectedMentorshipId}
                onValueChange={setSelectedMentorshipId}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {mentorships.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.mentor?.full_name || 'Mentor'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sessionTitle">Agenda / Topic</Label>
              <Input
                id="sessionTitle"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sessionTime">Date &amp; Time</Label>
                <Input
                  id="sessionTime"
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Duration</Label>
                <Select value={duration} onValueChange={setDuration}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="45">45 minutes</SelectItem>
                    <SelectItem value="60">60 minutes</SelectItem>
                    <SelectItem value="90">90 minutes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBookOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" disabled={booking}>
                {booking && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Booking
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reschedule Dialog */}
      <Dialog
        open={Boolean(rescheduleSession)}
        onOpenChange={() => setRescheduleSession(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reschedule Session</DialogTitle>
            <DialogDescription>
              Pick a new date and time for “{rescheduleSession?.title}”.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReschedule} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="newTime">New Date &amp; Time</Label>
              <Input
                id="newTime"
                type="datetime-local"
                value={newDateTime}
                onChange={(e) => setNewDateTime(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRescheduleSession(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={Boolean(updatingId)}>
                {updatingId && <Loader2 className="h-4 w-4 animate-spin" />}
                Save New Time
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
