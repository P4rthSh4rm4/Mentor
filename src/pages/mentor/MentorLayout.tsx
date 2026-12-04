import { Outlet } from 'react-router-dom'
import {
  Calendar,
  ClipboardCheck,
  Inbox,
  LayoutDashboard,
  MessageSquare,
  UserCog,
  Users,
} from 'lucide-react'
import { DashboardShell, type NavItem } from '@/components/shared/DashboardShell'

const MENTOR_NAV: NavItem[] = [
  { label: 'Overview', to: '/mentor/dashboard', icon: LayoutDashboard },
  { label: 'Students', to: '/mentor/students', icon: Users },
  { label: 'Requests', to: '/mentor/requests', icon: Inbox },
  { label: 'Sessions', to: '/mentor/sessions', icon: Calendar },
  { label: 'Tasks & Feedback', to: '/mentor/tasks', icon: ClipboardCheck },
  { label: 'Messages', to: '/mentor/messages', icon: MessageSquare },
  { label: 'Mentor Profile', to: '/mentor/profile', icon: UserCog },
]

export function MentorLayout({
  title,
  subtitle,
}: {
  title: string
  subtitle?: string
}) {
  return (
    <DashboardShell title={title} subtitle={subtitle} navItems={MENTOR_NAV}>
      <Outlet />
    </DashboardShell>
  )
}
