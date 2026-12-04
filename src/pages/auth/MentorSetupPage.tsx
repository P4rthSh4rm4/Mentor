import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Award, Loader2, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { requireSupabase } from '@/lib/supabase'
import { isValidUrl, splitCsvTags } from '@/lib/utils'

const CATEGORIES = [
  'Software Engineering',
  'AI & Machine Learning',
  'Product & UX Design',
  'Cloud & DevOps',
  'Data Engineering',
  'Cybersecurity',
  'Career & Leadership',
]

export function MentorSetupPage() {
  const { user, profile, mentorProfile, refreshProfile } = useAuth()
  const navigate = useNavigate()

  const [category, setCategory] = useState(
    mentorProfile?.category || 'Software Engineering'
  )
  const [experience, setExperience] = useState(String(mentorProfile?.experience ?? 3))
  const [hourlyRate, setHourlyRate] = useState(String(mentorProfile?.hourly_rate ?? 0))
  const [expertise, setExpertise] = useState(mentorProfile?.expertise.join(', ') || '')
  const [linkedinUrl, setLinkedinUrl] = useState(mentorProfile?.linkedin_url || '')
  const [portfolioUrl, setPortfolioUrl] = useState(mentorProfile?.portfolio_url || '')
  const [bio, setBio] = useState(mentorProfile?.bio || '')
  const [saving, setSaving] = useState(false)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    const tags = splitCsvTags(expertise)
    if (tags.length === 0) {
      toast.error('Please enter at least one area of expertise.')
      return
    }
    if (bio.trim().length < 20) {
      toast.error('Please write a short professional bio (at least 20 characters).')
      return
    }
    if (!isValidUrl(linkedinUrl) || !isValidUrl(portfolioUrl)) {
      toast.error('Please enter valid http(s) URLs for LinkedIn and portfolio.')
      return
    }

    setSaving(true)
    try {
      const client = requireSupabase()
      const { error } = await client
        .from('mentor_profiles')
        .upsert(
          {
            user_id: user.id,
            category,
            experience: Math.max(0, Number(experience) || 0),
            hourly_rate: Math.max(0, Number(hourlyRate) || 0),
            expertise: tags,
            linkedin_url: linkedinUrl.trim(),
            portfolio_url: portfolioUrl.trim(),
            bio: bio.trim(),
            is_available: true,
          },
          { onConflict: 'user_id' }
        )

      if (error) throw error
      await refreshProfile()
      toast.success('Mentor profile configured! Entering Mentor Workspace.')
      navigate('/mentor/dashboard')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save mentor profile')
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
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600/10 text-violet-600">
              <Award className="h-5 w-5" />
            </div>
            <Badge variant="warning" className="capitalize">
              Verification: {mentorProfile?.verification_status ?? 'pending'}
            </Badge>
          </div>
          <CardTitle className="pt-2">Complete Your Mentor Profile</CardTitle>
          <CardDescription>
            Welcome {profile?.full_name}. Set up your professional profile so students can
            discover your expertise.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Your profile starts with <strong>pending</strong> verification status for platform
              trust. You can still manage availability, sessions, and mentorships right away.
            </span>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-1">
                <Label>Primary Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="exp">Years of Experience</Label>
                <Input
                  id="exp"
                  type="number"
                  min={0}
                  max={60}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rate">Hourly Rate (USD, 0 = Free)</Label>
                <Input
                  id="rate"
                  type="number"
                  min={0}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="expertise">Expertise &amp; Skills (comma separated) *</Label>
              <Input
                id="expertise"
                placeholder="System Design, TypeScript, PostgreSQL, Interview Prep"
                value={expertise}
                onChange={(e) => setExpertise(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="linkedin">LinkedIn URL</Label>
                <Input
                  id="linkedin"
                  type="url"
                  placeholder="https://linkedin.com/in/your-handle"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="portfolio">Portfolio / GitHub URL</Label>
                <Input
                  id="portfolio"
                  type="url"
                  placeholder="https://github.com/your-handle"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bio">Professional Biography *</Label>
              <Textarea
                id="bio"
                placeholder="Share your engineering background, mentoring style, and how you help students succeed..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-violet-600 hover:bg-violet-500"
              disabled={saving}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save &amp; Enter Mentor Dashboard
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
