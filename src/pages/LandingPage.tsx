import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  GraduationCap,
  LineChart,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Video,
} from 'lucide-react'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { SetupBanner } from '@/components/shared/SetupBanner'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { getInitials } from '@/lib/utils'
import type { MentorDirectoryItem, PlatformStats } from '@/types/database'

const SHOWCASE_MENTORS = [
  {
    id: 'showcase-1',
    name: 'Aarav Mehta',
    roleTitle: 'Staff Software Engineer · System Design',
    category: 'Software Engineering',
    experience: 9,
    rating: 4.9,
    reviews: 42,
    avatar: '/images/trainer1.png',
    expertise: ['Distributed Systems', 'Go', 'TypeScript', 'Interview Prep'],
  },
  {
    id: 'showcase-2',
    name: 'Elena Rostova',
    roleTitle: 'Principal ML Architect · AI & Data',
    category: 'AI & Machine Learning',
    experience: 8,
    rating: 5.0,
    reviews: 36,
    avatar: '/images/trainer2.png',
    expertise: ['PyTorch', 'LLMs', 'MLOps', 'Research Guidance'],
  },
  {
    id: 'showcase-3',
    name: 'Marcus Vance',
    roleTitle: 'Senior Product Designer · Design Systems',
    category: 'Product & UX Design',
    experience: 7,
    rating: 4.9,
    reviews: 29,
    avatar: '/images/trainer.3.jpg',
    expertise: ['Figma', 'UI Architecture', 'Portfolio Reviews', 'Design Ops'],
  },
  {
    id: 'showcase-4',
    name: 'Priya Nair',
    roleTitle: 'Engineering Manager · Full-Stack & Cloud',
    category: 'Cloud & DevOps',
    experience: 11,
    rating: 4.8,
    reviews: 54,
    avatar: '/images/trainer.4.jpg',
    expertise: ['AWS', 'Kubernetes', 'React', 'Career Growth'],
  },
]

const TESTIMONIALS = [
  {
    quote:
      'Within eight weeks of structured weekly sessions and code reviews, I went from struggling with system design to landing my backend internship.',
    author: 'Rohan Kapoor',
    role: 'CS Senior · Final-Year Mentee',
  },
  {
    quote:
      'Managing 12 mentees used to mean scattered spreadsheets and DMs. Having scheduling, assignments, private notes, and feedback in one place changed everything.',
    author: 'Elena Rostova',
    role: 'Principal ML Architect · Verified Mentor',
  },
  {
    quote:
      'Every task my mentor assigned came with actionable line-by-line feedback and clear progress milestones. It felt like having a personal engineering manager.',
    author: 'Maya Lin',
    role: 'Junior Frontend Engineer · Mentee',
  },
]

const FAQS = [
  {
    q: 'Why are Student and Mentor accounts separated?',
    a: 'Role separation guarantees tailored onboarding, protected routes, and dedicated workspaces. Students focus on finding mentors, booking sessions, and submitting assignments, while mentors get student management, availability controls, grading, and private mentoring notes.',
  },
  {
    q: 'How does mentor verification work?',
    a: 'Every mentor registers through the Mentor Portal, submits their professional biography, expertise, experience, and LinkedIn/portfolio links. Verification status is tracked directly in their profile and protected at the database layer.',
  },
  {
    q: 'Can students and mentors message and share files directly?',
    a: 'Yes. Once a mentorship request is accepted, both participants unlock real-time messaging powered by Supabase Realtime along with private storage attachments for resumes, assignment files, and study resources.',
  },
  {
    q: 'How is student privacy protected?',
    a: 'All tables enforce PostgreSQL Row Level Security (RLS). Students can only read and edit their own data, and mentors can only access private mentorship records, resumes, and submissions for students assigned to them.',
  },
]

