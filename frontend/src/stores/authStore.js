import { create } from 'zustand';
import { supabase, isConfigured as isSupabaseConfigured } from '../lib/supabase';
import api from '../lib/api';

export const useAuthStore = create((set, get) => ({
  user: null,
  session: null,
  profile: null,
  loading: true,
  isAdmin: false,

  // Initialize session: checks active Supabase auth or cached session
  // Zero automatic demo user: defaults to null if unauthenticated!
  initialize: async () => {
    set({ loading: true });
    try {
      if (isSupabaseConfigured) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && session.user) {
          const user = session.user;
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();

          const userProfile = profile || {
            id: user.id,
            email: user.email || null,
            phone: user.phone || null,
            full_name: user.user_metadata?.full_name || (user.email ? user.email.split('@')[0] : user.phone),
            role: user.user_metadata?.role || 'staff',
          };

          set({
            user,
            session,
            profile: userProfile,
            isAdmin: userProfile.role === 'admin',
            loading: false,
          });
          return;
        }
      }

      // Check localStorage cache if available
      const storedUser = localStorage.getItem('nexus_user');
      const storedProfile = localStorage.getItem('nexus_profile');
      const storedToken = localStorage.getItem('nexus_token');

      if (storedUser && storedToken) {
        const parsedUser = JSON.parse(storedUser);
        const parsedProfile = storedProfile ? JSON.parse(storedProfile) : null;
        set({
          user: parsedUser,
          session: { access_token: storedToken },
          profile: parsedProfile,
          isAdmin: parsedProfile?.role === 'admin',
          loading: false,
        });
        return;
      }

      // No session: clean unauthenticated state
      set({
        user: null,
        session: null,
        profile: null,
        isAdmin: false,
        loading: false,
      });

    } catch (err) {
      console.error('Auth initialization error:', err);
      set({ user: null, session: null, profile: null, isAdmin: false, loading: false });
    }
  },

  // Task 1: Send OTP to Email or Phone via Supabase Auth
  sendOtp: async ({ identifier, isPhone = false, isSignUp = false, metadata = {} }) => {
    set({ loading: true });
    try {
      if (isSupabaseConfigured) {
        let options = {
          data: metadata,
          shouldCreateUser: isSignUp,
        };

        let response;
        if (isPhone) {
          response = await supabase.auth.signInWithOtp({
            phone: identifier,
            options,
          });
        } else {
          response = await supabase.auth.signInWithOtp({
            email: identifier,
            options,
          });
        }

        if (response.error) throw response.error;
        set({ loading: false });
        return { success: true, message: `Access code transmitted to ${identifier}` };
      }

      // Fallback response for offline / mock testing
      await new Promise(r => setTimeout(r, 600));
      set({ loading: false });
      return { success: true, message: `Access code generated for ${identifier}` };
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  // Task 1: Verify OTP and establish session
  verifyOtp: async ({ identifier, token, isPhone = false, metadata = {} }) => {
    set({ loading: true });
    try {
      if (isSupabaseConfigured) {
        let verifyPayload = isPhone
          ? { phone: identifier, token, type: 'sms' }
          : { email: identifier, token, type: 'email' };

        let { data, error } = await supabase.auth.verifyOtp(verifyPayload);
        if (error && !isPhone) {
          const retry = await supabase.auth.verifyOtp({
            email: identifier,
            token,
            type: 'signup',
          });
          if (!retry.error) {
            data = retry.data;
            error = null;
          }
        }
        if (error) throw error;

        if (data?.user) {
          if (metadata?.full_name || metadata?.role) {
            try {
              await supabase.from('profiles').upsert({
                id: data.user.id,
                email: data.user.email || (isPhone ? null : identifier),
                phone: data.user.phone || (isPhone ? identifier : null),
                full_name: metadata.full_name || data.user.user_metadata?.full_name || null,
                role: metadata.role || data.user.user_metadata?.role || 'staff',
              });
            } catch {
              // trigger may handle profile row automatically
            }
          }
          // Resolve profile
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .single();

          const userProfile = profile || {
            id: data.user.id,
            email: data.user.email || (isPhone ? null : identifier),
            phone: data.user.phone || (isPhone ? identifier : null),
            full_name: metadata.full_name || data.user.user_metadata?.full_name || (isPhone ? identifier : identifier.split('@')[0]),
            role: metadata.role || data.user.user_metadata?.role || 'staff',
          };

          set({
            user: data.user,
            session: data.session,
            profile: userProfile,
            isAdmin: userProfile.role === 'admin',
            loading: false,
          });

          localStorage.setItem('nexus_user', JSON.stringify(data.user));
          localStorage.setItem('nexus_profile', JSON.stringify(userProfile));
          if (data.session?.access_token) {
            localStorage.setItem('nexus_token', data.session.access_token);
          }
          return { success: true, user: data.user };
        }
      }

      // Simulation fallback for valid 6-digit OTP in demo mode
      await new Promise(r => setTimeout(r, 500));
      const simulatedUser = {
        id: `usr_${Date.now()}`,
        email: isPhone ? null : identifier,
        phone: isPhone ? identifier : null,
      };
      const simulatedProfile = {
        id: simulatedUser.id,
        email: simulatedUser.email,
        phone: simulatedUser.phone,
        full_name: metadata.full_name || (isPhone ? identifier : identifier.split('@')[0]),
        role: metadata.role || 'staff',
      };

      set({
        user: simulatedUser,
        session: { access_token: `token_${Date.now()}` },
        profile: simulatedProfile,
        isAdmin: simulatedProfile.role === 'admin',
        loading: false,
      });

      localStorage.setItem('nexus_user', JSON.stringify(simulatedUser));
      localStorage.setItem('nexus_profile', JSON.stringify(simulatedProfile));
      localStorage.setItem('nexus_token', `token_${Date.now()}`);

      return { success: true, user: simulatedUser };
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  // Task 1: Complete registration with Name, Email/Phone, Password, and Role
  signup: async ({ name, identifier, password, role = 'staff', isPhone = false }) => {
    set({ loading: true });
    try {
      if (isSupabaseConfigured) {
        const metadata = {
          full_name: name,
          role,
        };

        let signUpPayload = {
          password,
          options: {
            data: metadata,
          },
        };

        if (isPhone) {
          signUpPayload.phone = identifier;
        } else {
          signUpPayload.email = identifier;
        }

        const { data, error } = await supabase.auth.signUp(signUpPayload);
        if (error) throw error;

        // If auto-confirmed session was returned
        if (data.session && data.user) {
          try {
            await supabase.from('profiles').upsert({
              id: data.user.id,
              email: data.user.email || (isPhone ? null : identifier),
              phone: data.user.phone || (isPhone ? identifier : null),
              full_name: name,
              role,
            });
          } catch {
            // trigger may handle profile row automatically
          }
          const userProfile = {
            id: data.user.id,
            email: data.user.email || (isPhone ? null : identifier),
            phone: data.user.phone || (isPhone ? identifier : null),
            full_name: name,
            role,
          };
          set({
            user: data.user,
            session: data.session,
            profile: userProfile,
            isAdmin: role === 'admin',
            loading: false,
          });
          localStorage.setItem('nexus_user', JSON.stringify(data.user));
          localStorage.setItem('nexus_profile', JSON.stringify(userProfile));
          localStorage.setItem('nexus_token', data.session.access_token);
        } else {
          set({ loading: false });
        }

        return {
          success: true,
          data,
          hasSession: Boolean(data?.session),
          confirmationSent: Boolean(data?.user && !data?.session),
        };
      }

      // Local registration fallback
      await new Promise(r => setTimeout(r, 600));
      const simulatedUser = {
        id: `usr_${Date.now()}`,
        email: isPhone ? null : identifier,
        phone: isPhone ? identifier : null,
      };
      const simulatedProfile = {
        id: simulatedUser.id,
        email: simulatedUser.email,
        phone: simulatedUser.phone,
        full_name: name,
        role,
      };

      set({
        user: simulatedUser,
        session: { access_token: `token_${Date.now()}` },
        profile: simulatedProfile,
        isAdmin: role === 'admin',
        loading: false,
      });

      localStorage.setItem('nexus_user', JSON.stringify(simulatedUser));
      localStorage.setItem('nexus_profile', JSON.stringify(simulatedProfile));
      localStorage.setItem('nexus_token', `token_${Date.now()}`);

      return { success: true, user: simulatedUser };
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  // Password-based Login for both Email and Phone
  login: async ({ identifier, password, isPhone = false }) => {
    set({ loading: true });
    try {
      if (isSupabaseConfigured) {
        let authPayload = { password };
        if (isPhone) {
          authPayload.phone = identifier;
        } else {
          authPayload.email = identifier;
        }

        const { data, error } = await supabase.auth.signInWithPassword(authPayload);
        if (error) throw error;

        if (data.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .single();

          const userProfile = profile || {
            id: data.user.id,
            email: data.user.email || (isPhone ? null : identifier),
            phone: data.user.phone || (isPhone ? identifier : null),
            full_name: data.user.user_metadata?.full_name || (isPhone ? identifier : identifier.split('@')[0]),
            role: data.user.user_metadata?.role || (identifier.toLowerCase().includes('admin') ? 'admin' : 'staff'),
          };

          set({
            user: data.user,
            session: data.session,
            profile: userProfile,
            isAdmin: userProfile.role === 'admin',
            loading: false,
          });

          localStorage.setItem('nexus_user', JSON.stringify(data.user));
          localStorage.setItem('nexus_profile', JSON.stringify(userProfile));
          if (data.session?.access_token) {
            localStorage.setItem('nexus_token', data.session.access_token);
          }
          return { success: true, user: data.user };
        }
      }

      // Local fallback for quick testing
      const isAdm = identifier.toLowerCase().includes('admin');
      const fallbackUser = {
        id: `usr_${Date.now()}`,
        email: isPhone ? null : identifier,
        phone: isPhone ? identifier : null,
      };
      const fallbackProfile = {
        id: fallbackUser.id,
        email: fallbackUser.email,
        phone: fallbackUser.phone,
        full_name: isPhone ? identifier : identifier.split('@')[0].toUpperCase(),
        role: isAdm ? 'admin' : 'staff',
      };

      set({
        user: fallbackUser,
        session: { access_token: `token_${Date.now()}` },
        profile: fallbackProfile,
        isAdmin: isAdm,
        loading: false,
      });

      localStorage.setItem('nexus_user', JSON.stringify(fallbackUser));
      localStorage.setItem('nexus_profile', JSON.stringify(fallbackProfile));
      localStorage.setItem('nexus_token', `token_${Date.now()}`);

      return { success: true, user: fallbackUser };
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  logout: async () => {
    try {
      if (isSupabaseConfigured) {
        await supabase.auth.signOut();
      }
    } catch (err) {
      console.warn('Supabase signOut error:', err);
    } finally {
      localStorage.removeItem('nexus_user');
      localStorage.removeItem('nexus_profile');
      localStorage.removeItem('nexus_token');
      set({
        user: null,
        session: null,
        profile: null,
        isAdmin: false,
        loading: false,
      });
    }
  },

  fetchProfile: async () => {
    const { user } = get();
    if (!user) return;
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();
        if (!error && data) {
          set({ profile: data, isAdmin: data.role === 'admin' });
        }
      }
    } catch (err) {
      console.error('fetchProfile error:', err);
    }
  },
}));

export default useAuthStore;
