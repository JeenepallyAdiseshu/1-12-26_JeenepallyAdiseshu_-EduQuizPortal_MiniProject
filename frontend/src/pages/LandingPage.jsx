import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Database,
  GraduationCap,
  Mail,
  MapPin,
  Send,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { Brand } from '../components/Brand';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const FEATURES = [
  {
    icon: BookOpen,
    title: 'Smart Online Quizzes',
    desc: 'Timed assessments with question randomization, option shuffling, and a clear navigation palette.',
  },
  {
    icon: ClipboardCheck,
    title: 'Automated Evaluation',
    desc: 'Server-side grading calculates marks, percentages, and pass status accurately the moment you submit.',
  },
  {
    icon: Sparkles,
    title: 'AI Quiz Generation',
    desc: 'Administrators generate topic-aligned multiple-choice questions with explanations powered by Google Gemini.',
  },
  {
    icon: Zap,
    title: 'Instant Results',
    desc: 'Students view score breakdowns, completion time, and answer explanations based on quiz feedback rules.',
  },
  {
    icon: BarChart3,
    title: 'Performance Analytics',
    desc: 'Interactive Recharts dashboards track subject-wise scores, pass rates, and student participation trends.',
  },
  {
    icon: Award,
    title: 'Student Leaderboard',
    desc: 'Real-time database rankings motivate consistent study and recognize top performers across subjects.',
  },
  {
    icon: Database,
    title: 'Question Bank Management',
    desc: 'Organize reusable questions across Python, Java, SQL, AI, ML, Computer Science, and custom subjects.',
  },
  {
    icon: Users,
    title: 'AI Learning Assistant',
    desc: '24/7 Gemini-powered study tutor explains tough concepts, missed quiz answers, and practice examples.',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Register or Sign In',
    desc: 'Create a student account or sign in securely through Supabase Authentication.',
  },
  {
    num: '02',
    title: 'Select a Quiz',
    desc: 'Browse published assessments by subject, difficulty level, and duration.',
  },
  {
    num: '03',
    title: 'Attempt Questions',
    desc: 'Answer one question at a time with live countdown timer and question palette.',
  },
  {
    num: '04',
    title: 'Submit & View Results',
    desc: 'Get instant scores, detailed answer explanations, and updated leaderboard rank.',
  },
];

