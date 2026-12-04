import React, { useEffect, useState } from 'react'
import {
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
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
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { requireSupabase, supabase } from '@/lib/supabase'
import { formatDateTime, isValidUrl } from '@/lib/utils'
import type { AvailabilitySlot, Session } from '@/types/database'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function MentorSessionsPage() {
  const { user, mentorProfile, refreshProfile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [sessions, setSessions] = useState<Session[]>([])
  const [slots, setSlots] = useState<AvailabilitySlot[]>(mentorProfile?.availability ?? [])

  const [newDay, setNewDay] = useState('Monday')
  const [newStart, setNewStart] = useState('10:00')
  const [newEnd, setNewEnd] = useState('11:00')
  const [savingSlots, setSavingSlots] = useState(false)

  const [manageTarget, setManageTarget] = useState<Session | null>(null)
  const [meetingLink, setMeetingLink] = useState('')
  const [sessionNotes, setSessionNotes] = useState('')
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [savingSession, setSavingSession] = useState(false)

  useEffect(() => {
    setSlots(mentorProfile?.availability ?? [])
  }, [mentorProfile])

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false)
      return
    }
    const client = supabase

    const load = async () => {
      setLoading(true)
      const { data, error } = await client
        .from('sessions')
        .select('*, student:profiles!sessions_student_id_fkey(*)')
        .eq('mentor_id', user.id)
        .order('scheduled_at', { ascending: true })
      if (error) toast.error(error.message)
      else setSessions((data as unknown as Session[]) ?? [])
      setLoading(false)
    }

    load()
  }, [user])

  const persistSlots = async (nextSlots: AvailabilitySlot[]) => {
    if (!user) return
    setSavingSlots(true)
    try {
      const client = requireSupabase()
      const { error } = await client
        .from('mentor_profiles')
        .update({ availability: nextSlots })
        .eq('user_id', user.id)
      if (error) throw error
      setSlots(nextSlots)
      await refreshProfile()
      toast.success('Availability updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update availability')
    } finally {
      setSavingSlots(false)
    }
  }

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newStart >= newEnd) {
      toast.error('End time must be after start time.')
      return
    }
    const next: AvailabilitySlot[] = [
      ...slots,
      {
        id: crypto.randomUUID(),
        day: newDay,
        startTime: newStart,
        endTime: newEnd,
      },
    ]
    await persistSlots(next)
  }

  const handleRemoveSlot = async (slotId: string) => {
    await persistSlots(slots.filter((s) => s.id !== slotId))
  }

  const updateSessionStatus = async (
    s: Session,
    status: Session['status'],
    extra?: Partial<Session>
  ) => {
    setSavingSession(true)
    try {
      const client = requireSupabase()
      const payload = { status, ...extra }
      const { error } = await client.from('sessions').update(payload).eq('id', s.id)
      if (error) throw error

      setSessions((prev) =>
        prev.map((item) => (item.id === s.id ? { ...item, ...payload } : item))
      )

      await client.rpc('create_notification_for_user', {
        p_user_id: s.student_id,
        p_title: `Session ${status}`,
        p_description: `Your session "${s.title}" is now ${status}.`,
        p_link: '/student/sessions',
      })

      toast.success(`Session marked ${status}`)
      setManageTarget(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update session')
    } finally {
      setSavingSession(false)
    }
  }

  const openManageDialog = (s: Session) => {
    setManageTarget(s)
    setMeetingLink(s.meeting_link || '')
    setSessionNotes(s.session_notes || '')
    setRescheduleDate('')
  }

  const handleSaveManage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!manageTarget) return
    if (!isValidUrl(meetingLink)) {
      toast.error('Please enter a valid meeting URL starting with http:// or https://')
      return
    }
    const nextStatus = rescheduleDate ? 'rescheduled' : manageTarget.status
    const extra: Partial<Session> = {
      meeting_link: meetingLink.trim(),
      session_notes: sessionNotes.trim(),
      ...(rescheduleDate ? { scheduled_at: new Date(rescheduleDate).toISOString() } : {}),
    }
    await updateSessionStatus(manageTarget, nextStatus, extra)
  }

  const pendingSessions = sessions.filter((s) => s.status === 'pending')
  const activeSessions = sessions.filter(
    (s) => s.status === 'confirmed' || s.status === 'rescheduled'
  )
  const pastSessions = sessions.filter(
    (s) => s.status === 'completed' || s.status === 'cancelled'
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
      {/* Availability Slot Manager */}
      <Card>
        <CardHeader>
          <CardTitle>Weekly Availability Slots</CardTitle>
          <CardDescription>
            Publish open time windows so students know when to book 1:1 sessions
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleAddSlot} className="grid gap-3 sm:grid-cols-4">
            <Select value={newDay} onValueChange={setNewDay}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DAYS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="time"
              value={newStart}
              onChange={(e) => setNewStart(e.target.value)}
              required
            />
            <Input
              type="time"
              value={newEnd}
              onChange={(e) => setNewEnd(e.target.value)}
              required
            />
            <Button type="submit" variant="outline" disabled={savingSlots}>
              <Plus className="h-4 w-4" />
              Add Slot
            </Button>
          </form>

          {slots.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No recurring availability slots published yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-secondary/40 px-3 py-1.5 text-xs font-medium"
                >
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  <span>
                    {slot.day}: {slot.startTime} – {slot.endTime}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSlot(slot.id)}
                    className="rounded p-0.5 text-muted-foreground hover:text-destructive"
                    title="Remove slot"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Session Tabs */}
      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">Booking Requests ({pendingSessions.length})</TabsTrigger>
          <TabsTrigger value="active">Confirmed ({activeSessions.length})</TabsTrigger>
          <TabsTrigger value="history">Completed &amp; Past ({pastSessions.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-3">
          {pendingSessions.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No pending booking requests"
              description="New session requests from your mentees will appear here for approval."
            />
          ) : (
            pendingSessions.map((s) => (
              <Card key={s.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold">{s.title}</p>
                      <Badge variant="warning">Pending Approval</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Student: {s.student?.full_name} · {formatDateTime(s.scheduled_at)} ·{' '}
                      {s.duration} min
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive hover:text-destructive"
                      disabled={savingSession}
                      onClick={() => updateSessionStatus(s, 'cancelled')}
                    >
                      <X className="h-4 w-4" />
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      className="bg-violet-600 hover:bg-violet-500"
                      disabled={savingSession}
                      onClick={() => updateSessionStatus(s, 'confirmed')}
                    >
                      <Check className="h-4 w-4" />
                      Approve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openManageDialog(s)}>
                      Manage / Link
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="active" className="space-y-3">
          {activeSessions.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No confirmed upcoming sessions"
              description="Approved sessions appear here where you can attach meeting links and notes."
            />
          ) : (
            activeSessions.map((s) => (
              <Card key={s.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold">{s.title}</p>
                      <Badge
                        variant={s.status === 'confirmed' ? 'success' : 'violet'}
                        className="capitalize"
                      >
                        {s.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Student: {s.student?.full_name} · {formatDateTime(s.scheduled_at)} ·{' '}
                      {s.duration} min
                    </p>
                    {s.meeting_link && (
                      <a
                        href={s.meeting_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        Meeting Link <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => openManageDialog(s)}>
                      <RefreshCw className="h-3.5 w-3.5" />
                      Notes / Reschedule
                    </Button>
                    <Button
                      size="sm"
                      variant="default"
                      disabled={savingSession}
                      onClick={() => updateSessionStatus(s, 'completed')}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Mark Completed
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-3">
          {pastSessions.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No completed sessions yet"
              description="Completed or cancelled sessions are archived here."
            />
          ) : (
            pastSessions.map((s) => (
              <Card key={s.id}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{s.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Student: {s.student?.full_name} · {formatDateTime(s.scheduled_at)}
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
                      <strong>Notes:</strong> {s.session_notes}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Manage Session Dialog */}
      <Dialog open={Boolean(manageTarget)} onOpenChange={() => setManageTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage Session</DialogTitle>
            <DialogDescription>
              Add a video meeting URL, record session notes, or reschedule “{manageTarget?.title}”.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveManage} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="mLink">Meeting Link (Zoom / Google Meet)</Label>
              <Input
                id="mLink"
                type="url"
                placeholder="https://meet.google.com/..."
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="resched">Reschedule Date &amp; Time (optional)</Label>
              <Input
                id="resched"
                type="datetime-local"
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sNotes">Session Notes (visible to student)</Label>
              <Textarea
                id="sNotes"
                rows={4}
                placeholder="Key takeaways, action items, and recommended reading..."
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setManageTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingSession}>
                {savingSession && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Updates
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