export function LandingPage() {
  const { profile } = useAuth()
  const [liveMentors, setLiveMentors] = useState<MentorDirectoryItem[]>([])
  const [stats, setStats] = useState<PlatformStats | null>(null)

  useEffect(() => {
    if (!supabase) return
    const client = supabase

    const fetchLandingData = async () => {
      const [{ data: statsData }, { data: mentorsData }] = await Promise.all([
        client.rpc('get_platform_stats'),
        client
          .from('mentor_profiles')
          .select('*, profile:profiles!mentor_profiles_user_id_fkey(*)')
          .eq('verification_status', 'verified')
          .limit(4),
      ])

      if (statsData) setStats(statsData as PlatformStats)

      if (mentorsData && mentorsData.length > 0) {
        const mentorIds = mentorsData.map((m) => m.user_id)
        const { data: reviewsData } = await client
          .from('reviews')
          .select('mentor_id, rating')
          .in('mentor_id', mentorIds)

        const mapped: MentorDirectoryItem[] = mentorsData
          .filter((m) => m.profile)
          .map((m) => {
            const revs = (reviewsData ?? []).filter((r) => r.mentor_id === m.user_id)
            const avg =
              revs.length > 0
                ? Number((revs.reduce((s, r) => s + r.rating, 0) / revs.length).toFixed(1))
                : 5.0
            return {
              profile: m.profile,
              mentor: m,
              avgRating: avg,
              reviewCount: revs.length,
            }
          })
        setLiveMentors(mapped)
      }
    }

    fetchLandingData()
  }, [])

  const statItems = [
    {
      label: 'Active Mentors',
      value: stats && stats.total_mentors > 0 ? `${stats.total_mentors}+` : '120+',
      sub: 'Verified industry leaders',
    },
    {
      label: 'Guided Students',
      value: stats && stats.total_students > 0 ? `${stats.total_students}+` : '2,400+',
      sub: 'Tracking measurable growth',
    },
    {
      label: 'Sessions Completed',
      value:
        stats && stats.completed_sessions > 0 ? `${stats.completed_sessions}+` : '8,900+',
      sub: '1:1 structured coaching',
    },
    {
      label: 'Average Rating',
      value: stats ? `${stats.avg_rating}/5` : '4.9/5',
      sub: 'Verified mentee feedback',
    },
  ]

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SetupBanner />

      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo />

          <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <a href="#how-it-works" className="transition-colors hover:text-foreground">
              How It Works
            </a>
            <a href="#benefits" className="transition-colors hover:text-foreground">
              Benefits
            </a>
            <a href="#mentors" className="transition-colors hover:text-foreground">
              Mentors
            </a>
            <Link to="/for-mentors" className="transition-colors hover:text-foreground">
              For Mentors
            </Link>
            <a href="#faq" className="transition-colors hover:text-foreground">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {profile ? (
              <Button asChild variant="gradient" size="sm">
                <Link
                  to={
                    profile.role === 'mentor'
                      ? '/mentor/dashboard'
                      : '/student/dashboard'
                  }
                >
                  Open Dashboard
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link to="/mentor/login">Mentor Login</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/student/login">Student Login</Link>
                </Button>
                <Button asChild variant="gradient" size="sm" className="hidden sm:inline-flex">
                  <Link to="/student/signup">Get Started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="bg-grid-pattern absolute inset-0 opacity-45 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="pointer-events-none absolute -top-28 left-1/2 h-96 w-[640px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-500/20 via-violet-500/15 to-transparent blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:px-8 lg:pb-28">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mx-auto max-w-3xl text-center"
          >
            <Badge className="mb-5 px-3 py-1 text-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Built for Structured 1:1 Engineering &amp; Career Mentorship
            </Badge>

            <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-6xl lg:leading-[1.08]">
              Your Growth. Their Guidance.{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-indigo-400 dark:to-violet-400">
                One Platform.
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              CodeMentor connects ambitious students with vetted industry mentors in a
              single workspace for discovery, 1:1 session booking, assignments, progress
              analytics, and real-time collaboration.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <Button asChild size="lg" variant="gradient" className="shadow-glow">
                <Link to="/student/signup">
                  Get Started as Student
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#mentors">
                  <Compass className="h-4 w-4" />
                  Explore Mentors
                </a>
              </Button>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <Link
                to="/for-mentors"
                className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
              >
                Explore Mentor Page →
              </Link>
              <span>•</span>
              <Link
                to="/mentor/signup"
                className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
              >
                Register as Mentor
              </Link>
              <span>•</span>
              <Link
                to="/mentor/login"
                className="hover:text-foreground transition-colors"
              >
                Mentor Login
              </Link>
              <span>•</span>
              <Link
                to="/student/login"
                className="hover:text-foreground transition-colors"
              >
                Student Login
              </Link>
            </div>
          </motion.div>

          {/* SaaS Product Preview Frame */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12 }}
            className="mx-auto mt-14 max-w-5xl rounded-2xl border border-border/80 bg-card/90 p-2 shadow-card backdrop-blur"
          >
            <div className="rounded-xl border border-border/70 bg-background p-5 sm:p-7">
              <div className="grid gap-5 md:grid-cols-3">
                <div className="rounded-xl border border-border/70 bg-card p-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Learning Progress</span>
                    <LineChart className="h-4 w-4 text-primary" />
                  </div>
                  <p className="mt-2 text-2xl font-bold">84%</p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full w-[84%] rounded-full bg-gradient-to-r from-indigo-600 to-violet-600" />
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    6 of 7 milestones completed
                  </p>
                </div>

                <div className="rounded-xl border border-border/70 bg-card p-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Next 1:1 Session</span>
                    <Video className="h-4 w-4 text-violet-500" />
                  </div>
                  <p className="mt-2 text-sm font-semibold">
                    System Design &amp; API Architecture
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Thursday · 5:00 PM · 45 min
                  </p>
                  <Badge variant="success" className="mt-3">
                    Confirmed
                  </Badge>
                </div>

                <div className="rounded-xl border border-border/70 bg-card p-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Mentor Feedback</span>
                    <ClipboardCheck className="h-4 w-4 text-emerald-500" />
                  </div>
                  <p className="mt-2 text-sm font-semibold">
                    Auth &amp; RLS Policy Review
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                    "Clean SQL schema and solid index coverage. Ready for production."
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Platform Statistics */}
      <section className="border-b border-border/60 bg-card/40 py-12">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
          {statItems.map((s) => (
            <div key={s.label} className="text-center sm:text-left">
              <p className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {s.value}
              </p>
              <p className="mt-1 text-sm font-medium text-foreground">{s.label}</p>
              <p className="text-xs text-muted-foreground">{s.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="violet" className="mb-3">
            Workflow
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            How CodeMentor Works
          </h2>
          <p className="mt-3 text-muted-foreground">
            From finding the right mentor to shipping projects with structured accountability.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              icon: Compass,
              title: 'Match with Verified Mentors',
              desc: 'Filter mentors by domain, skills, years of experience, and weekly availability. Send a focused mentorship request with your goals.',
            },
            {
              step: '02',
              icon: Calendar,
              title: 'Book Sessions & Align Goals',
              desc: 'Schedule 1:1 sessions directly from your mentor’s open availability slots, track upcoming agendas, and reschedule effortlessly.',
            },
            {
              step: '03',
              icon: ClipboardCheck,
              title: 'Complete Tasks & Track Progress',
              desc: 'Receive mentor-assigned tasks, upload deliverables, get actionable feedback, and visualize your progress in real time.',
            },
          ].map((item) => (
            <Card key={item.step} className="group relative overflow-hidden hover:shadow-card">
              <CardContent className="p-6">
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold tracking-widest text-muted-foreground/70">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.desc}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Dual Role Entry & Benefits */}
      <section id="benefits" className="border-y border-border/60 bg-card/30 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge className="mb-3">Two Dedicated Experiences</Badge>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Built for Both Sides of Mentorship
            </h2>
            <p className="mt-3 text-muted-foreground">
              Separate portals and role-isolated dashboards crafted for students and mentors.
            </p>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            {/* Student Card */}
            <Card className="overflow-hidden border-indigo-500/20 hover:shadow-card">
              <CardContent className="p-7 sm:p-8">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <Badge>For Students</Badge>
                    <h3 className="mt-1 text-xl font-bold">Accelerate Your Career</h3>
                  </div>
                </div>

                <ul className="mt-6 space-y-3.5 text-sm text-muted-foreground">
                  {[
                    'Browse verified mentors by skill, experience, and category',
                    'Book, reschedule, or manage 1:1 mentoring sessions',
                    'Submit assignments with file uploads and receive structured reviews',
                    'Chat in real time with your mentor and track learning milestones',
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                      <span className="text-foreground/90">{point}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Button asChild variant="gradient">
                    <Link to="/student/signup">Create Student Account</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link to="/student/login">Student Login</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Mentor Card */}
            <Card className="overflow-hidden border-violet-500/20 hover:shadow-card">
              <CardContent className="p-7 sm:p-8">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600/10 text-violet-600 dark:text-violet-400">
                    <Award className="h-5 w-5" />
                  </div>
                  <div>
                    <Badge variant="violet">For Mentors</Badge>
                    <h3 className="mt-1 text-xl font-bold">Lead &amp; Scale Your Impact</h3>
                  </div>
                </div>

                <ul className="mt-6 space-y-3.5 text-sm text-muted-foreground">
                  {[
                    'Review incoming mentorship requests with student goals & resumes',
                    'Configure availability slots, approve bookings, and record session notes',
                    'Assign tasks, grade submissions, and maintain private mentoring notes',
                    'Track cohort progress with clean analytics and real-time chat',
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                      <span className="text-foreground/90">{point}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Button asChild variant="default" className="bg-violet-600 hover:bg-violet-500">
                    <Link to="/mentor/signup">Join as a Mentor</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link to="/mentor/login">Mentor Login</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Featured Mentors */}
      <section id="mentors" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge className="mb-3">Featured Mentors</Badge>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Learn from Experienced Practitioners
            </h2>
            <p className="mt-2 text-muted-foreground">
              {liveMentors.length > 0
                ? 'Verified mentors currently accepting students on the platform.'
                : 'Preview mentor profiles — sign up as a student to browse live mentors and send requests.'}
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/student/signup">
              Browse Full Directory
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {liveMentors.length > 0
            ? liveMentors.map((item) => (
                <Card key={item.profile.id} className="flex flex-col justify-between hover:shadow-card">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3.5">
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
                          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.mentor.category}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {item.avgRating} ({item.reviewCount})
                      </span>
                      <span>{item.mentor.experience} yrs exp</span>
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground line-clamp-2">
                      {item.mentor.bio || 'Dedicated mentor guiding students in real-world engineering.'}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {item.mentor.expertise.slice(0, 3).map((skill) => (
                        <Badge key={skill} variant="secondary" className="text-[11px]">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))
            : SHOWCASE_MENTORS.map((m) => (
                <Card key={m.id} className="flex flex-col justify-between hover:shadow-card">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3.5">
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={m.avatar} alt={m.name} />
                        <AvatarFallback>{getInitials(m.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="truncate font-semibold">{m.name}</h3>
                          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                        </div>
                        <p className="truncate text-xs text-muted-foreground">{m.category}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {m.rating.toFixed(1)} ({m.reviews})
                      </span>
                      <span>{m.experience} yrs exp</span>
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                      {m.roleTitle}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {m.expertise.slice(0, 3).map((skill) => (
                        <Badge key={skill} variant="secondary" className="text-[11px]">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="border-y border-border/60 bg-card/30 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="violet" className="mb-3">
              Testimonials
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Trusted by Students &amp; Mentors
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <Card key={t.author}>
                <CardContent className="p-6">
                  <div className="mb-3 flex gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed text-foreground/90">“{t.quote}”</p>
                  <div className="mt-5 border-t border-border pt-4">
                    <p className="text-sm font-semibold">{t.author}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center">
          <Badge className="mb-3">FAQ</Badge>
          <h2 className="text-3xl font-bold tracking-tight">Frequently Asked Questions</h2>
        </div>

        <Accordion type="single" collapsible className="mt-10 space-y-3">
          {FAQS.map((item, idx) => (
            <AccordionItem key={item.q} value={`faq-${idx}`}>
              <AccordionTrigger>{item.q}</AccordionTrigger>
              <AccordionContent>{item.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card/50 py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <BrandLogo />
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-muted-foreground">
              Modern mentor–student management platform powered by React, TypeScript,
              Tailwind CSS, and Supabase PostgreSQL with Row Level Security.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
            <div className="space-y-2">
              <p className="font-semibold text-foreground">Students</p>
              <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                <Link to="/student/signup" className="hover:text-foreground">
                  Student Signup
                </Link>
                <Link to="/student/login" className="hover:text-foreground">
                  Student Login
                </Link>
                <Link to="/student/forgot-password" className="hover:text-foreground">
                  Reset Password
                </Link>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-foreground">Mentors</p>
              <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                <Link to="/mentor/signup" className="hover:text-foreground">
                  Mentor Signup
                </Link>
                <Link to="/mentor/login" className="hover:text-foreground">
                  Mentor Login
                </Link>
                <Link to="/mentor/forgot-password" className="hover:text-foreground">
                  Reset Password
                </Link>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-foreground">Platform</p>
              <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> Role-based Access
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5" /> Realtime Chat
                </span>
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5" /> Task Tracking
                </span>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
