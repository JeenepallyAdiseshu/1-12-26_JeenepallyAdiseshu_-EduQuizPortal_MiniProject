import axios from 'axios';
import { supabase } from './supabase';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
)
  .trim()
  .replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      config.headers.Authorization = `Bearer ${session.access_token}`;
    }
  }
  return config;
});

export function extractErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.code === 'ECONNABORTED' || String(error?.message || '').toLowerCase().includes('timeout')) {
    return 'The AI request took too long and timed out. Please try again or choose fewer questions.';
  }
  if (!error?.response && error?.message === 'Network Error') {
    return 'Unable to reach the FastAPI backend server. Make sure uvicorn is running on port 8000.';
  }
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((item) => item?.msg || JSON.stringify(item)).join(', ');
  }
  if (error?.message) {
    return error.message;
  }
  return fallback;
}

export const api = {
  // Health
  health: () => apiClient.get('/health').then((r) => r.data),

  // Auth & Profile
  getMe: () => apiClient.get('/api/auth/me').then((r) => r.data),
  updateProfile: (payload) => apiClient.put('/api/auth/profile', payload).then((r) => r.data),

  // Subjects & Users
  getSubjects: () => apiClient.get('/api/subjects').then((r) => r.data.subjects),
  createSubject: (payload) => apiClient.post('/api/subjects', payload).then((r) => r.data.subject),
  getStudents: (search = '') =>
    apiClient
      .get('/api/users/students', { params: search ? { search } : {} })
      .then((r) => r.data.students),
  getStudentDetail: (id) => apiClient.get(`/api/users/students/${id}`).then((r) => r.data),

  // Question Bank
  getQuestions: (params = {}) =>
    apiClient.get('/api/questions', { params }).then((r) => r.data.questions),
  createQuestion: (payload) => apiClient.post('/api/questions', payload).then((r) => r.data.question),
  createQuestionsBulk: (questions) =>
    apiClient.post('/api/questions/bulk', { questions }).then((r) => r.data),
  updateQuestion: (id, payload) =>
    apiClient.put(`/api/questions/${id}`, payload).then((r) => r.data.question),
  deleteQuestion: (id) => apiClient.delete(`/api/questions/${id}`).then((r) => r.data),

  // Quizzes
  getQuizzes: (params = {}) =>
    apiClient.get('/api/quizzes', { params }).then((r) => r.data.quizzes),
  getQuizDetail: (id) => apiClient.get(`/api/quizzes/${id}`).then((r) => r.data.quiz),
  createQuiz: (payload) => apiClient.post('/api/quizzes', payload).then((r) => r.data.quiz),
  updateQuiz: (id, payload) => apiClient.put(`/api/quizzes/${id}`, payload).then((r) => r.data.quiz),
  togglePublishQuiz: (id, is_published) =>
    apiClient.patch(`/api/quizzes/${id}/publish`, { is_published }).then((r) => r.data.quiz),
  updateQuizQuestions: (id, items) =>
    apiClient.put(`/api/quizzes/${id}/questions`, { items }).then((r) => r.data),
  deleteQuiz: (id) => apiClient.delete(`/api/quizzes/${id}`).then((r) => r.data),

  // Attempts
  getMyAttempts: () => apiClient.get('/api/attempts/my').then((r) => r.data.attempts),
  startAttempt: (quiz_id) => apiClient.post('/api/attempts/start', { quiz_id }).then((r) => r.data),
  getAttempt: (attempt_id) => apiClient.get(`/api/attempts/${attempt_id}`).then((r) => r.data),
  saveAnswer: (attempt_id, question_id, selected_answer) =>
    apiClient
      .put(`/api/attempts/${attempt_id}/answer`, { question_id, selected_answer })
      .then((r) => r.data),
  submitAttempt: (attempt_id, answers = null) =>
    apiClient.post(`/api/attempts/${attempt_id}/submit`, { answers }).then((r) => r.data),

  // Results & Leaderboard
  getMyResults: () => apiClient.get('/api/results/my').then((r) => r.data),
  getResultDetail: (attempt_id) => apiClient.get(`/api/results/${attempt_id}`).then((r) => r.data),
  getLeaderboard: (subject = 'All') =>
    apiClient
      .get('/api/leaderboard', { params: subject && subject !== 'All' ? { subject } : {} })
      .then((r) => r.data),

  // Analytics & Reports
  getAdminAnalytics: () => apiClient.get('/api/analytics/admin').then((r) => r.data),
  getStudentStats: () => apiClient.get('/api/analytics/student').then((r) => r.data),
  getReports: () => apiClient.get('/api/analytics/reports').then((r) => r.data.reports),
  createReport: (payload) => apiClient.post('/api/analytics/reports', payload).then((r) => r.data.report),
  downloadCsvReport: async (quiz_id = null) => {
    const response = await apiClient.get('/api/analytics/reports/csv', {
      params: quiz_id ? { quiz_id } : {},
      responseType: 'blob',
    });
    return response.data;
  },

  // AI Features (Gemini)
  generateAIQuiz: (payload) =>
    apiClient.post('/api/ai/generate-quiz', payload, { timeout: 90000 }).then((r) => r.data),
  getChatHistory: () => apiClient.get('/api/ai/assistant/history').then((r) => r.data.messages),
  clearChatHistory: () => apiClient.delete('/api/ai/assistant/history').then((r) => r.data),
  sendChatMessage: (payload) =>
    apiClient.post('/api/ai/assistant/chat', payload, { timeout: 90000 }).then((r) => r.data),
};
