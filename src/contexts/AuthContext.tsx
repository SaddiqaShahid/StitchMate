import { createContext, useContext, ReactNode, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { authAPI, getAccessToken, clearTokens, setTokens } from '@/lib/api';
import { resolvePrimaryRole } from '@/lib/authRoles';

type AuthContextType = {
  isAuthenticated: boolean;
  user: any | null;
  role: string | null;
  userProfile: { fullName?: string; username?: string; phone?: string; avatar_url?: string } | null;
  profile: { full_name?: string; username?: string; phone?: string; avatar_url?: string; email?: string } | null; // For backward compatibility
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ error?: string; data?: any }>;
  signup: (name: string, email: string, password: string, username?: string) => Promise<{ error?: string }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
  /** Re-fetch role + profile from Supabase (e.g. after tailor OTP assigns role). */
  refreshUserFromSupabase: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Reject if the promise does not settle in time so auth check can fall through to Supabase. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('auth_request_timeout')), ms);
    promise
      .then((v) => {
        clearTimeout(t);
        resolve(v);
      })
      .catch((e) => {
        clearTimeout(t);
        reject(e);
      });
  });
}

const BACKEND_AUTH_TIMEOUT_MS = 8000;
const SUPABASE_PROFILE_TIMEOUT_MS = 12000;

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<any | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<{ fullName?: string; username?: string; phone?: string; avatar_url?: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check for existing session on mount
  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    setIsLoading(true);

    try {
      const token = getAccessToken();

      if (token) {
        try {
          const userData = await withTimeout(authAPI.getMe(), BACKEND_AUTH_TIMEOUT_MS);
          setUser({ id: userData.id, email: userData.email });
          setRole(userData.role);
          setUserProfile({
            fullName: userData.fullName,
            username: userData.username,
            phone: userData.phone,
            avatar_url: userData.avatar_url,
          });
          return;
        } catch (error: unknown) {
          console.warn(
            'Backend /api auth unavailable or token invalid; will try Supabase session.',
            error
          );

          const refreshToken = localStorage.getItem('stitchmate_refresh_token');
          if (refreshToken) {
            try {
              const response = await withTimeout(
                fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}/api/auth/refresh`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ refresh_token: refreshToken }),
                }),
                BACKEND_AUTH_TIMEOUT_MS
              );

              if (response.ok) {
                const data = await response.json();
                setTokens(data.access_token, data.refresh_token);
                const userData = await withTimeout(authAPI.getMe(), BACKEND_AUTH_TIMEOUT_MS);
                setUser({ id: userData.id, email: userData.email });
                setRole(userData.role);
                setUserProfile({
                  fullName: userData.fullName,
                  username: userData.username,
                  phone: userData.phone,
                  avatar_url: userData.avatar_url,
                });
                return;
              }
              throw new Error('Token refresh failed');
            } catch {
              clearTokens();
              setUser(null);
              setRole(null);
              setUserProfile(null);
            }
          } else {
            clearTokens();
            setUser(null);
            setRole(null);
            setUserProfile(null);
          }
        }
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
        if (session.access_token) {
          setTokens(session.access_token, session.refresh_token || '');
        }
        // Await role resolution so layouts don't treat role=null as "customer" and redirect tailors to /dashboard.
        try {
          await Promise.race([
            fetchUserDataFromSupabase(session.user.id),
            new Promise<void>((resolve) => setTimeout(resolve, SUPABASE_PROFILE_TIMEOUT_MS)),
          ]);
        } catch (e) {
          console.warn('Supabase profile/role fetch:', e);
        }
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchUserDataFromSupabase = async (userId: string) => {
    try {
      // Multiple rows per user are valid (e.g. user + tailor). Never use .single() here.
      const { data: roleRows, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);

      if (!roleError && roleRows && roleRows.length > 0) {
        const roles = roleRows.map((r) => r.role as string);
        setRole(resolvePrimaryRole(roles));
      } else {
        setRole('user');
      }

      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('full_name, username, phone, avatar_url')
        .eq('user_id', userId)
        .maybeSingle();

      if (!profileError && profileData) {
        setUserProfile({
          fullName: profileData.full_name,
          username: profileData.username,
          phone: profileData.phone,
          avatar_url: profileData.avatar_url,
        });
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
      setRole('user');
    }
  };

  const refreshUserFromSupabase = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return;
    setUser(session.user);
    if (session.access_token) {
      setTokens(session.access_token, session.refresh_token || '');
    }
    await Promise.race([
      fetchUserDataFromSupabase(session.user.id),
      new Promise<void>((resolve) => setTimeout(resolve, SUPABASE_PROFILE_TIMEOUT_MS)),
    ]);
  };

  const login = async (email: string, password: string) => {
    try {
      const response = await authAPI.login({ email, password });
      
      setUser({ id: response.user.id, email: response.user.email });
      setRole(response.user.role);
      setUserProfile({
        fullName: response.user.fullName,
        username: response.user.username
      });
      
      return { error: null, data: response };
    } catch (error: any) {
      return { error: error.message || 'Login failed' };
    }
  };

  const signup = async (name: string, email: string, password: string, username?: string) => {
    try {
      const response = await authAPI.signup({
        fullName: name,
        username,
        email,
        password
      });
      
      setUser({ id: response.user.id, email: response.user.email });
      setRole(response.user.role);
      setUserProfile({
        fullName: response.user.fullName,
        username: response.user.username
      });
      
      return { error: null };
    } catch (error: any) {
      return { error: error.message || 'Signup failed' };
    }
  };

  const signInWithGoogle = async () => {
    try {
      // Use Supabase JS SDK directly — most reliable approach
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        return { error: error.message || 'Google sign-in failed. Ensure Google OAuth is enabled in Supabase Dashboard.' };
      }

      // signInWithOAuth triggers a browser redirect automatically — nothing more needed
      return { error: null };
    } catch (error: any) {
      console.error('Google sign-in exception:', error);
      return { error: error?.message || 'Google sign-in failed. Please try again.' };
    }
  };

  const logout = async () => {
    // Clear state and tokens first so UI updates immediately
    setUser(null);
    setRole(null);
    setUserProfile(null);
    authAPI.logout();

    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Supabase signOut error:', error);
      // State and tokens already cleared — user is logged out
    }
  };

  const resetPassword = async (email: string) => {
    try {
      // Use Supabase for password reset
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth?mode=reset`,
      });
      return { error: error?.message || null };
    } catch (error: any) {
      return { error: error.message || 'Failed to send reset email' };
    }
  };

  // Listen for Supabase auth changes (for OAuth flows)
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        setUser(session.user);
        if (!getAccessToken() && session.access_token) {
          setTokens(session.access_token, session.refresh_token || '');
        }
        try {
          await Promise.race([
            fetchUserDataFromSupabase(session.user.id),
            new Promise<void>((resolve) => setTimeout(resolve, SUPABASE_PROFILE_TIMEOUT_MS)),
          ]);
        } catch (e) {
          console.warn('onAuthStateChange profile/role:', e);
        }
      } else {
        // Only clear if we're actually logging out
        if (event === 'SIGNED_OUT') {
          setUser(null);
          setRole(null);
          setUserProfile(null);
          clearTokens();
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Create profile object for backward compatibility
  const profile = userProfile ? {
    full_name: userProfile.fullName,
    username: userProfile.username,
    phone: userProfile.phone,
    avatar_url: userProfile.avatar_url,
    email: user?.email
  } : null;

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: !!user,
        user,
        role,
        userProfile,
        profile, // For backward compatibility with existing components
        isLoading,
        login,
        signup,
        signInWithGoogle,
        logout,
        resetPassword,
        refreshUserFromSupabase,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
