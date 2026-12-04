import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Search,
  Send,
  ShieldCheck,
  Star,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { requireSupabase, supabase } from '@/lib/supabase'
import { getInitials } from '@/lib/utils'
import type { MentorDirectoryItem, MentorshipRequest, Review } from '@/types/database'

export function FindMentorPage() {
  const { user, profile } = useAuth()
  const [mentors, setMentors] = useState<MentorDirectoryItem[]>([])
  const [requests, setRequests] = useState<MentorshipRequest[]>([])
  const [activeMentorIds, setActiveMentorIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [expFilter, setExpFilter] = useState('all')
  const [availabilityFilter, setAvailabilityFilter] = useState('all')
  const [skillFilter, setSkillFilter] = useState('')

  const [viewingMentor, setViewingMentor] = useState<MentorDirectoryItem | null>(null)
  const [mentorReviews, setMentorReviews] = useState<Review[]>([])
  const [requestTarget, setRequestTarget] = useState<MentorDirectoryItem | null>(null)
  const [requestMsg, setRequestMsg] = useState('')
  const [requestGoals, setRequestGoals] = useState('')
  const [sendingRequest, setSendingRequest] = useState(false)

  useEffect(() => {
    if (!supabase || !user) {
      setLoading(false)
      return
    }
    const client = supabase

    const fetchDirectory = async () => {
      setLoading(true)
      const [{ data: mData, error }, { data: revData }, { data: reqData }, { data: msData }] =
        await Promise.all([
          client
            .from('mentor_profiles')
            .select('*, profile:profiles!mentor_profiles_user_id_fkey(*)')
            .order('experience', { ascending: false }),
          client.from('reviews').select('mentor_id, rating'),
          client.from('mentorship_requests').select('*').eq('student_id', user.id),
          client
            .from('mentorships')
            .select('mentor_id, status')
            .eq('student_id', user.id)
            .eq('status', 'active'),
        ])

      if (error) {
        toast.error(error.message)
      } else if (mData) {
        const list: MentorDirectoryItem[] = mData
          .filter((row) => row.profile)
          .map((row) => {
            const revs = (revData ?? []).filter((r) => r.mentor_id === row.user_id)
            const avg =
              revs.length > 0
                ? Number((revs.reduce((acc, r) => acc + r.rating, 0) / revs.length).toFixed(1))
                : 0
            return {
              profile: row.profile,
              mentor: row,
              avgRating: avg,
              reviewCount: revs.length,
            }
          })
        setMentors(list)
      }

      setRequests((reqData as MentorshipRequest[]) ?? [])
      setActiveMentorIds(new Set((msData ?? []).map((m) => m.mentor_id)))
      setLoading(false)
    }

    fetchDirectory()
  }, [user])

  const categories = useMemo(() => {
    const set = new Set(mentors.map((m) => m.mentor.category).filter(Boolean))
    return Array.from(set)
  }, [mentors])

  const filteredMentors = useMemo(() => {
    const q = search.trim().toLowerCase()
    const skillQ = skillFilter.trim().toLowerCase()

    return mentors.filter(({ profile: p, mentor: m }) => {
      if (q) {
        const matchesName = p.full_name.toLowerCase().includes(q)
        const matchesExp = m.expertise.some((s) => s.toLowerCase().includes(q))
        const matchesBio = (m.bio || '').toLowerCase().includes(q)
        if (!matchesName && !matchesExp && !matchesBio) return false
      }
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false
      if (availabilityFilter === 'available' && !m.is_available) return false
      if (expFilter === '0-3' && m.experience > 3) return false
      if (expFilter === '4-7' && (m.experience < 4 || m.experience > 7)) return false
      if (expFilter === '8+' && m.experience < 8) return false
      if (skillQ && !m.expertise.some((s) => s.toLowerCase().includes(skillQ))) return false
      return true
    })
  }, [mentors, search, categoryFilter, expFilter, availabilityFilter, skillFilter])

  const openMentorProfile = async (item: MentorDirectoryItem) => {
    setViewingMentor(item)
    if (!supabase) return
    const { data } = await supabase
      .from('reviews')
      .select('*, student:profiles!reviews_student_id_fkey(*)')
      .eq('mentor_id', item.profile.id)
      .order('created_at', { ascending: false })
    setMentorReviews((data as unknown as Review[]) ?? [])
  }

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !requestTarget) return
    if (requestMsg.trim().length < 10) {
      toast.error('Please write an introduction of at least 10 characters.')
      return
    }

    setSendingRequest(true)
    try {
      const client = requireSupabase()
      const { data, error } = await client
        .from('mentorship_requests')
        .insert({
          student_id: user.id,
          mentor_id: requestTarget.profile.id,
          message: requestMsg.trim(),
          goals: requestGoals.trim(),
          status: 'pending',
        })
        .select()
        .single()

      if (error) throw error
      setRequests((prev) => [data as MentorshipRequest, ...prev])

      await client.rpc('create_notification_for_user', {
        p_user_id: requestTarget.profile.id,
        p_title: 'New Mentorship Request',
        p_description: `${profile?.full_name ?? 'A student'} sent you a mentorship request.`,
        p_link: '/mentor/requests',
      })

      toast.success(`Mentorship request sent to ${requestTarget.profile.full_name}`)
      setRequestTarget(null)
      setRequestMsg('')
      setRequestGoals('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send mentorship request')
    } finally {
      setSendingRequest(false)
    }
  }

  const getMentorRelation = (mentorId: string) => {
    if (activeMentorIds.has(mentorId)) return 'active'
    const pending = requests.find((r) => r.mentor_id === mentorId && r.status === 'pending')
    if (pending) return 'pending'
    return null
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
      {/* Search & Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by mentor name, expertise, or keyword..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Input
            placeholder="Filter by skill (e.g., React)"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
          />

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="grid grid-cols-2 gap-2">
            <Select value={expFilter} onValueChange={setExpFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Experience" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Exp</SelectItem>
                <SelectItem value="0-3">0–3 yrs</SelectItem>
                <SelectItem value="4-7">4–7 yrs</SelectItem>
                <SelectItem value="8+">8+ yrs</SelectItem>
              </SelectContent>
            </Select>

            <Select value={availabilityFilter} onValueChange={setAvailabilityFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="available">Available</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {filteredMentors.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No mentors match your filters"
          description="Try clearing your search or skill filter to explore more mentors."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch('')
                setSkillFilter('')
                setCategoryFilter('all')
                setExpFilter('all')
                setAvailabilityFilter('all')
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filteredMentors.map((item) => {
            const relation = getMentorRelation(item.profile.id)
            return (
              <Card key={item.profile.id} className="flex flex-col justify-between hover:shadow-card">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-12 w-12">
                        <AvatarImage
                          src={item.profile.avatar_url ?? undefined}
                          alt={item.profile.full_name}
                        />
                        <AvatarFallback>{getInitials(item.profile.full_name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="truncate font-semibold">{item.profile.full_name}</h3>
                          {item.mentor.verification_status === 'verified' && (
                            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                          )}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.mentor.category}
                        </p>
                      </div>
                    </div>

                    <Badge variant={item.mentor.is_available ? 'success' : 'secondary'}>
                      {item.mentor.is_available ? 'Available' : 'Full'}
                    </Badge>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {item.reviewCount > 0 ? `${item.avgRating} (${item.reviewCount})` : 'New'}
                    </span>
                    <span>•</span>
                    <span>{item.mentor.experience} yrs exp</span>
                    <span>•</span>
                    <span>
                      {item.mentor.hourly_rate > 0
                        ? `$${item.mentor.hourly_rate}/hr`
                        : 'Free Mentorship'}
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-muted-foreground line-clamp-3">
                    {item.mentor.bio || 'No biography added yet.'}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {item.mentor.expertise.slice(0, 4).map((skill) => (
                      <Badge key={skill} variant="secondary" className="text-[11px]">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </CardContent>

                <div className="flex items-center gap-2 border-t border-border/70 px-6 py-4">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => openMentorProfile(item)}
                  >
                    View Profile
                  </Button>
                  {relation === 'active' ? (
                    <Badge variant="success" className="px-3 py-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Active Mentor
                    </Badge>
                  ) : relation === 'pending' ? (
                    <Badge variant="warning" className="px-3 py-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      Requested
                    </Badge>
                  ) : (
                    <Button
                      variant="gradient"
                      size="sm"
                      className="flex-1"
                      disabled={!item.mentor.is_available}
                      onClick={() => setRequestTarget(item)}
                    >
                      <Send className="h-3.5 w-3.5" />
                      Request
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Mentor Profile Detail Dialog */}
      <Dialog open={Boolean(viewingMentor)} onOpenChange={() => setViewingMentor(null)}>
        <DialogContent className="max-w-2xl">
          {viewingMentor && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3.5">
                  <Avatar className="h-14 w-14">
                    <AvatarImage src={viewingMentor.profile.avatar_url ?? undefined} />
                    <AvatarFallback>
                      {getInitials(viewingMentor.profile.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <DialogTitle className="flex items-center gap-2">
                      {viewingMentor.profile.full_name}
                      {viewingMentor.mentor.verification_status === 'verified' && (
                        <Badge variant="default">Verified Mentor</Badge>
                      )}
                    </DialogTitle>
                    <DialogDescription>
                      {viewingMentor.mentor.category} · {viewingMentor.mentor.experience} years
                      experience
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div>
                  <p className="font-semibold">About</p>
                  <p className="mt-1 leading-relaxed text-muted-foreground">
                    {viewingMentor.mentor.bio || 'No bio provided.'}
                  </p>
                </div>

                <div>
                  <p className="font-semibold">Expertise</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {viewingMentor.mentor.expertise.map((s) => (
                      <Badge key={s} variant="secondary">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  {viewingMentor.mentor.linkedin_url && (
                    <a
                      href={viewingMentor.mentor.linkedin_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      LinkedIn <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {viewingMentor.mentor.portfolio_url && (
                    <a
                      href={viewingMentor.mentor.portfolio_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Portfolio <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div>
                  <p className="font-semibold">
                    Student Reviews ({mentorReviews.length})
                  </p>
                  {mentorReviews.length === 0 ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      No reviews yet for this mentor.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2.5">
                      {mentorReviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="rounded-xl border border-border p-3 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold">
                              {rev.student?.full_name || 'Student'}
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {rev.rating}/5
                            </span>
                          </div>
                          {rev.review_text && (
                            <p className="mt-1 text-muted-foreground">{rev.review_text}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Mentorship Request Dialog */}
      <Dialog open={Boolean(requestTarget)} onOpenChange={() => setRequestTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Request Mentorship from {requestTarget?.profile.full_name}
            </DialogTitle>
            <DialogDescription>
              Introduce yourself and share what you want to learn together.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSendRequest} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reqGoals">Your Key Goals</Label>
              <Input
                id="reqGoals"
                placeholder="e.g., Master React architecture & prepare for SWE interviews"
                value={requestGoals}
                onChange={(e) => setRequestGoals(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reqMsg">Introduction Message *</Label>
              <Textarea
                id="reqMsg"
                placeholder="Share your background, current projects, and why you would like to work with this mentor..."
                value={requestMsg}
                onChange={(e) => setRequestMsg(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRequestTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="gradient" disabled={sendingRequest}>
                {sendingRequest && <Loader2 className="h-4 w-4 animate-spin" />}
                Send Request
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
