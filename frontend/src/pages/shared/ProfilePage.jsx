import React, { useState } from 'react';
import { KeyRound, Loader2, Save } from 'lucide-react';
import { Avatar, PageHead, Panel } from '../../components/UI';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

export function ProfilePage() {
  const { profile, refreshProfile, updatePassword } = useAuth();
  const { notify } = useToast();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      notify('Full name must be at least 2 characters.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await api.updateProfile({ full_name: fullName.trim() });
      await refreshProfile();
      notify('Profile updated successfully.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to update profile.'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      notify('Password must be at least 6 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      notify('Passwords do not match.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      notify('Password updated successfully.');
    } catch (err) {
      notify(err?.message || 'Could not update password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <>
      <PageHead
        tag="ACCOUNT SETTINGS"
        title="My Profile"
        desc="Manage your EduQuiz account details and security preferences."
      />

      <div className="grid-2">
        <Panel title="Personal Information" subtitle="Stored securely in your Supabase profile">
          <form className="form-grid" style={{ gridTemplateColumns: '1fr' }} onSubmit={handleSaveProfile}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 6 }}>
              <Avatar name={fullName || profile?.full_name || 'User'} size="lg" />
              <div>
                <b style={{ display: 'block', fontSize: 16 }}>{profile?.full_name}</b>
                <span className="pill purple" style={{ marginTop: 4, textTransform: 'capitalize' }}>
                  {profile?.role} Account
                </span>
              </div>
            </div>

            <label className="field">
              <span className="field-label">Full Name</span>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span className="field-label">Email Address</span>
              <input value={profile?.email || ''} disabled style={{ background: 'var(--bg)' }} />
            </label>

            <label className="field">
              <span className="field-label">Account Role</span>
              <input
                value={(profile?.role || 'student').toUpperCase()}
                disabled
                style={{ background: 'var(--bg)' }}
              />
            </label>

            <div>
              <button type="submit" className="btn primary" disabled={savingProfile}>
                {savingProfile ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
                Save Changes
              </button>
            </div>
          </form>
        </Panel>

        <Panel title="Update Password" subtitle="Set a new password for your EduQuiz login">
          <form className="form-grid" style={{ gridTemplateColumns: '1fr' }} onSubmit={handleChangePassword}>
            <label className="field">
              <span className="field-label">New Password</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                minLength={6}
                required
              />
            </label>

            <label className="field">
              <span className="field-label">Confirm New Password</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                minLength={6}
                required
              />
            </label>

            <div>
              <button type="submit" className="btn secondary" disabled={savingPassword}>
                {savingPassword ? <Loader2 size={15} className="spin" /> : <KeyRound size={15} />}
                Change Password
              </button>
            </div>
          </form>
        </Panel>
      </div>
    </>
  );
}
