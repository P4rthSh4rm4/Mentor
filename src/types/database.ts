export type UserRole = 'student' | 'mentor'

export type VerificationStatus = 'pending' | 'verified' | 'rejected'
export type RequestStatus = 'pending' | 'accepted' | 'rejected'
export type MentorshipStatus = 'active' | 'completed' | 'paused'
export type SessionStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rescheduled'
export type TaskStatus = 'pending' | 'in_progress' | 'submitted' | 'completed'

export interface AvailabilitySlot {
  id: string
  day: string
  startTime: string
  endTime: string
  timezone?: string
}

export interface Profile {
  id: string
  full_name: string
  email: string
  role: UserRole
  avatar_url: string | null
  created_at: string
}

export interface StudentProfile {
  id: string
  user_id: string
  college: string
  degree: string
  year: string
  skills: string[]
  interests: string[]
  career_goals: string
  resume_url: string | null
  progress_score: number
  updated_at: string
}

export interface MentorProfile {
  id: string
  user_id: string
  expertise: string[]
  category: string
  experience: number
  bio: string
  linkedin_url: string
  portfolio_url: string
  hourly_rate: number
  availability: AvailabilitySlot[]
  is_available: boolean
  verification_status: VerificationStatus
  updated_at: string
}

export interface MentorDirectoryItem {
  profile: Profile
  mentor: MentorProfile
  avgRating: number
  reviewCount: number
}

export interface MentorshipRequest {
  id: string
  student_id: string
  mentor_id: string
  message: string
  goals: string
  status: RequestStatus
  created_at: string
  student?: Profile & { student_profile?: StudentProfile | null }
  mentor?: Profile & { mentor_profile?: MentorProfile | null }
}

export interface Mentorship {
  id: string
  student_id: string
  mentor_id: string
  goals: string
  progress: number
  status: MentorshipStatus
  start_date: string
  end_date: string | null
  created_at: string
  student?: Profile & { student_profile?: StudentProfile | null }
  mentor?: Profile & { mentor_profile?: MentorProfile | null }
}

export interface MentorNote {
  id: string
  mentor_id: string
  student_id: string
  note: string
  updated_at: string
}

export interface Session {
  id: string
  mentorship_id: string | null
  student_id: string
  mentor_id: string
  title: string
  scheduled_at: string
  duration: number
  meeting_link: string
  session_notes: string
  status: SessionStatus
  created_at: string
  student?: Profile
  mentor?: Profile
}

export interface Task {
  id: string
  mentorship_id: string
  mentor_id: string
  student_id: string
  title: string
  description: string
  deadline: string | null
  status: TaskStatus
  created_at: string
  submissions?: Submission[]
  student?: Profile
  mentor?: Profile
}

export interface Submission {
  id: string
  task_id: string
  student_id: string
  file_url: string | null
  file_name: string | null
  submission_text: string
  feedback: string | null
  rating: number | null
  submitted_at: string
  reviewed_at: string | null
}

export interface Message {
  id: string
  sender_id: string
  receiver_id: string
  content: string
  attachment_url: string | null
  attachment_name: string | null
  created_at: string
  read_at: string | null
}

export interface Notification {
  id: string
  user_id: string
  title: string
  description: string
  link: string
  is_read: boolean
  created_at: string
}

export interface Review {
  id: string
  student_id: string
  mentor_id: string
  rating: number
  review_text: string
  created_at: string
  student?: Profile
}

export interface PlatformStats {
  total_mentors: number
  total_students: number
  completed_sessions: number
  active_mentorships: number
  avg_rating: number
}
