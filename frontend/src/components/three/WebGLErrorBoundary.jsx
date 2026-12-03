import React from 'react';
import { AlertTriangle, RefreshCw, LayoutGrid } from 'lucide-react';

export function checkWebGLSupport() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    return Boolean(gl && typeof gl.getParameter === 'function');
  } catch {
    return false;
  }
}

export class WebGLErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || '3D WebGL context encountered a rendering error.',
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('3D Canvas ErrorBoundary caught error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    const { hasError, errorMessage } = this.state;
    const { children, onFallback2D, heightClass = 'h-[540px]' } = this.props;

    if (hasError) {
      return (
        <div className={`w-full ${heightClass} rounded-2xl glass-panel border border-amber-500/40 flex flex-col items-center justify-center p-8 text-center space-y-4`}>
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-400">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-md">
            <h3 className="text-base font-mono font-bold text-white uppercase">
              3D Spatial Viewport Fallback
            </h3>
            <p className="text-xs font-mono text-slate-400">
              {errorMessage}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-mono text-white flex items-center gap-1.5 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry 3D Render</span>
            </button>
            {onFallback2D && (
              <button
                type="button"
                onClick={onFallback2D}
                className="px-4 py-2 rounded-xl cyber-button-primary text-xs font-mono flex items-center gap-1.5"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Switch to 2D Grid View</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return children;
  }
}

export default WebGLErrorBoundary;
