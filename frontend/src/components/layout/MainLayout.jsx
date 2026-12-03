import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import AnimatedBackground from '../three/AnimatedBackground';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import AppStateCoordinator from './AppStateCoordinator';

class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred on this view.',
    };
  }

  componentDidUpdate(prevProps) {
    if (prevProps.routeKey !== this.props.routeKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  componentDidCatch(error, info) {
    console.error('RouteErrorBoundary caught view error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-xl mx-auto mt-16 p-8 rounded-2xl glass-panel border border-rose-500/40 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center mx-auto text-rose-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-mono font-bold text-white">View Recovered From Error</h2>
          <p className="text-xs font-mono text-slate-400">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-4 py-2 rounded-xl cyber-button-primary text-xs font-mono inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reload View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const MainLayout = () => {
  const location = useLocation();

  return (
    <div className="relative min-h-screen w-full bg-navy-950 text-slate-100 flex overflow-hidden">
      {/* Unified Persistent State & Realtime Sync (mounted once across all tabs) */}
      <AppStateCoordinator />

      {/* 3D Animated Particle Backdrop */}
      <AnimatedBackground count={36} />

      {/* Clean Grid & Scanline Texture Overlay */}
      <div className="fixed inset-0 pointer-events-none scanline-overlay z-0 opacity-40" />
      <div className="fixed inset-0 pointer-events-none grid-pattern z-0 opacity-20" />

      {/* Persistent Glassmorphism Sidebar */}
      <Sidebar />

      {/* Main App Content Viewport */}
      <div className="relative flex-1 flex flex-col h-screen overflow-hidden z-10">
        <TopBar />

        {/* Dynamic Route Content Area with ErrorBoundary & AnimatePresence */}
        <main className="flex-1 overflow-y-auto px-6 py-6 md:px-8 md:py-8">
          <RouteErrorBoundary routeKey={location.pathname}>
            <AnimatePresence mode="wait">
              <Outlet key={location.pathname} />
            </AnimatePresence>
          </RouteErrorBoundary>
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
