import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../lib/api';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const syncProfile = useCallback(async (activeSession) => {
    if (!activeSession?.user) {
      setProfile(null);
      setAuthError('');
      return null;
    }

    try {
      const me = await api.getMe();
      setProfile(me);
      setAuthError('');
      return me;
    } catch (err) {
      // Fallback to basic student view if backend is temporarily unreachable
      const metaName = activeSession.user.user_metadata?.full_name;
      const email = activeSession.user.email || '';
      const fallbackName =
        metaName ||
        email
          .split('@')[0]
          .replace(/[._-]/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase()) ||
        'Student';
      const fallbackProfile = {
        id: activeSession.user.id,
        full_name: fallbackName,
        email,
        role: 'student',
      };
      setProfile(fallbackProfile);
      setAuthError(extractErrorMessage(err, 'Could not connect to backend API.'));
      return fallbackProfile;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function init() {
      if (!isSupabaseConfigured || !supabase) {
        if (mounted) {
          setLoading(false);
        }
        return;
      }

      const {
        data: { session: initialSession },
      } = await supabase.auth.getSession();

      if (!mounted) return;
      setSession(initialSession);
      if (initialSession) {
        await syncProfile(initialSession);
      }
      if (mounted) {
        setLoading(false);
      }
    }

    init();

    if (!supabase) return undefined;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (!mounted) return;
      setSession(newSession);
      if (newSession) {
        await syncProfile(newSession);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [syncProfile]);

  const signIn = async (email, password, expectedPortal = 'any') => {
    if (!supabase) {
      throw new Error(
        'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.'
      );
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw error;
    }

    const loadedProfile = await syncProfile(data.session);
    if (expectedPortal === 'admin' && loadedProfile?.role !== 'admin') {
      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);
      throw new Error(
        'This account does not have Administrator privileges. Please sign in through the Student Login tab.'
      );
    }
    return loadedProfile;
  };

  const signUpStudent = async (fullName, email, password) => {
    if (!supabase) {
      throw new Error(
        'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.'
      );
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (error) {
      throw error;
    }

    if (data.session) {
      await syncProfile(data.session);
    }
    return data;
  };

  const requestPasswordReset = async (email) => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      throw error;
    }
  };

  const updatePassword = async (newPassword) => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw error;
    }
  };

  const refreshProfile = async () => {
    if (session) {
      return syncProfile(session);
    }
    return null;
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        loading,
        authError,
        isConfigured: isSupabaseConfigured,
        isAdmin: profile?.role === 'admin',
        signIn,
        signUpStudent,
        requestPasswordReset,
        updatePassword,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
