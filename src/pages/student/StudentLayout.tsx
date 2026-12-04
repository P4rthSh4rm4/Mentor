import { Outlet } from 'react-router-dom'
import {
  BookOpen,
  Calendar,
  ClipboardList,
  Compass,
  LayoutDashboard,
  MessageSquare,
  UserCircle,
} from 'lucide-react'
import { DashboardShell, type NavItem } from '@/components/shared/DashboardShell'

const STUDENT_NAV: NavItem[] = [
  { label: 'Overview', to: '/student/dashboard', icon: LayoutDashboard },
  { label: 'Find a Mentor', to: '/student/mentors', icon: Compass },
  { label: 'My Mentorship', to: '/student/mentorship', icon: BookOpen },
  { label: 'Sessions', to: '/student/sessions', icon: Calendar },
  { label: 'Tasks & Assignments', to: '/student/tasks', icon: ClipboardList },
  { label: 'Messages', to: '/student/messages', icon: MessageSquare },
  { label: 'Profile', to: '/student/profile', icon: UserCircle },
]

export function StudentLayout({
  title,
  subtitle,
}: {
  title: string
  subtitle?: string
}) {
  return (
    <DashboardShell title={title} subtitle={subtitle} navItems={STUDENT_NAV}>
      <Outlet />
    </DashboardShell>
  )
}