export function LandingPage() {
  const { session, isAdmin } = useAuth();
  const { notify } = useToast();
  const [contact, setContact] = useState({ name: '', email: '', message: '' });

  const dashboardPath = isAdmin ? '/admin/dashboard' : '/student/dashboard';

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contact.name.trim() || !contact.email.trim() || !contact.message.trim()) {
      notify('Please complete all fields before sending your message.', 'error');
      return;
    }
    notify('Thank you! Your inquiry has been noted by the EduQuiz team.');
    setContact({ name: '', email: '', message: '' });
  };

  return (
    <div className="landing-page" id="home">
      <header className="landing-header">
        <div className="landing-nav">
          <Brand to="/" />
          <nav className="landing-links" aria-label="Primary Navigation">
            <a href="#home">Home</a>
            <a href="#about">About</a>
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#contact">Contact</a>
          </nav>
          <div className="landing-nav-actions">
            {session ? (
              <Link to={dashboardPath} className="btn primary">
                Go to Dashboard →
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn secondary">
                  Login
                </Link>
                <Link to="/register" className="btn primary">
                  Get Started →
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="landing-hero">
          <div className="hero-copy">
            <span className="eyebrow">AI-POWERED SMART ASSESSMENT PLATFORM</span>
            <h1>
              Smart Learning. <em>Smarter Assessments.</em>
            </h1>
            <p>
              EduQuiz Portal simplifies online examinations for students, teachers, and
              administrators — combining secure timed quizzes, automated evaluation, real-time
              analytics, and Google Gemini AI assistance in one unified platform.
            </p>
            <div className="hero-actions">
              <Link to={session ? dashboardPath : '/register'} className="btn primary lg">
                {session ? 'Open Workspace' : 'Get Started Free'} →
              </Link>
              <a href="#features" className="btn secondary lg">
                Explore Features
              </a>
            </div>
            <div className="hero-proof">
              <span>
                <CheckCircle2 size={16} color="var(--success)" /> Secure Role-Based Access
              </span>
              <span>
                <CheckCircle2 size={16} color="var(--success)" /> Instant Auto-Grading
              </span>
              <span>
                <CheckCircle2 size={16} color="var(--success)" /> Gemini AI Tutor & Generator
              </span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="visual-glow" />
            <div className="quiz-preview">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingBottom: 14,
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <span className="pill good">● Live Quiz Mode</span>
                <b style={{ fontSize: 13 }}>09:42 remaining</b>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: 16,
                  fontSize: 11,
                  fontWeight: 800,
                  color: 'var(--primary)',
                }}
              >
                <span>PYTHON FUNDAMENTALS</span>
                <span style={{ color: 'var(--text-muted)' }}>Q 02 / 05</span>
              </div>
              <h3 style={{ fontSize: 17, margin: '10px 0 14px', lineHeight: 1.45 }}>
                Which keyword is used to define a function in Python?
              </h3>
              <div className="preview-option">
                <span>A. func</span>
              </div>
              <div className="preview-option selected">
                <span>B. def</span>
                <span>✓</span>
              </div>
              <div className="preview-option">
                <span>C. function</span>
              </div>
              <div className="preview-option">
                <span>D. define</span>
              </div>
              <div className="progress-track" style={{ marginTop: 18, marginBottom: 8 }}>
                <div className="progress-fill" style={{ width: '40%' }} />
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  color: 'var(--text-muted)',
                }}
              >
                <span>Progress: 40%</span>
                <b style={{ color: 'var(--primary)' }}>Next Question →</b>
              </div>
            </div>

            <div className="float-card left">
              <div className="metric-icon">
                <Sparkles size={16} />
              </div>
              <div>
                <b style={{ display: 'block', fontSize: 13 }}>AI Study Companion</b>
                <small style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                  Instant concept explanations
                </small>
              </div>
            </div>

            <div className="float-card right">
              <b style={{ fontSize: 22, color: 'var(--primary)', display: 'block' }}>6+</b>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Core CS Subjects</span>
            </div>
          </div>
        </section>

        {/* About */}
        <section className="landing-band soft" id="about">
          <div className="landing-band-inner grid-split">
            <div>
              <span className="eyebrow">ABOUT EDUQUIZ PORTAL</span>
              <h2 style={{ fontSize: 34, margin: '10px 0 14px', letterSpacing: '-0.8px' }}>
                Built to modernize online assessments.
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: 15 }}>
                Traditional paper tests and manual spreadsheets slow down feedback and increase
                administrative workload. EduQuiz Portal brings assessment authoring, secure delivery,
                instant grading, and AI-guided revision into one clean platform.
              </p>
            </div>
            <div className="grid-2">
              <div className="panel" style={{ marginBottom: 0 }}>
                <h3 style={{ fontSize: 16, marginBottom: 8 }}>For Students</h3>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Attempt quizzes anywhere, receive instant evaluation with clear explanations,
                  track topic-by-topic progress, compete on the leaderboard, and learn faster with
                  the AI Learning Assistant.
                </p>
              </div>
              <div className="panel" style={{ marginBottom: 0 }}>
                <h3 style={{ fontSize: 16, marginBottom: 8 }}>For Administrators</h3>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Build reusable question banks, generate draft questions in seconds with Gemini AI,
                  publish timed quizzes, monitor student activity, and export CSV/printable reports.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 8 Key Features */}
        <section className="landing-band" id="features">
          <div className="section-head center">
            <span className="eyebrow">PLATFORM CAPABILITIES</span>
            <h2>
              Everything required for <em>smart assessments.</em>
            </h2>
            <p>
              Purpose-built workflows for secure online testing, analytics, and AI-assisted
              learning.
            </p>
          </div>
          <div className="feature-grid-4">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <article className="feature-card" key={feat.title}>
                  <div className="feature-icon">
                    <Icon size={20} />
                  </div>
                  <h3>{feat.title}</h3>
                  <p>{feat.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section className="landing-band soft" id="how-it-works">
          <div className="landing-band-inner">
            <div className="section-head">
              <span className="eyebrow">HOW IT WORKS</span>
              <h2>Four simple steps from sign-in to mastery.</h2>
            </div>
            <div className="feature-grid-4">
              {STEPS.map((step) => (
                <div className="panel" style={{ marginBottom: 0 }} key={step.num}>
                  <div
                    style={{
                      font: '800 22px var(--heading)',
                      color: 'var(--primary)',
                      marginBottom: 12,
                    }}
                  >
                    {step.num}
                  </div>
                  <h3 style={{ fontSize: 16, marginBottom: 8 }}>{step.title}</h3>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="landing-band" id="benefits">
          <div className="section-head center">
            <span className="eyebrow">WHO BENEFITS</span>
            <h2>
              Designed for <em>every role</em> in education.
            </h2>
          </div>
          <div className="benefits-grid">
            <div className="panel" style={{ marginBottom: 0 }}>
              <div className="feature-icon">
                <GraduationCap size={20} />
              </div>
              <h3 style={{ fontSize: 18, marginBottom: 8 }}>Students</h3>
              <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
                Practice flexibly, spot weak subjects early, understand mistakes immediately, and
                stay motivated through personal analytics and leaderboards.
              </p>
            </div>
            <div className="panel" style={{ marginBottom: 0 }}>
              <div className="feature-icon">
                <Users size={20} />
              </div>
              <h3 style={{ fontSize: 18, marginBottom: 8 }}>Teachers & Mentors</h3>
              <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
                Eliminate manual grading, reuse categorized question banks, and leverage Gemini AI
                to draft high-quality assessments in minutes.
              </p>
            </div>
            <div className="panel" style={{ marginBottom: 0 }}>
              <div className="feature-icon">
                <Building2 size={20} />
              </div>
              <h3 style={{ fontSize: 18, marginBottom: 8 }}>Educational Institutions</h3>
              <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
                Standardize evaluations with server-side scoring, role-based access control, row
                level security, and downloadable performance reports.
              </p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <div style={{ padding: '0 24px' }}>
          <section className="landing-cta">
            <span className="eyebrow light">READY TO BEGIN?</span>
            <h2>Start smarter assessments with EduQuiz Portal.</h2>
            <p>
              Create your student account in seconds or sign in to access your assessment workspace.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/register" className="btn white lg">
                Create Student Account →
              </Link>
              <Link to="/login" className="btn secondary lg">
                Sign In
              </Link>
            </div>
          </section>
        </div>

        {/* Contact */}
        <section className="landing-band soft" id="contact">
          <div className="landing-band-inner grid-split">
            <div>
              <span className="eyebrow">CONTACT & SUPPORT</span>
              <h2 style={{ fontSize: 32, margin: '10px 0 12px' }}>Have questions or feedback?</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
                Reach out to our academic platform support team for onboarding assistance, admin
                account provisioning, or technical questions.
              </p>
              <div style={{ display: 'grid', gap: 12, fontSize: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Mail size={18} color="var(--primary)" />
                  <span>support@eduquizportal.edu</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <MapPin size={18} color="var(--primary)" />
                  <span>Academic Smart Assessment Suite · Cloud-Hosted</span>
                </div>
              </div>
            </div>

            <form className="panel form-grid" style={{ marginBottom: 0 }} onSubmit={handleContactSubmit}>
              <label className="field">
                <span className="field-label">Your Name</span>
                <input
                  value={contact.name}
                  onChange={(e) => setContact({ ...contact, name: e.target.value })}
                  placeholder="Enter your name"
                />
              </label>
              <label className="field">
                <span className="field-label">Email Address</span>
                <input
                  type="email"
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  placeholder="you@example.com"
                />
              </label>
              <label className="field wide">
                <span className="field-label">Message</span>
                <textarea
                  rows={3}
                  value={contact.message}
                  onChange={(e) => setContact({ ...contact, message: e.target.value })}
                  placeholder="How can we help you?"
                />
              </label>
              <div className="wide">
                <button type="submit" className="btn primary">
                  <Send size={15} />
                  Send Message
                </button>
              </div>
            </form>
          </div>
        </section>
      </main>

      <footer className="app-footer" style={{ padding: '24px 32px' }}>
        <div
          style={{
            maxWidth: 1320,
            width: '100%',
            margin: '0 auto',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <Brand to="/" />
          <span>© 2026 EduQuiz Portal · AI-Powered Smart Assessment Platform</span>
          <div style={{ display: 'flex', gap: 18, fontWeight: 600 }}>
            <a href="#features" style={{ textDecoration: 'none' }}>
              Features
            </a>
            <a href="#about" style={{ textDecoration: 'none' }}>
              About
            </a>
            <Link to="/login" style={{ textDecoration: 'none', color: 'var(--primary)' }}>
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
