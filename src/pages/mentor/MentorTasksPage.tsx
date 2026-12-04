import React, { useEffect, useState } from 'react'
import {
  ClipboardCheck,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Star,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { getSignedFileUrl, requireSupabase, supabase } from '@/lib/supabase'
import { formatDateTime } from '@/lib/utils'
import type { Mentorship, Submission, Task } from '@/types/database'

export function MentorTasksPage() {
  const { user, profile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [mentorships, setMentorships] = useState<Mentorship[]>([])
  const [tasks, setTasks] = useState<Task[]>([])

  const [createOpen, setCreateOpen] = useState(false)
  const [selectedMsId, setSelectedMsId] = useState('')
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDesc, setTaskDesc] = useState('')
  const [taskDeadline, setTaskDeadline] = useState('')
  const [creating, setCreating] = useState(false)

  const [reviewTask, setReviewTask] = useState<Task | null>(null)
  const [feedback, setFeedback] = useState('')
  const [rating, setRating] = useState(5)
  const [newProgress, setNewProgress] = useState(50)
  const [savingReview, setSavingReview] = useState(false)

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false)
      return
    }
    const client = supabase

    const load = async () => {
      setLoading(true)
      const [{ data: msData }, { data: tData }] = await Promise.all([
        client
          .from('mentorships')
          .select('*, student:profiles!mentorships_student_id_fkey(*)')
          .eq('mentor_id', user.id)
          .eq('status', 'active'),
        client
          .from('tasks')
          .select('*, submissions(*), student:profiles!tasks_student_id_fkey(*)')
          .eq('mentor_id', user.id)
          .order('created_at', { ascending: false }),
      ])

      const activeMs = (msData as unknown as Mentorship[]) ?? []
      setMentorships(activeMs)
      if (activeMs.length > 0 && !selectedMsId) {
        setSelectedMsId(activeMs[0].id)
      }
      setTasks((tData as unknown as Task[]) ?? [])
      setLoading(false)
    }

    load()
  }, [user])

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    const ms = mentorships.find((m) => m.id === selectedMsId)
    if (!ms) {
      toast.error('Please select an active student mentorship.')
      return
    }

    setCreating(true)
    try {
      const client = requireSupabase()
      const { data, error } = await client
        .from('tasks')
        .insert({
          mentorship_id: ms.id,
          mentor_id: user.id,
          student_id: ms.student_id,
          title: taskTitle.trim(),
          description: taskDesc.trim(),
          deadline: taskDeadline ? new Date(taskDeadline).toISOString() : null,
          status: 'pending',
        })
        .select('*, submissions(*), student:profiles!tasks_student_id_fkey(*)')
        .single()

      if (error) throw error

      await client.rpc('create_notification_for_user', {
        p_user_id: ms.student_id,
        p_title: 'New Task Assigned',
        p_description: `${profile?.full_name ?? 'Your mentor'} assigned: "${taskTitle.trim()}"`,
        p_link: '/student/tasks',
      })

      setTasks((prev) => [data as unknown as Task, ...prev])
      toast.success('Task assigned to student')
      setCreateOpen(false)
      setTaskTitle('')
      setTaskDesc('')
      setTaskDeadline('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to assign task')
    } finally {
      setCreating(false)
    }
  }

  const openReviewModal = (task: Task) => {
    const latest = task.submissions?.[task.submissions.length - 1]
    const ms = mentorships.find((m) => m.id === task.mentorship_id)
    setReviewTask(task)
    setFeedback(latest?.feedback ?? '')
    setRating(latest?.rating ?? 5)
    setNewProgress(ms?.progress ?? 50)
  }

  const handleSaveFeedback = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewTask) return
    const latest = reviewTask.submissions?.[reviewTask.submissions.length - 1]
    if (!latest) {
      toast.error('No student submission found for this task.')
      return
    }

    setSavingReview(true)
    try {
      const client = requireSupabase()
      const bounded = Math.max(0, Math.min(100, Number(newProgress) || 0))

      const [{ error: subErr }, { error: taskErr }, { error: msErr }, { error: spErr }] =
        await Promise.all([
          client
            .from('submissions')
            .update({
              feedback: feedback.trim(),
              rating,
              reviewed_at: new Date().toISOString(),
            })
            .eq('id', latest.id),
          client.from('tasks').update({ status: 'completed' }).eq('id', reviewTask.id),
          client
            .from('mentorships')
            .update({ progress: bounded })
            .eq('id', reviewTask.mentorship_id),
          client
            .from('student_profiles')
            .update({ progress_score: bounded })
            .eq('user_id', reviewTask.student_id),
        ])

      if (subErr) throw subErr
      if (taskErr) throw taskErr
      if (msErr) throw msErr
      if (spErr) throw spErr

      await client.rpc('create_notification_for_user', {
        p_user_id: reviewTask.student_id,
        p_title: 'Assignment Reviewed',
        p_description: `${profile?.full_name ?? 'Your mentor'} left feedback on "${reviewTask.title}".`,
        p_link: '/student/tasks',
      })

      setTasks((prev) =>
        prev.map((t) =>
          t.id === reviewTask.id
            ? {
                ...t,
                status: 'completed',
                submissions: (t.submissions ?? []).map((s) =>
                  s.id === latest.id
                    ? { ...s, feedback: feedback.trim(), rating }
                    : s
                ),
              }
            : t
        )
      )
      setMentorships((prev) =>
        prev.map((m) =>
          m.id === reviewTask.mentorship_id ? { ...m, progress: bounded } : m
        )
      )

      toast.success('Feedback submitted and student progress updated!')
      setReviewTask(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save feedback')
    } finally {
      setSavingReview(false)
    }
  }

  const openFile = async (path: string) => {
    try {
      const url = await getSignedFileUrl('submissions', path)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to open file')
    }
  }

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Tasks &amp; Feedback</h2>
          <p className="text-sm text-muted-foreground">
            Assign milestones, review student deliverables, and update progress scores
          </p>
        </div>
        <Button
          className="bg-violet-600 hover:bg-violet-500"
          disabled={mentorships.length === 0}
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="h-4 w-4" />
          Assign New Task
        </Button>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No tasks assigned yet"
          description={
            mentorships.length === 0
              ? 'Accept a student mentorship request before assigning tasks.'
              : 'Create your first task with a deadline for one of your mentees.'
          }
          action={
            mentorships.length > 0 ? (
              <Button onClick={() => setCreateOpen(true)}>Assign First Task</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {tasks.map((task) => {
            const latestSub: Submission | undefined =
              task.submissions?.[task.submissions.length - 1]
            return (
              <Card key={task.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{task.title}</h3>
                        <Badge
                          variant={
                            task.status === 'completed'
                              ? 'success'
                              : task.status === 'submitted'
                              ? 'violet'
                              : 'warning'
                          }
                          className="capitalize"
                        >
                          {task.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Student: {task.student?.full_name} ·{' '}
                        {task.deadline
                          ? `Deadline ${formatDateTime(task.deadline)}`
                          : 'No deadline'}
                      </p>
                    </div>

                    {latestSub && (
                      <Button
                        size="sm"
                        variant={task.status === 'completed' ? 'outline' : 'default'}
                        onClick={() => openReviewModal(task)}
                      >
                        {task.status === 'completed' ? 'Edit Feedback' : 'Review Submission'}
                      </Button>
                    )}
                  </div>

                  {task.description && (
                    <p className="text-sm text-muted-foreground">{task.description}</p>
                  )}

                  {latestSub && (
                    <div className="rounded-xl border border-border/80 bg-secondary/40 p-4 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">
                          Student Submission
                        </span>
                        <span className="text-muted-foreground">
                          {formatDateTime(latestSub.submitted_at)}
                        </span>
                      </div>
                      <p className="text-foreground/90">{latestSub.submission_text}</p>
                      {latestSub.file_url && (
                        <button
                          onClick={() => openFile(latestSub.file_url!)}
                          className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {latestSub.file_name || 'Download Submitted File'}
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      )}
                      {latestSub.feedback && (
                        <div className="border-t border-border pt-2 text-emerald-700 dark:text-emerald-300">
                          <strong>Your Feedback ({latestSub.rating}/5):</strong>{' '}
                          {latestSub.feedback}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Assign Task Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Task to Student</DialogTitle>
            <DialogDescription>
              Define a clear assignment, instructions, and optional deadline.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTask} className="space-y-4">
            <div className="space-y-2">
              <Label>Select Student</Label>
              <Select value={selectedMsId} onValueChange={setSelectedMsId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {mentorships.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.student?.full_name || 'Student'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tTitle">Task Title *</Label>
              <Input
                id="tTitle"
                placeholder="e.g., Build REST API with JWT & Rate Limiting"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tDeadline">Deadline (optional)</Label>
              <Input
                id="tDeadline"
                type="datetime-local"
                value={taskDeadline}
                onChange={(e) => setTaskDeadline(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tDesc">Instructions &amp; Acceptance Criteria</Label>
              <Textarea
                id="tDesc"
                rows={4}
                placeholder="Outline expected deliverables, test coverage, or reading material..."
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-violet-600 hover:bg-violet-500"
                disabled={creating}
              >
                {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                Assign Task
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review Submission Dialog */}
      <Dialog open={Boolean(reviewTask)} onOpenChange={() => setReviewTask(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review: {reviewTask?.title}</DialogTitle>
            <DialogDescription>
              Provide constructive feedback and update your mentee&apos;s progress score.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveFeedback} className="space-y-4">
            <div className="space-y-2">
              <Label>Submission Rating</Label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1"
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
              <Label htmlFor="mFeedback">Feedback *</Label>
              <Textarea
                id="mFeedback"
                rows={4}
                placeholder="Highlight strengths, edge cases to consider, and next steps..."
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="mProgress">Updated Student Progress (%)</Label>
              <Input
                id="mProgress"
                type="number"
                min={0}
                max={100}
                value={newProgress}
                onChange={(e) => setNewProgress(Number(e.target.value))}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReviewTask(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-violet-600 hover:bg-violet-500"
                disabled={savingReview}
              >
                {savingReview && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Feedback &amp; Complete Task
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
