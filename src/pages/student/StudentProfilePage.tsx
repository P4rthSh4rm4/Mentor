import React, { useState } from 'react'
import { ExternalLink, FileText, Loader2, Save, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import {
  getSignedFileUrl,
  requireSupabase,
  uploadAvatar,
  uploadPrivateFile,
} from '@/lib/supabase'
import { getInitials, splitCsvTags } from '@/lib/utils'

export function StudentProfilePage() {
  const { user, profile, studentProfile, refreshProfile } = useAuth()

  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [college, setCollege] = useState(studentProfile?.college || '')
  const [degree, setDegree] = useState(studentProfile?.degree || '')
  const [year, setYear] = useState(studentProfile?.year || '')
  const [skills, setSkills] = useState(studentProfile?.skills.join(', ') || '')
  const [interests, setInterests] = useState(studentProfile?.interests.join(', ') || '')
  const [careerGoals, setCareerGoals] = useState(studentProfile?.career_goals || '')

  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingResume, setUploadingResume] = useState(false)

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setUploadingAvatar(true)
    try {
      const publicUrl = await uploadAvatar(user.id, file)
      const client = requireSupabase()
      const { error } = await client
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id)
      if (error) throw error
      await refreshProfile()
      toast.success('Profile picture updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload avatar')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setUploadingResume(true)
    try {
      const uploaded = await uploadPrivateFile('resumes', user.id, file)
      const client = requireSupabase()
      const { error } = await client
        .from('student_profiles')
        .upsert({ user_id: user.id, resume_url: uploaded.path }, { onConflict: 'user_id' })
      if (error) throw error
      await refreshProfile()
      toast.success('Resume uploaded securely')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload resume')
    } finally {
      setUploadingResume(false)
    }
  }

  const openResume = async () => {
    if (!studentProfile?.resume_url) return
    try {
      const url = await getSignedFileUrl('resumes', studentProfile.resume_url)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to open resume')
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setSaving(true)
    try {
      const client = requireSupabase()
      const { error: pErr } = await client
        .from('profiles')
        .update({ full_name: fullName.trim() })
        .eq('id', user.id)
      if (pErr) throw pErr

      const { error: spErr } = await client.from('student_profiles').upsert(
        {
          user_id: user.id,
          college: college.trim(),
          degree: degree.trim(),
          year: year.trim(),
          skills: splitCsvTags(skills),
          interests: splitCsvTags(interests),
          career_goals: careerGoals.trim(),
        },
        { onConflict: 'user_id' }
      )
      if (spErr) throw spErr

      await refreshProfile()
      toast.success('Student profile updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Profile &amp; Documents</CardTitle>
          <CardDescription>
            Manage your student identity, education details, and private resume
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Avatar + Resume row */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-border/70 bg-secondary/30 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarImage src={profile?.avatar_url ?? undefined} />
                <AvatarFallback>{getInitials(profile?.full_name)}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold">{profile?.full_name}</p>
                <p className="text-xs text-muted-foreground">{profile?.email}</p>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline">
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  Change profile photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarUpload}
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {studentProfile?.resume_url && (
                <Button type="button" variant="outline" size="sm" onClick={openResume}>
                  <FileText className="h-3.5 w-3.5" />
                  View Resume
                  <ExternalLink className="h-3 w-3" />
                </Button>
              )}
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-secondary">
                {uploadingResume ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {studentProfile?.resume_url ? 'Replace Resume' : 'Upload Resume'}
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={handleResumeUpload}
                />
              </label>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sName">Full Name</Label>
                <Input
                  id="sName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Email Address</Label>
                <Input value={profile?.email ?? ''} disabled />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="sCollege">College / University</Label>
                <Input
                  id="sCollege"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sDegree">Degree</Label>
                <Input
                  id="sDegree"
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sYear">Year</Label>
                <Input
                  id="sYear"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="sSkills">Skills (comma separated)</Label>
              <Input
                id="sSkills"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sInterests">Interests (comma separated)</Label>
              <Input
                id="sInterests"
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sGoals">Career Goals</Label>
              <Textarea
                id="sGoals"
                rows={4}
                value={careerGoals}
                onChange={(e) => setCareerGoals(e.target.value)}
              />
            </div>

            <Button type="submit" variant="gradient" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Changes
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
