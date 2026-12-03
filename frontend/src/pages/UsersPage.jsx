import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Shield,
  Mail,
  ShieldCheck,
  Key,
  Inbox,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../stores/authStore';
import { supabase, isConfigured as isSupabaseConfigured } from '../lib/supabase';
import api from '../lib/api';
import PageTransition from '../components/ui/PageTransition';
import GlassCard from '../components/ui/GlassCard';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export const UsersPage = () => {
  const { profile } = useAuthStore();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadUsers = async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && data) {
          setUsers(data);
          setLoading(false);
          return;
        }
      }

      const res = await api.getUsers();
      setUsers(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      console.warn('Could not load users list:', err.message);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleRoleChange = async (userId, newRole) => {
    if (userId === profile?.id && users.filter((u) => u.role === 'admin').length <= 1 && newRole !== 'admin') {
      toast.error('Cannot demote the sole remaining Admin account.');
      return;
    }

    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('profiles')
          .update({ role: newRole })
          .eq('id', userId);
        if (error) throw error;
      } else {
        await api.updateUserRole(userId, newRole);
      }
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
      toast.success(`Role updated to ${newRole.toUpperCase()}.`);
    } catch (err) {
      toast.error(err.message || 'Failed to update user role.');
    }
  };

  const roleConfigs = {
    admin: {
      label: 'Admin (Store Owner)',
      color: 'border-cyan-400 text-cyan-300 bg-cyan-950/60 shadow-glow-cyan',
      icon: ShieldCheck,
    },
    staff: {
      label: 'Staff (Cashier / Operator)',
      color: 'border-purple-400 text-purple-300 bg-purple-950/60',
      icon: Shield,
    },
  };

  return (
    <PageTransition>
      <div className="space-y-6 max-w-7xl mx-auto pb-16">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl glass-panel">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-purple-400 uppercase tracking-widest">
              <Key className="w-3.5 h-3.5 text-purple-400" />
              Access Security & Command Credentials
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight mt-0.5">
              Authorized Personnel & Roles
            </h1>
          </div>

          <button
            type="button"
            onClick={loadUsers}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono text-cyan-300 flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Directory
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <GlassCard gradient="cyan" hoverEffect={false}>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-400/30 text-cyan-accent">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Admin Privileges</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Full clearance: Catalogue CRUD, Purchase Orders, POS Billing, Reports, User Role delegation.
                </p>
              </div>
            </div>
          </GlassCard>

          <GlassCard gradient="purple" hoverEffect={false}>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-400/30 text-purple-400">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Staff Privileges</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  POS Checkout billing, customer registration, stock intake & real-time inventory tracking.
                </p>
              </div>
            </div>
          </GlassCard>
        </div>

        {loading ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner text="Synchronizing authenticated profiles..." />
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 rounded-3xl glass-panel border border-cyan-500/20 text-center">
            <Inbox className="w-10 h-10 text-cyan-400 mx-auto mb-3 animate-pulse" />
            <h3 className="text-lg font-bold font-mono text-white">No Registered Profiles Yet</h3>
            <p className="text-xs font-mono text-slate-400 mt-1 max-w-md mx-auto">
              Accounts created through the Sign-Up & OTP portal appear here automatically via Supabase Auth triggers.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <AnimatePresence>
              {users.map((u) => {
                const roleConfig = roleConfigs[u.role] || roleConfigs.staff;
                const RoleIcon = roleConfig.icon;
                const displayName = u.full_name || u.email || u.phone || 'Operator';

                return (
                  <motion.div
                    key={u.id}
                    layout
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="p-5 rounded-2xl glass-card border flex flex-col justify-between"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-pink-500/20 border border-cyan-400/40 flex items-center justify-center font-mono font-bold text-cyan-300">
                          {displayName.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="text-base font-bold text-white tracking-wide">{displayName}</h4>
                          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono mt-0.5">
                            <Mail className="w-3.5 h-3.5 text-cyan-400/70" />
                            <span>{u.email || u.phone || 'Verified Session'}</span>
                          </div>
                        </div>
                      </div>

                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase border flex items-center gap-1 ${roleConfig.color}`}>
                        <RoleIcon className="w-3 h-3" />
                        <span>{u.role}</span>
                      </span>
                    </div>

                    <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="text-[11px] font-mono text-slate-400">
                        Joined: {u.created_at ? new Date(u.created_at).toLocaleDateString() : 'Active'}
                      </span>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-slate-400 uppercase">ROLE:</span>
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="px-2.5 py-1 rounded-lg bg-navy-950 border border-white/10 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-400"
                        >
                          <option value="admin">Admin</option>
                          <option value="staff">Staff</option>
                        </select>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </PageTransition>
  );
};

export default UsersPage;
