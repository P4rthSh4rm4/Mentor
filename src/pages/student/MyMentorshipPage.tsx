import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Calendar,
  Compass,
  Loader2,
  MessageSquare,
  Save,
  Star,
} from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { requireSupabase, supabase } from '@/lib/supabase'
import { formatDateShort, formatDateTime, getInitials } from '@/lib/utils'
import type { Mentorship, Review, Session, Submission, Task } from '@/types/database'

export function MyMentorshipPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [mentorship, setMentorship] = useState<Mentorship | null>(null)
  const [sessions, setSessions] = useState<Session[]>([])
  const [feedbackItems, setFeedbackItems] = useState<(Submission & { taskTitle: string })[]>([])
  const [goalsInput, setGoalsInput] = useState('')
  const [savingGoals, setSavingGoals] = useState(false)

  const [rating, setRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [savingReview, setSavingReview] = useState(false)

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false)
      return
    }
    const client = supabase

    const load = async () => {
      setLoading(true)
      const { data: ms } = await client
        .from('mentorships')
        .select('*, mentor:profiles!mentorships_mentor_id_fkey(*)')
        .eq('student_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      const activeMs = (ms as unknown as Mentorship) ?? null
      setMentorship(activeMs)
      setGoalsInput(activeMs?.goals ?? '')

      if (activeMs) {
        const [{ data: sess }, { data: tasksData }, { data: existingReview }] =
          await Promise.all([
            client
              .from('sessions')
              .select('*')
              .eq('mentorship_id', activeMs.id)
              .order('scheduled_at', { ascending: false }),
            client
              .from('tasks')
              .select('id, title, submissions(*)')
              .eq('mentorship_id', activeMs.id),
            client
              .from('reviews')
              .select('*')
              .eq('student_id', user.id)
              .eq('mentor_id', activeMs.mentor_id)
              .maybeSingle(),
          ])

        setSessions((sess as Session[]) ?? [])

        const feedbacks: (Submission & { taskTitle: string })[] = []
        ;((tasksData as unknown as (Task & { submissions: Submission[] })[]) ?? []).forEach(
          (t) => {
            ;(t.submissions ?? []).forEach((s) => {
              if (s.feedback) feedbacks.push({ ...s, taskTitle: t.title })
            })
          }
        )
        setFeedbackItems(feedbacks)

        if (existingReview) {
          const rev = existingReview as Review
          setRating(rev.rating)
          setReviewText(rev.review_text || '')
        }
      }
      setLoading(false)
    }

    load()
  }, [user])

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mentorship) return
    setSavingGoals(true)
    try {
      const client = requireSupabase()
      const { error } = await client
        .from('mentorships')
        .update({ goals: goalsInput.trim() })
        .eq('id', mentorship.id)
      if (error) throw error
      setMentorship((prev) => (prev ? { ...prev, goals: goalsInput.trim() } : prev))
      toast.success('Mentorship goals updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update goals')
    } finally {
      setSavingGoals(false)
    }
  }

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !mentorship) return
    setSavingReview(true)
    try {
      const client = requireSupabase()
      const { error } = await client.from('reviews').upsert(
        {
          student_id: user.id,
          mentor_id: mentorship.mentor_id,
          rating,
          review_text: reviewText.trim(),
        },
        { onConflict: 'student_id,mentor_id' }
      )
      if (error) throw error
      toast.success('Your mentor review has been saved')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save review')
    } finally {
      setSavingReview(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  if (!mentorship) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No active mentorship yet"
        description="Discover experienced mentors and send a mentorship request to begin your guided track."
        action={
          <Button asChild variant="gradient">
            <Link to="/student/mentors">
              <Compass className="h-4 w-4" />
              Find a Mentor
            </Link>
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Mentor Info + Progress */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Your Mentor</CardTitle>
              <Badge variant={mentorship.status === 'active' ? 'success' : 'secondary'}>
                {mentorship.status}
              </Badge>
            </div>
            <CardDescription>Started {formatDateShort(mentorship.start_date)}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {mentorship.mentor && (
              <div className="flex items-center gap-3.5">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={mentorship.mentor.avatar_url ?? undefined} />
                  <AvatarFallback>{getInitials(mentorship.mentor.full_name)}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-semibold">{mentorship.mentor.full_name}</p>
                  <p className="text-xs text-muted-foreground">{mentorship.mentor.email}</p>
                </div>
              </div>
            )}

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium">Overall Mentorship Progress</span>
                <span className="font-semibold text-primary">{mentorship.progress}%</span>
              </div>
              <Progress value={mentorship.progress} />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="default">
                <Link to="/student/sessions">
                  <Calendar className="h-4 w-4" />
                  Book Session
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/student/messages">
                  <MessageSquare className="h-4 w-4" />
                  Chat
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Mentorship Goals */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Mentorship Goals</CardTitle>
            <CardDescription>
              Keep your shared objectives clear and up to date
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveGoals} className="space-y-4">
              <Textarea
                value={goalsInput}
                onChange={(e) => setGoalsInput(e.target.value)}
                rows={4}
                placeholder="Outline your key learning milestones, target roles, or capstone projects..."
              />
              <Button type="submit" disabled={savingGoals}>
                {savingGoals ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Goals
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Session History & Mentor Feedback */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Session History</CardTitle>
            <CardDescription>Recent and completed mentoring sessions</CardDescription>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No sessions recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-border/70 p-3.5 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">{s.title}</p>
                      <Badge
                        variant={
                          s.status === 'completed'
                            ? 'success'
                            : s.status === 'cancelled'
                            ? 'destructive'
                            : 'default'
                        }
                        className="capitalize"
                      >
                        {s.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDateTime(s.scheduled_at)} · {s.duration} mins
                    </p>
                    {s.session_notes && (
                      <p className="mt-2 rounded-lg bg-secondary/50 p-2.5 text-xs text-muted-foreground">
                        <strong>Notes:</strong> {s.session_notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mentor Feedback</CardTitle>
            <CardDescription>Feedback received on your submitted tasks</CardDescription>
          </CardHeader>
          <CardContent>
            {feedbackItems.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Submit assignments to receive structured feedback from your mentor.
              </p>
            ) : (
              <div className="space-y-3">
                {feedbackItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/70 p-3.5 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-medium">{item.taskTitle}</p>
                      {item.rating && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {item.rating}/5
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {item.feedback}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Rate Mentor */}
      <Card>
        <CardHeader>
          <CardTitle>Rate &amp; Review Your Mentor</CardTitle>
          <CardDescription>
            Your public review helps future students choose the right mentor
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveReview} className="space-y-4">
            <div className="space-y-2">
              <Label>Rating</Label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="rounded-md p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-6 w-6 ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-muted-foreground/40'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reviewText">Review</Label>
              <Textarea
                id="reviewText"
                placeholder="Share how this mentorship helped your growth..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={savingReview}>
              {savingReview && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit Review
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
