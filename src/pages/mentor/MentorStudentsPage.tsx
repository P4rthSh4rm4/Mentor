import { useEffect, useState } from 'react'
import {
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  Save,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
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
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { getSignedFileUrl, requireSupabase, supabase } from '@/lib/supabase'
import { formatDateShort, getInitials } from '@/lib/utils'
import type { MentorNote, Mentorship, Profile, StudentProfile } from '@/types/database'

interface EnrichedMentorship extends Mentorship {
  student?: Profile
  studentDetails?: StudentProfile | null
}

export function MentorStudentsPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [mentorships, setMentorships] = useState<EnrichedMentorship[]>([])
  const [notesMap, setNotesMap] = useState<Record<string, string>>({})
  const [selected, setSelected] = useState<EnrichedMentorship | null>(null)
  const [noteInput, setNoteInput] = useState('')
  const [progressInput, setProgressInput] = useState(0)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!user || !supabase) {
      setLoading(false)
      return
    }
    const client = supabase

    const load = async () => {
      setLoading(true)
      const [{ data: msData }, { data: notesData }] = await Promise.all([
        client
          .from('mentorships')
          .select('*, student:profiles!mentorships_student_id_fkey(*)')
          .eq('mentor_id', user.id)
          .order('created_at', { ascending: false }),
        client.from('mentor_notes').select('*').eq('mentor_id', user.id),
      ])

      const rows = (msData as unknown as Mentorship[]) ?? []
      const studentIds = rows.map((r) => r.student_id)
      let spMap: Record<string, StudentProfile> = {}

      if (studentIds.length > 0) {
        const { data: spData } = await client
          .from('student_profiles')
          .select('*')
          .in('user_id', studentIds)
        ;(spData as StudentProfile[] | null)?.forEach((sp) => {
          spMap[sp.user_id] = sp
        })
      }

      setMentorships(
        rows.map((r) => ({
          ...r,
          studentDetails: spMap[r.student_id] ?? null,
        }))
      )

      const nm: Record<string, string> = {}
      ;(notesData as MentorNote[] | null)?.forEach((n) => {
        nm[n.student_id] = n.note
      })
      setNotesMap(nm)
      setLoading(false)
    }

    load()
  }, [user])

  const openManageStudent = (item: EnrichedMentorship) => {
    setSelected(item)
    setNoteInput(notesMap[item.student_id] ?? '')
    setProgressInput(item.progress)
  }

  const handleSaveStudentManagement = async () => {
    if (!user || !selected) return
    setSaving(true)
    try {
      const client = requireSupabase()
      const boundedProgress = Math.max(0, Math.min(100, Number(progressInput) || 0))

      const [{ error: msErr }, { error: spErr }, { error: noteErr }] = await Promise.all([
        client
          .from('mentorships')
          .update({ progress: boundedProgress })
          .eq('id', selected.id),
        client
          .from('student_profiles')
          .update({ progress_score: boundedProgress })
          .eq('user_id', selected.student_id),
        client.from('mentor_notes').upsert(
          {
            mentor_id: user.id,
            student_id: selected.student_id,
            note: noteInput,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'mentor_id,student_id' }
        ),
      ])

      if (msErr) throw msErr
      if (spErr) throw spErr
      if (noteErr) throw noteErr

      setMentorships((prev) =>
        prev.map((m) => (m.id === selected.id ? { ...m, progress: boundedProgress } : m))
      )
      setNotesMap((prev) => ({ ...prev, [selected.student_id]: noteInput }))
      toast.success('Student progress and private notes saved')
      setSelected(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save changes')
    } finally {
      setSaving(false)
    }
  }

  const openResume = async (path: string) => {
    try {
      const url = await getSignedFileUrl('resumes', path)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to open resume')
    }
  }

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
        icon={Users}
        title="No assigned students yet"
        description="Accept incoming mentorship requests to view student profiles, skills, resumes, and add private mentoring notes."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Student Management</h2>
        <p className="text-sm text-muted-foreground">
          Review student profiles, track progress, and keep private mentoring notes
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {mentorships.map((m) => (
          <Card key={m.id} className="flex flex-col justify-between">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar className="h-11 w-11">
                    <AvatarImage src={m.student?.avatar_url ?? undefined} />
                    <AvatarFallback>{getInitials(m.student?.full_name)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-semibold">{m.student?.full_name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {m.studentDetails?.college || 'College not listed'}
                    </p>
                  </div>
                </div>
                <Badge variant={m.status === 'active' ? 'success' : 'secondary'}>
                  {m.status}
                </Badge>
              </div>

              <div className="text-xs text-muted-foreground">
                <p>
                  <strong>Degree:</strong> {m.studentDetails?.degree || '—'}{' '}
                  {m.studentDetails?.year ? `(${m.studentDetails.year})` : ''}
                </p>
                <p className="mt-1">
                  <strong>Started:</strong> {formatDateShort(m.start_date)}
                </p>
              </div>

              {m.studentDetails?.skills && m.studentDetails.skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {m.studentDetails.skills.slice(0, 4).map((s) => (
                    <Badge key={s} variant="secondary" className="text-[11px]">
                      {s}
                    </Badge>
                  ))}
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Mentorship Progress</span>
                  <span className="font-semibold text-primary">{m.progress}%</span>
                </div>
                <Progress value={m.progress} />
              </div>
            </CardContent>

            <div className="border-t border-border/70 px-6 py-3.5">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => openManageStudent(m)}
              >
                Review Profile &amp; Private Notes
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Student Detail & Private Notes Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.student?.full_name}</DialogTitle>
                <DialogDescription>
                  {selected.student?.email} · {selected.studentDetails?.college}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div className="rounded-xl bg-secondary/40 p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Career Goals
                  </p>
                  <p className="text-sm leading-relaxed">
                    {selected.studentDetails?.career_goals || selected.goals || 'No goals listed.'}
                  </p>
                  {selected.studentDetails?.resume_url && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openResume(selected.studentDetails!.resume_url!)}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Open Student Resume
                      <ExternalLink className="h-3 w-3" />
                    </Button>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="progressSlider">Update Student Progress (%)</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="progressSlider"
                      type="number"
                      min={0}
                      max={100}
                      value={progressInput}
                      onChange={(e) => setProgressInput(Number(e.target.value))}
                      className="w-28"
                    />
                    <Progress value={progressInput} className="flex-1" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="privateNotes" className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-violet-500" />
                    Private Mentoring Notes (Only visible to you)
                  </Label>
                  <Textarea
                    id="privateNotes"
                    rows={4}
                    placeholder="Record observations, strengths, areas for improvement, and next session focus..."
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Close
                </Button>
                <Button
                  className="bg-violet-600 hover:bg-violet-500"
                  onClick={handleSaveStudentManagement}
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Progress &amp; Notes
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
