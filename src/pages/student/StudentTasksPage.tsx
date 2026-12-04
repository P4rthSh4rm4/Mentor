import React, { useEffect, useState } from 'react'
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  Loader2,
  Star,
  Upload,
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
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import {
  getSignedFileUrl,
  requireSupabase,
  supabase,
  uploadPrivateFile,
} from '@/lib/supabase'
import { formatDateTime } from '@/lib/utils'
import type { Submission, Task } from '@/types/database'

export function StudentTasksPage() {
  const { user, profile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [tasks, setTasks] = useState<Task[]>([])
  const [submitTarget, setSubmitTarget] = useState<Task | null>(null)
  const [submissionText, setSubmissionText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const fetchTasks = async () => {
    if (!user || !supabase) {
      setLoading(false)
      return
    }
    setLoading(true)
    const { data, error } = await supabase
      .from('tasks')
      .select('*, submissions(*), mentor:profiles!tasks_mentor_id_fkey(*)')
      .eq('student_id', user.id)
      .order('created_at', { ascending: false })

    if (error) {
      toast.error(error.message)
    } else {
      setTasks((data as unknown as Task[]) ?? [])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchTasks()
  }, [user])

  const markInProgress = async (taskId: string) => {
    try {
      const client = requireSupabase()
      const { error } = await client
        .from('tasks')
        .update({ status: 'in_progress' })
        .eq('id', taskId)
      if (error) throw error
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: 'in_progress' } : t))
      )
      toast.success('Task marked in progress')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update task')
    }
  }

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !submitTarget) return
    if (!submissionText.trim()) {
      toast.error('Please include summary notes or links for your submission.')
      return
    }

    setSubmitting(true)
    try {
      const client = requireSupabase()
      let uploaded: { path: string; name: string } | null = null
      if (file) {
        uploaded = await uploadPrivateFile('submissions', user.id, file)
      }

      const { data: subData, error: subErr } = await client
        .from('submissions')
        .insert({
          task_id: submitTarget.id,
          student_id: user.id,
          submission_text: submissionText.trim(),
          file_url: uploaded?.path ?? null,
          file_name: uploaded?.name ?? null,
        })
        .select()
        .single()

      if (subErr) throw subErr

      const { error: taskErr } = await client
        .from('tasks')
        .update({ status: 'submitted' })
        .eq('id', submitTarget.id)
      if (taskErr) throw taskErr

      await client.rpc('create_notification_for_user', {
        p_user_id: submitTarget.mentor_id,
        p_title: 'Assignment Submitted',
        p_description: `${profile?.full_name ?? 'A student'} submitted "${submitTarget.title}".`,
        p_link: '/mentor/tasks',
      })

      setTasks((prev) =>
        prev.map((t) =>
          t.id === submitTarget.id
            ? {
                ...t,
                status: 'submitted',
                submissions: [...(t.submissions ?? []), subData as Submission],
              }
            : t
        )
      )

      toast.success('Assignment submitted successfully!')
      setSubmitTarget(null)
      setSubmissionText('')
      setFile(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Submission failed')
    } finally {
      setSubmitting(false)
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

  const pendingTasks = tasks.filter(
    (t) => t.status === 'pending' || t.status === 'in_progress'
  )
  const submittedTasks = tasks.filter(
    (t) => t.status === 'submitted' || t.status === 'completed'
  )

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  const renderTaskCard = (task: Task) => {
    const latestSub = task.submissions?.[task.submissions.length - 1]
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
                      : task.status === 'in_progress'
                      ? 'default'
                      : 'warning'
                  }
                  className="capitalize"
                >
                  {task.status.replace('_', ' ')}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Assigned by {task.mentor?.full_name || 'Mentor'} ·{' '}
                {task.deadline ? `Due ${formatDateTime(task.deadline)}` : 'No deadline'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {task.status === 'pending' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => markInProgress(task.id)}
                >
                  Start Task
                </Button>
              )}
              {(task.status === 'pending' || task.status === 'in_progress') && (
                <Button
                  variant="gradient"
                  size="sm"
                  onClick={() => setSubmitTarget(task)}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Submit Work
                </Button>
              )}
            </div>
          </div>

          {task.description && (
            <p className="text-sm leading-relaxed text-muted-foreground">
              {task.description}
            </p>
          )}

          {latestSub && (
            <div className="rounded-xl border border-border/80 bg-secondary/40 p-4 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">Your Submission</span>
                <span className="text-muted-foreground">
                  {formatDateTime(latestSub.submitted_at)}
                </span>
              </div>
              <p className="text-muted-foreground">{latestSub.submission_text}</p>
              {latestSub.file_url && (
                <button
                  onClick={() => openFile(latestSub.file_url!)}
                  className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {latestSub.file_name || 'View Supporting File'}
                  <ExternalLink className="h-3 w-3" />
                </button>
              )}

              {latestSub.feedback && (
                <div className="mt-2 border-t border-border pt-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      Mentor Feedback
                    </span>
                    {latestSub.rating && (
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {latestSub.rating}/5
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-foreground">{latestSub.feedback}</p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Tasks &amp; Assignments</h2>
        <p className="text-sm text-muted-foreground">
          Complete tasks assigned by your mentor and upload supporting files
        </p>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No tasks assigned yet"
          description="When your mentor assigns milestones or coding exercises, they will appear here."
        />
      ) : (
        <Tabs defaultValue="pending">
          <TabsList>
            <TabsTrigger value="pending">
              Active &amp; Pending ({pendingTasks.length})
            </TabsTrigger>
            <TabsTrigger value="completed">
              Submitted &amp; Completed ({submittedTasks.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="space-y-4">
            {pendingTasks.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="All caught up!"
                description="You have completed all pending tasks."
              />
            ) : (
              pendingTasks.map(renderTaskCard)
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            {submittedTasks.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No submissions yet"
                description="Submitted assignments and mentor feedback will appear here."
              />
            ) : (
              submittedTasks.map(renderTaskCard)
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* Submit Assignment Dialog */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={() => setSubmitTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit: {submitTarget?.title}</DialogTitle>
            <DialogDescription>
              Describe your solution, share repository/demo links, and optionally attach a
              supporting file.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitAssignment} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="subText">Submission Notes / Links *</Label>
              <Textarea
                id="subText"
                rows={4}
                placeholder="Paste your GitHub PR link, summary of findings, or reflection..."
                value={submissionText}
                onChange={(e) => setSubmissionText(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Supporting File (optional)</Label>
              <label className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-input px-3 text-xs text-muted-foreground hover:border-primary">
                <Upload className="h-4 w-4 text-primary" />
                <span className="truncate">
                  {file ? file.name : 'Choose PDF, ZIP, image, or document'}
                </span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSubmitTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="gradient" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit Assignment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
