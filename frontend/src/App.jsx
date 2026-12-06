import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AuthPage } from './pages/AuthPage';
import { LandingPage } from './pages/LandingPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { AIQuizGenerator } from './pages/admin/AIQuizGenerator';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AnalyticsPage } from './pages/admin/AnalyticsPage';
import { ManageQuizzes } from './pages/admin/ManageQuizzes';
import { QuestionBank } from './pages/admin/QuestionBank';
import { ReportsPage } from './pages/admin/ReportsPage';
import { StudentsPage } from './pages/admin/StudentsPage';
import { ProfilePage } from './pages/shared/ProfilePage';
import { AIAssistantPage } from './pages/student/AIAssistantPage';
import { ExploreQuizzes } from './pages/student/ExploreQuizzes';
import { LeaderboardPage } from './pages/student/LeaderboardPage';
import { MyAttempts } from './pages/student/MyAttempts';
import { MyResults } from './pages/student/MyResults';
import { QuizAttemptPage } from './pages/student/QuizAttemptPage';
import { StudentDashboard } from './pages/student/StudentDashboard';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<AuthPage key="login" initialMode="login" />} />
            <Route path="/register" element={<AuthPage key="register" initialMode="register" />} />
            <Route path="/forgot-password" element={<AuthPage key="forgot" initialMode="forgot" />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Admin Protected Routes */}
            <Route element={<ProtectedRoute allowedRole="admin" />}>
              <Route element={<Layout />}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/quizzes" element={<ManageQuizzes />} />
                <Route path="/admin/questions" element={<QuestionBank />} />
                <Route path="/admin/students" element={<StudentsPage />} />
                <Route path="/admin/analytics" element={<AnalyticsPage />} />
                <Route path="/admin/reports" element={<ReportsPage />} />
                <Route path="/admin/ai-generator" element={<AIQuizGenerator />} />
                <Route path="/admin/profile" element={<ProfilePage />} />
              </Route>
            </Route>

            {/* Student Protected Routes */}
            <Route element={<ProtectedRoute allowedRole="student" />}>
              <Route path="/student/quiz/:attemptId" element={<QuizAttemptPage />} />
              <Route element={<Layout />}>
                <Route path="/student/dashboard" element={<StudentDashboard />} />
                <Route path="/student/quizzes" element={<ExploreQuizzes />} />
                <Route path="/student/attempts" element={<MyAttempts />} />
                <Route path="/student/results" element={<MyResults />} />
                <Route path="/student/leaderboard" element={<LeaderboardPage />} />
                <Route path="/student/assistant" element={<AIAssistantPage />} />
                <Route path="/student/profile" element={<ProfilePage />} />
              </Route>
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
