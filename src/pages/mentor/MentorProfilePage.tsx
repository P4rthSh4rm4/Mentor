import React, { useState } from 'react'
import { Loader2, Save, ShieldCheck, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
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
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { requireSupabase, uploadAvatar } from '@/lib/supabase'
import { getInitials, isValidUrl, splitCsvTags } from '@/lib/utils'

const CATEGORIES = [
  'Software Engineering',
  'AI & Machine Learning',
  'Product & UX Design',
  'Cloud & DevOps',
  'Data Engineering',
  'Cybersecurity',
  'Career & Leadership',
]

export function MentorProfilePage() {
  const { user, profile, mentorProfile, refreshProfile } = useAuth()

  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [category, setCategory] = useState(
    mentorProfile?.category || 'Software Engineering'
  )
  const [expertise, setExpertise] = useState(mentorProfile?.expertise.join(', ') || '')
  const [experience, setExperience] = useState(String(mentorProfile?.experience ?? 0))
  const [hourlyRate, setHourlyRate] = useState(String(mentorProfile?.hourly_rate ?? 0))
  const [linkedinUrl, setLinkedinUrl] = useState(mentorProfile?.linkedin_url || '')
  const [portfolioUrl, setPortfolioUrl] = useState(mentorProfile?.portfolio_url || '')
  const [bio, setBio] = useState(mentorProfile?.bio || '')
  const [isAvailable, setIsAvailable] = useState(mentorProfile?.is_available ?? true)

  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)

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
      toast.success('Profile photo updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to upload avatar')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!isValidUrl(linkedinUrl) || !isValidUrl(portfolioUrl)) {
      toast.error('LinkedIn and portfolio links must be valid http(s) URLs.')
      return
    }

    setSaving(true)
    try {
      const client = requireSupabase()
      const { error: pErr } = await client
        .from('profiles')
        .update({ full_name: fullName.trim() })
        .eq('id', user.id)
      if (pErr) throw pErr

      const { error: mpErr } = await client.from('mentor_profiles').upsert(
        {
          user_id: user.id,
          category,
          expertise: splitCsvTags(expertise),
          experience: Math.max(0, Number(experience) || 0),
          hourly_rate: Math.max(0, Number(hourlyRate) || 0),
          linkedin_url: linkedinUrl.trim(),
          portfolio_url: portfolioUrl.trim(),
          bio: bio.trim(),
          is_available: isAvailable,
        },
        { onConflict: 'user_id' }
      )
      if (mpErr) throw mpErr

      await refreshProfile()
      toast.success('Mentor profile updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const verification = mentorProfile?.verification_status ?? 'pending'

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Mentor Profile</CardTitle>
              <CardDescription>
                Manage your biography, expertise, links, and availability
              </CardDescription>
            </div>
            <Badge
              variant={
                verification === 'verified'
                  ? 'success'
                  : verification === 'rejected'
                  ? 'destructive'
                  : 'warning'
              }
              className="capitalize px-3 py-1"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Verification: {verification}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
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
                  Update avatar photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarUpload}
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5">
              <div>
                <p className="text-xs font-semibold">Accepting Mentees</p>
                <p className="text-[11px] text-muted-foreground">
                  Show as available in directory
                </p>
              </div>
              <Switch checked={isAvailable} onCheckedChange={setIsAvailable} />
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="mName">Full Name</Label>
                <Input
                  id="mName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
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
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="mExp">Years of Experience</Label>
                <Input
                  id="mExp"
                  type="number"
                  min={0}
                  max={60}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mRate">Hourly Rate (USD)</Label>
                <Input
                  id="mRate"
                  type="number"
                  min={0}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="mExpertise">Expertise &amp; Skills (comma separated)</Label>
              <Input
                id="mExpertise"
                value={expertise}
                onChange={(e) => setExpertise(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="mLinkedIn">LinkedIn URL</Label>
                <Input
                  id="mLinkedIn"
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mPortfolio">Portfolio / Website URL</Label>
                <Input
                  id="mPortfolio"
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="mBio">Professional Biography</Label>
              <Textarea
                id="mBio"
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              className="bg-violet-600 hover:bg-violet-500"
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Mentor Profile
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
