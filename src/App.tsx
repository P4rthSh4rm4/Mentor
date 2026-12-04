import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { ProtectedRoute } from '@/components/shared/ProtectedRoute'
import { AuthProvider } from '@/contexts/AuthContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { LandingPage } from '@/pages/LandingPage'
import { AuthPortalPage } from '@/pages/auth/AuthPortalPage'
import { MentorSetupPage } from '@/pages/auth/MentorSetupPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { StudentSetupPage } from '@/pages/auth/StudentSetupPage'
import { MentorLayout } from '@/pages/mentor/MentorLayout'
import { MentorMessagesPage } from '@/pages/mentor/MentorMessagesPage'
import { MentorOverviewPage } from '@/pages/mentor/MentorOverviewPage'
import { MentorPortalPage } from '@/pages/mentor/MentorPortalPage'
import { MentorProfilePage } from '@/pages/mentor/MentorProfilePage'
import { MentorRequestsPage } from '@/pages/mentor/MentorRequestsPage'
import { MentorSessionsPage } from '@/pages/mentor/MentorSessionsPage'
import { MentorStudentsPage } from '@/pages/mentor/MentorStudentsPage'
import { MentorTasksPage } from '@/pages/mentor/MentorTasksPage'
import { FindMentorPage } from '@/pages/student/FindMentorPage'
import { MyMentorshipPage } from '@/pages/student/MyMentorshipPage'
import { StudentLayout } from '@/pages/student/StudentLayout'
import { StudentMessagesPage } from '@/pages/student/StudentMessagesPage'
import { StudentOverviewPage } from '@/pages/student/StudentOverviewPage'
import { StudentProfilePage } from '@/pages/student/StudentProfilePage'
import { StudentSessionsPage } from '@/pages/student/StudentSessionsPage'
import { StudentTasksPage } from '@/pages/student/StudentTasksPage'

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/for-mentors" element={<MentorPortalPage />} />

            {/* Separate Student & Mentor Auth Entry Points */}
            <Route
              path="/student/login"
              element={<AuthPortalPage role="student" mode="login" />}
            />
            <Route
              path="/student/signup"
              element={<AuthPortalPage role="student" mode="signup" />}
            />
            <Route
              path="/student/forgot-password"
              element={<AuthPortalPage role="student" mode="forgot" />}
            />

            <Route
              path="/mentor/login"
              element={<AuthPortalPage role="mentor" mode="login" />}
            />
            <Route
              path="/mentor/signup"
              element={<AuthPortalPage role="mentor" mode="signup" />}
            />
            <Route
              path="/mentor/forgot-password"
              element={<AuthPortalPage role="mentor" mode="forgot" />}
            />

            <Route path="/auth/reset-password" element={<ResetPasswordPage />} />

            {/* Role-specific Profile Setup */}
            <Route
              path="/student/setup"
              element={
                <ProtectedRoute allowedRole="student" allowIncompleteSetup>
                  <StudentSetupPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mentor/setup"
              element={
                <ProtectedRoute allowedRole="mentor" allowIncompleteSetup>
                  <MentorSetupPage />
                </ProtectedRoute>
              }
            />

            {/* Protected Student Dashboard */}
            <Route
              path="/student"
              element={
                <ProtectedRoute allowedRole="student">
                  <StudentLayout
                    title="Student Workspace"
                    subtitle="Manage your mentorship, sessions, tasks, and growth"
                  />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/student/dashboard" replace />} />
              <Route path="dashboard" element={<StudentOverviewPage />} />
              <Route path="mentors" element={<FindMentorPage />} />
              <Route path="mentorship" element={<MyMentorshipPage />} />
              <Route path="sessions" element={<StudentSessionsPage />} />
              <Route path="tasks" element={<StudentTasksPage />} />
              <Route path="messages" element={<StudentMessagesPage />} />
              <Route path="profile" element={<StudentProfilePage />} />
            </Route>

            {/* Protected Mentor Dashboard */}
            <Route
              path="/mentor"
              element={<MentorPortalPage />}
            />
            <Route
              path="/mentor"
              element={
                <ProtectedRoute allowedRole="mentor">
                  <MentorLayout
                    title="Mentor Workspace"
                    subtitle="Guide students, manage availability, and review deliverables"
                  />
                </ProtectedRoute>
              }
            >
              <Route path="dashboard" element={<MentorOverviewPage />} />
              <Route path="students" element={<MentorStudentsPage />} />
              <Route path="requests" element={<MentorRequestsPage />} />
              <Route path="sessions" element={<MentorSessionsPage />} />
              <Route path="tasks" element={<MentorTasksPage />} />
              <Route path="messages" element={<MentorMessagesPage />} />
              <Route path="profile" element={<MentorProfilePage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
