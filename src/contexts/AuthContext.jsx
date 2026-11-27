import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getDemoProfiles, loadDemoState, saveDemoState } from '../lib/demoStore';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSupabaseProfile = useCallback(async (authUser) => {
    if (!authUser || !supabase) {
      setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, role, created_at')
      .eq('id', authUser.id)
      .single();

    if (error) {
      // Fallback profile derived from auth metadata if trigger hasn't settled yet
      const fallback = {
        id: authUser.id,
        email: authUser.email,
        full_name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'Student',
        role: 'student',
      };
      setProfile(fallback);
      return fallback;
    }

    setProfile(data);
    return data;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      const state = loadDemoState();
      const found = state.users.find((u) => u.id === state.currentUserId) || null;
      setUser(found);
      setProfile(found);
      setLoading(false);
      return undefined;
    }

    let isMounted = true;

    async function initAuth() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!isMounted) return;
        const authUser = session?.user ?? null;
        setUser(authUser);
        if (authUser) {
          await loadSupabaseProfile(authUser);
        } else {
          setProfile(null);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const authUser = session?.user ?? null;
      setUser(authUser);
      if (authUser) {
        await loadSupabaseProfile(authUser);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadSupabaseProfile]);

  const signUp = async ({ email, password, fullName }) => {
    if (!isSupabaseConfigured) {
      const state = loadDemoState();
      const cleanEmail = email.trim().toLowerCase();
      if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        throw new Error('An account with this college email already exists.');
      }
      const newUser = {
        id: `demo-user-${Date.now()}`,
        email: cleanEmail,
        full_name: fullName.trim(),
        role: 'student',
      };
      state.users.push(newUser);
      state.currentUserId = newUser.id;
      saveDemoState(state);
      setUser(newUser);
      setProfile(newUser);
      return { user: newUser, needsEmailConfirmation: false };
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
      },
    });

    if (error) throw error;
    return {
      user: data.user,
      needsEmailConfirmation: !data.session,
    };
  };

  const signIn = async ({ email, password }) => {
    if (!isSupabaseConfigured) {
      const state = loadDemoState();
      const cleanEmail = email.trim().toLowerCase();
      const found = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!found) {
        throw new Error('No demo account found for that email. Use Quick Demo Sign-In or Sign Up.');
      }
      state.currentUserId = found.id;
      saveDemoState(state);
      setUser(found);
      setProfile(found);
      return { user: found };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) throw error;
    return data;
  };

  const signInDemoAs = async (roleKey) => {
    const demoProfiles = getDemoProfiles();
    const target = demoProfiles[roleKey];
    if (!target) return;
    const state = loadDemoState();
    state.currentUserId = target.id;
    saveDemoState(state);
    setUser(target);
    setProfile(target);
  };

  const signOut = async () => {
    if (!isSupabaseConfigured) {
      const state = loadDemoState();
      state.currentUserId = null;
      saveDemoState(state);
      setUser(null);
      setProfile(null);
      return;
    }

    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const value = {
    user,
    profile,
    loading,
    isAdmin: profile?.role === 'admin',
    isDemoMode: !isSupabaseConfigured,
    signUp,
    signIn,
    signInDemoAs,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
