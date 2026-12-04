import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GraduationCap, Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { requireSupabase, uploadPrivateFile } from '@/lib/supabase'
import { splitCsvTags } from '@/lib/utils'

export function StudentSetupPage() {
  const { user, profile, studentProfile, refreshProfile } = useAuth()
  const navigate = useNavigate()

  const [college, setCollege] = useState(studentProfile?.college || '')
  const [degree, setDegree] = useState(studentProfile?.degree || '')
  const [year, setYear] = useState(studentProfile?.year || '')
  const [skills, setSkills] = useState(studentProfile?.skills.join(', ') || '')
  const [interests, setInterests] = useState(studentProfile?.interests.join(', ') || '')
  const [careerGoals, setCareerGoals] = useState(studentProfile?.career_goals || '')
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!college.trim() || !careerGoals.trim()) {
      toast.error('Please provide your college/university and career goals.')
      return
    }

    setSaving(true)
    try {
      const client = requireSupabase()
      let resumePath = studentProfile?.resume_url ?? null
      if (resumeFile) {
        const uploaded = await uploadPrivateFile('resumes', user.id, resumeFile)
        resumePath = uploaded.path
      }

      const { error } = await client
        .from('student_profiles')
        .upsert(
          {
            user_id: user.id,
            college: college.trim(),
            degree: degree.trim(),
            year: year.trim(),
            skills: splitCsvTags(skills),
            interests: splitCsvTags(interests),
            career_goals: careerGoals.trim(),
            resume_url: resumePath,
          },
          { onConflict: 'user_id' }
        )

      if (error) throw error
      await refreshProfile()
      toast.success('Student profile saved! Welcome to your dashboard.')
      navigate('/student/dashboard')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save student profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto mb-8 max-w-2xl">
        <BrandLogo />
      </div>

      <Card className="mx-auto max-w-2xl shadow-card">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-600">
            <GraduationCap className="h-5 w-5" />
          </div>
          <CardTitle>Complete Your Student Profile</CardTitle>
          <CardDescription>
            Hi {profile?.full_name}, tell mentors about your background and career objectives so
            they can tailor guidance to you.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="college">College / University *</Label>
                <Input
                  id="college"
                  placeholder="e.g., Stanford University"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="degree">Degree / Major</Label>
                <Input
                  id="degree"
                  placeholder="e.g., B.S. Computer Science"
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="year">Current Year / Standing</Label>
                <Input
                  id="year"
                  placeholder="e.g., 3rd Year / Junior"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="resume">Resume (PDF / DOCX, optional)</Label>
                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-input px-3 text-xs text-muted-foreground hover:border-primary">
                  <Upload className="h-4 w-4 text-primary" />
                  <span className="truncate">
                    {resumeFile ? resumeFile.name : 'Upload resume file'}
                  </span>
                  <input
                    id="resume"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                    onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="skills">Current Skills (comma separated)</Label>
              <Input
                id="skills"
                placeholder="React, TypeScript, Python, SQL"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="interests">Learning Interests (comma separated)</Label>
              <Input
                id="interests"
                placeholder="System Design, Distributed Systems, AI Engineering"
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="goals">Career Goals *</Label>
              <Textarea
                id="goals"
                placeholder="Describe what you hope to achieve in the next 3–6 months..."
                value={careerGoals}
                onChange={(e) => setCareerGoals(e.target.value)}
                required
              />
            </div>

            <Button type="submit" variant="gradient" className="w-full" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save &amp; Continue to Student Dashboard
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
