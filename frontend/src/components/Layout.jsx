import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  ClipboardList,
  Database,
  FileBarChart2,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Brand } from './Brand';
import { Avatar, ConfirmModal } from './UI';

const ADMIN_NAV = [
  {
    group: 'Management',
    items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/admin/quizzes', label: 'Manage Quizzes', icon: ClipboardList },
      { to: '/admin/questions', label: 'Question Bank', icon: Database },
      { to: '/admin/students', label: 'Students', icon: Users },
      { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/admin/reports', label: 'Reports', icon: FileBarChart2 },
    ],
  },
  {
    group: 'Tools & Account',
    items: [
      { to: '/admin/ai-generator', label: 'AI Quiz Generator', icon: Sparkles, badge: 'AI' },
      { to: '/admin/profile', label: 'My Profile', icon: User },
    ],
  },
];

const STUDENT_NAV = [
  {
    group: 'Learning',
    items: [
      { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/student/quizzes', label: 'Explore Quizzes', icon: BookOpen },
      { to: '/student/attempts', label: 'My Attempts', icon: History },
      { to: '/student/results', label: 'My Results', icon: ClipboardList },
      { to: '/student/leaderboard', label: 'Leaderboard', icon: Award },
    ],
  },
  {
    group: 'Tools & Account',
    items: [
      { to: '/student/assistant', label: 'AI Learning Assistant', icon: Sparkles, badge: 'AI' },
      { to: '/student/profile', label: 'My Profile', icon: User },
    ],
  },
];

const TITLES = {
  '/admin/dashboard': 'Admin Dashboard',
  '/admin/quizzes': 'Manage Quizzes',
  '/admin/questions': 'Question Bank',
  '/admin/students': 'Students',
  '/admin/analytics': 'Analytics',
  '/admin/reports': 'Reports',
  '/admin/ai-generator': 'AI Quiz Generator',
  '/admin/profile': 'My Profile',
  '/student/dashboard': 'Student Dashboard',
  '/student/quizzes': 'Explore Quizzes',
  '/student/attempts': 'My Attempts',
  '/student/results': 'My Results',
  '/student/leaderboard': 'Leaderboard',
  '/student/assistant': 'AI Learning Assistant',
  '/student/profile': 'My Profile',
};

export function Layout() {
  const { profile, isAdmin, signOut, authError } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const navGroups = isAdmin ? ADMIN_NAV : STUDENT_NAV;
  const pageTitle = TITLES[location.pathname] || 'Workspace';
  const displayName = profile?.full_name || 'User';

  const handleLogout = async () => {
    setConfirmLogout(false);
    await signOut();
    navigate('/');
  };

  return (
    <div className="app-layout">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-top">
          <Brand to={isAdmin ? '/admin/dashboard' : '/student/dashboard'} />
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.group}>
              <div className="nav-group-label">{group.group}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                    {item.badge && <span className="nav-badge">{item.badge}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}

          <div className="nav-group">
            <button
              type="button"
              className="nav-link"
              style={{ color: 'var(--danger)' }}
              onClick={() => setConfirmLogout(true)}
            >
              <LogOut size={18} />
              <span>Logout</span>
            </button>
          </div>
        </nav>

        <div className="side-spacer" />

        <div className="side-tip">
          <div className="side-tip-icon">
            <Sparkles size={16} />
          </div>
          <b>{isAdmin ? 'AI Question Drafting' : 'Need study help?'}</b>
          <p>
            {isAdmin
              ? 'Generate and review topic-based MCQs with Gemini AI.'
              : 'Ask your AI Learning Assistant for clear explanations.'}
          </p>
          <button
            type="button"
            className="text-link"
            onClick={() => {
              setSidebarOpen(false);
              navigate(isAdmin ? '/admin/ai-generator' : '/student/assistant');
            }}
          >
            Open AI Tool →
          </button>
        </div>

        <div className="side-account">
          <Avatar name={displayName} />
          <div className="side-account-info">
            <b>{displayName}</b>
            <small>{profile?.role || 'student'} account</small>
          </div>
        </div>
      </aside>

      <main className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div className="crumb">
              <span>EduQuiz Portal</span>
              <span>/</span>
              <b>{pageTitle}</b>
            </div>
          </div>

          <div className="top-actions">
            <span className="status-pill">
              <span className="status-dot" />
              System Online
            </span>
            <NavLink
              to={isAdmin ? '/admin/profile' : '/student/profile'}
              className="top-avatar-btn"
            >
              <Avatar name={displayName} />
              <span>{displayName}</span>
            </NavLink>
            <button
              type="button"
              className="btn sm secondary"
              onClick={() => setConfirmLogout(true)}
            >
              <LogOut size={14} />
              Sign out
            </button>
          </div>
        </header>

        <div className="app-content">
          {authError && (
            <div className="form-error" style={{ marginBottom: 18 }}>
              Backend connection note: {authError}
            </div>
          )}
          <Outlet />
        </div>

        <footer className="app-footer">
          <span>© 2026 EduQuiz Portal — AI-Powered Smart Assessment Platform</span>
          <span>Smart Learning. Smarter Assessments.</span>
        </footer>
      </main>

      <ConfirmModal
        open={confirmLogout}
        icon={<LogOut size={20} />}
        title="Sign out of EduQuiz?"
        message="Are you sure you want to end your current session?"
        confirmLabel="Yes, sign out"
        danger
        onCancel={() => setConfirmLogout(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}
