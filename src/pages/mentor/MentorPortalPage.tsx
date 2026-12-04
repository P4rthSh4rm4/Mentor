import { Link, Navigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { SetupBanner } from '@/components/shared/SetupBanner'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'

export function MentorPortalPage() {
  const { profile } = useAuth()

  if (profile?.role === 'mentor') {
    return <Navigate to="/mentor/dashboard" replace />
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SetupBanner />

      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm">
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
                Home
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/mentor/login">Mentor Login</Link>
            </Button>
            <Button asChild size="sm" className="bg-violet-600 hover:bg-violet-500">
              <Link to="/mentor/signup">Join as Mentor</Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-border/60">
        <div className="bg-grid-pattern absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="relative mx-auto max-w-5xl px-4 py-16 text-center sm:px-6 sm:py-24">
          <Badge variant="violet" className="mb-4 px-3 py-1">
            <Award className="h-3.5 w-3.5" />
            Dedicated Mentor Workspace
          </Badge>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Lead Mentees with{' '}
            <span className="bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent dark:from-violet-400 dark:to-indigo-400">
              Structure &amp; Clarity.
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            Review incoming mentorship requests, publish weekly availability slots, assign
            projects, evaluate student submissions, and keep private mentoring notes — all
            in a dedicated mentor-only workspace.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Button
              asChild
              size="lg"
              className="bg-violet-600 text-white hover:bg-violet-500 shadow-glow"
            >
              <Link to="/mentor/login">
                Sign In as Mentor
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/mentor/signup">Create Mentor Account</Link>
            </Button>
          </div>

          <p className="mt-5 text-xs text-muted-foreground">
            Are you a student looking for guidance?{' '}
            <Link to="/student/login" className="font-medium text-primary hover:underline">
              Switch to Student Login →
            </Link>
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Users,
              title: 'Student & Request Management',
              desc: 'Inspect student goals, skills, and resumes before accepting requests. Track cohort progress at a glance.',
            },
            {
              icon: Calendar,
              title: 'Availability & 1:1 Scheduling',
              desc: 'Publish weekly open slots, approve or reschedule bookings, attach meeting links, and record session takeaways.',
            },
            {
              icon: ClipboardCheck,
              title: 'Tasks, Grading & Private Notes',
              desc: 'Assign hands-on deliverables with deadlines, review submitted files, and keep mentor-only private notes.',
            },
            {
              icon: MessageSquare,
              title: 'Realtime Chat & File Sharing',
              desc: 'Communicate directly with assigned mentees and share architecture docs, links, and resources securely.',
            },
            {
              icon: ShieldCheck,
              title: 'Verified Mentor Profile',
              desc: 'Showcase your biography, years of experience, LinkedIn, portfolio, and verification status.',
            },
            {
              icon: Lock,
              title: 'Strict Role-Based Security',
              desc: 'Protected routes and PostgreSQL Row Level Security isolate mentor data and private mentoring notes.',
            },
          ].map((item) => (
            <Card key={item.title} className="hover:shadow-card">
              <CardContent className="p-6">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600/10 text-violet-600 dark:text-violet-400">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.desc}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mt-12 border-violet-500/20 bg-gradient-to-r from-violet-600/10 via-indigo-600/5 to-transparent">
          <CardContent className="flex flex-col justify-between gap-6 p-7 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold">Ready to enter the Mentor Dashboard?</h2>
              <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-violet-500" />
                  Register using the Mentor Sign Up page to receive mentor role access
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-violet-500" />
                  Complete your mentor bio &amp; expertise in onboarding
                </li>
              </ul>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="bg-violet-600 hover:bg-violet-500">
                <Link to="/mentor/login">Mentor Login</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/mentor/signup">Mentor Sign Up</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
