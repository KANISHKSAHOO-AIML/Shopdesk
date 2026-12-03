import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Layers,
  Boxes,
  Receipt,
  Briefcase,
  BrainCircuit,
  Users,
  ChevronLeft,
  ChevronRight,
  Shield,
  Terminal,
} from 'lucide-react';
import useAuthStore from '../../stores/authStore';

export const Sidebar = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { profile, isAdmin } = useAuthStore();
  const location = useLocation();

  const navigationItems = [
    {
      name: 'Dashboard',
      path: '/dashboard',
      icon: LayoutDashboard,
      color: '#00d4ff',
      badge: null,
    },
    {
      name: 'Catalogue',
      path: '/catalogue',
      icon: Layers,
      color: '#ff006e',
      badge: '3D',
    },
    {
      name: 'Inventory',
      path: '/inventory',
      icon: Boxes,
      color: '#00ff88',
      badge: null,
    },
    {
      name: 'POS & Orders',
      path: '/transactions',
      icon: Receipt,
      color: '#ffaa00',
      badge: 'POS',
    },
    {
      name: 'CRM & Reports',
      path: '/relationships',
      icon: Briefcase,
      color: '#ff006e',
      badge: 'CSV/PDF',
    },
    {
      name: 'ML Insights',
      path: '/insights',
      icon: BrainCircuit,
      color: '#b537f2',
      badge: '3D ML',
    },
    ...(isAdmin
      ? [
          {
            name: 'Users & Roles',
            path: '/users',
            icon: Users,
            color: '#b537f2',
            badge: 'Admin',
          },
        ]
      : []),
  ];

  return (
    <motion.aside
      animate={{ width: isCollapsed ? 80 : 260 }}
      transition={{ duration: 0.3, ease: [0.2, 0.9, 0.3, 1] }}
      className={`
        relative z-30 h-screen flex flex-col justify-between
        glass-panel border-r border-cyan-500/20 backdrop-blur-2xl
        transition-colors duration-300
      `}
    >
      {/* Top Header / Brand Logo */}
      <div>
        <div className="h-20 flex items-center px-4 border-b border-white/10 relative">
          <NavLink to="/dashboard" className="flex items-center gap-3 overflow-hidden">
            {/* 3D Hexagon Core Icon */}
            <motion.div
              whileHover={{ rotate: 180, scale: 1.1 }}
              transition={{ duration: 0.6, ease: 'easeInOut' }}
              className="relative w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-neon-magenta p-[1.5px] shrink-0 shadow-glow-cyan"
            >
              <div className="w-full h-full bg-navy-950 rounded-xl flex items-center justify-center">
                <Terminal className="w-5 h-5 text-cyan-accent" />
              </div>
            </motion.div>

            <AnimatePresence>
              {!isCollapsed && (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col whitespace-nowrap"
                >
                  <span className="font-extrabold text-base tracking-wider text-white flex items-center gap-1.5">
                    SHOPDESK <span className="text-cyan-accent font-mono text-xs px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40">3D</span>
                  </span>
                  <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase">
                    Retail Inventory
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </NavLink>

          {/* Collapse Toggle Button */}
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="absolute -right-3 top-7 w-6 h-6 rounded-full bg-navy-900 border border-cyan-400 text-cyan-400 hover:text-white hover:bg-cyan-500 flex items-center justify-center transition-all shadow-md z-40"
          >
            {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="p-3 space-y-2 mt-4">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.path);

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className="block relative focus:outline-none"
              >
                <motion.div
                  whileHover={{
                    scale: 1.03,
                    rotateY: 6,
                    x: 4,
                  }}
                  transition={{ duration: 0.2 }}
                  className={`
                    relative flex items-center gap-3.5 px-3.5 py-3 rounded-xl
                    transition-all duration-200 group overflow-hidden
                    ${isActive
                      ? 'text-white font-semibold shadow-glow-cyan'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'}
                  `}
                >
                  {/* Active Animated Gradient Pill */}
                  {isActive && (
                    <motion.div
                      layoutId="activeNavIndicator"
                      className="absolute inset-0 bg-gradient-to-r from-cyan-500/25 via-indigo-600/30 to-purple-600/20 border-l-4 border-cyan-accent"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}

                  <Icon
                    className={`w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? 'text-cyan-accent' : 'text-slate-400 group-hover:text-cyan-300'
                    }`}
                  />

                  <AnimatePresence>
                    {!isCollapsed && (
                      <motion.div
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: 'auto' }}
                        exit={{ opacity: 0, width: 0 }}
                        transition={{ duration: 0.2 }}
                        className="flex items-center justify-between flex-1 overflow-hidden whitespace-nowrap"
                      >
                        <span className="text-sm tracking-wide">{item.name}</span>
                        {item.badge && (
                          <span
                            className="text-[9px] font-mono px-1.5 py-0.5 rounded-full border"
                            style={{
                              borderColor: `${item.color}55`,
                              color: item.color,
                              backgroundColor: `${item.color}15`,
                            }}
                          >
                            {item.badge}
                          </span>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile / Status HUD */}
      <div className="p-3 border-t border-white/10">
        <div
          className={`
            p-2.5 rounded-xl bg-navy-950/70 border border-white/5 flex items-center gap-3
            ${isCollapsed ? 'justify-center' : ''}
          `}
        >
          <div className="relative shrink-0">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile?.full_name || 'User'}
                className="w-8 h-8 rounded-lg object-cover border border-cyan-400/40"
              />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-500/30 to-pink-500/30 border border-cyan-400/40 flex items-center justify-center font-mono text-xs font-bold text-cyan-200">
                {(profile?.full_name || profile?.email || 'OP').slice(0, 2).toUpperCase()}
              </div>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-navy-950" />
          </div>

          <AnimatePresence>
            {!isCollapsed && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.2 }}
                className="flex-1 min-w-0"
              >
                <p className="text-xs font-bold text-white truncate">
                  {profile?.full_name || 'Store Manager'}
                </p>
                <div className="flex items-center gap-1 text-[10px] text-cyan-400 font-mono">
                  <Shield className="w-2.5 h-2.5" />
                  <span className="uppercase">{profile?.role || 'Staff'}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.aside>
  );
};

export default Sidebar;
