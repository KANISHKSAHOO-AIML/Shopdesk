import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  Mail,
  Phone,
  User,
  Shield,
  ArrowRight,
  RefreshCw,
  ArrowLeft,
  KeyRound,
  CheckCircle2,
  Sparkles,
  ChevronDown
} from 'lucide-react';
import toast from 'react-hot-toast';
import LoginPortal from '../components/three/LoginPortal';
import useAuthStore from '../stores/authStore';

export const LoginPage = () => {
  const navigate = useNavigate();
  const { login, signup, sendOtp, verifyOtp } = useAuthStore();

  // Mode & State
  const [authMode, setAuthMode] = useState('signin'); // 'signin' | 'signup'
  const [identifierType, setIdentifierType] = useState('email'); // 'email' | 'phone'
  const [authStep, setAuthStep] = useState('form'); // 'form' | 'otp'

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('admin'); // 'admin' | 'staff'

  // OTP Fields
  const [otpCode, setOtpCode] = useState(['', '', '', '', '', '']);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);

  // Animation & UI states
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [shake, setShake] = useState(false);

  // Resend Countdown Timer
  useEffect(() => {
    let timer;
    if (authStep === 'otp' && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [authStep, countdown]);

  const currentIdentifier = identifierType === 'email' ? email.trim() : phone.trim();

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };

  // Step 1: Submit Form (Sign In or Sign Up)
  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (!currentIdentifier) {
      toast.error(`Please provide your ${identifierType === 'email' ? 'Email Address' : 'Phone Number'}`);
      triggerShake();
      return;
    }

    if (authMode === 'signup' && !name.trim()) {
      toast.error('Please enter your full name');
      triggerShake();
      return;
    }

    if (!password || password.length < 6) {
      toast.error('Security passphrase must be at least 6 characters');
      triggerShake();
      return;
    }

    setLoading(true);
    try {
      if (authMode === 'signup') {
        const isPhone = identifierType === 'phone';
        const signupRes = await signup({
          name: name.trim(),
          identifier: currentIdentifier,
          password,
          role,
          isPhone,
        });

        if (signupRes?.hasSession) {
          handleAuthSuccess('Account created & verified! Welcome to ShopDesk 3D!');
          return;
        }

        if (!signupRes?.confirmationSent) {
          try {
            await sendOtp({
              identifier: currentIdentifier,
              isPhone,
              isSignUp: true,
              metadata: { full_name: name.trim(), role },
            });
          } catch (otpErr) {
            console.warn('Direct OTP trigger warning:', otpErr.message);
          }
        }

        toast.success(`Verification code dispatched to ${currentIdentifier}`);
        setCountdown(60);
        setCanResend(false);
        setAuthStep('otp');
        setLoading(false);

      } else {
        // Sign-In with password
        const isPhone = identifierType === 'phone';
        await login({
          identifier: currentIdentifier,
          password,
          isPhone,
        });

        handleAuthSuccess('Signed in successfully. Welcome back!');
      }
    } catch (err) {
      toast.error(err.message || 'Authentication failed. Please verify credentials.');
      triggerShake();
      setLoading(false);
    }
  };

  // Switch to OTP verification for Sign-In directly
  const handleRequestLoginOtp = async () => {
    if (!currentIdentifier) {
      toast.error(`Please provide your ${identifierType === 'email' ? 'Email Address' : 'Phone Number'}`);
      triggerShake();
      return;
    }

    setLoading(true);
    try {
      const isPhone = identifierType === 'phone';
      await sendOtp({
        identifier: currentIdentifier,
        isPhone,
        isSignUp: false,
      });
      toast.success(`OTP access code dispatched to ${currentIdentifier}`);
      setCountdown(60);
      setCanResend(false);
      setAuthStep('otp');
    } catch (err) {
      toast.error(err.message || 'Failed to dispatch OTP code.');
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    const token = otpCode.join('').trim();
    if (token.length < 6) {
      toast.error('Please input the complete 6-digit access code');
      triggerShake();
      return;
    }

    setLoading(true);
    try {
      const isPhone = identifierType === 'phone';
      await verifyOtp({
        identifier: currentIdentifier,
        token,
        isPhone,
        metadata: { full_name: name.trim(), role },
      });

      handleAuthSuccess(
        authMode === 'signup'
          ? 'Registration & Clearance Verified! Initializing 3D Command Deck...'
          : 'Security Key Validated. Access Granted!'
      );
    } catch (err) {
      toast.error(err.message || 'Invalid or expired OTP token. Please retry.');
      triggerShake();
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!canResend) return;
    setLoading(true);
    try {
      const isPhone = identifierType === 'phone';
      await sendOtp({
        identifier: currentIdentifier,
        isPhone,
        isSignUp: authMode === 'signup',
        metadata: { full_name: name.trim(), role },
      });
      toast.success('New access code dispatched');
      setCountdown(60);
      setCanResend(false);
    } catch (err) {
      toast.error(err.message || 'Error resending OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleAuthSuccess = (msg) => {
    setIsSuccess(true);
    toast.success(msg);
    setTimeout(() => {
      navigate('/dashboard');
    }, 1400);
  };

  // Handle OTP digit entry
  const handleDigitChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otpCode];
    newOtp[index] = value.slice(-1);
    setOtpCode(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-input-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
  };

  const handleDigitKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpCode[index] && index > 0) {
      const prevInput = document.getElementById(`otp-input-${index - 1}`);
      if (prevInput) prevInput.focus();
    }
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#060919] flex items-center justify-center p-4">
      {/* 3D Portal Canvas */}
      <LoginPortal isSuccess={isSuccess} isOtp={authStep === 'otp'} />

      {/* 3D Perspective Card Flip Container */}
      <div style={{ perspective: 1200 }} className="relative z-20 w-full max-w-md">
        <motion.div
          animate={{
            rotateY: authStep === 'otp' ? 180 : 0,
            x: shake ? [-10, 10, -10, 10, 0] : 0,
          }}
          transition={{
            rotateY: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
            x: { duration: 0.4 },
          }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative w-full"
        >
          {/* =============================================================== */}
          {/* FACE 1: SIGN IN / SIGN UP FORM */}
          {/* =============================================================== */}
          <div
            style={{ backfaceVisibility: 'hidden' }}
            className={`w-full p-6 sm:p-8 rounded-2xl glass-panel border border-cyan-400/30 shadow-2xl backdrop-blur-xl bg-navy-950/85 ${
              authStep === 'otp' ? 'pointer-events-none' : ''
            }`}
          >
            {/* Header / Brand */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-400 to-pink-500 flex items-center justify-center shadow-lg shadow-cyan-500/25">
                  <Shield className="w-5 h-5 text-black" />
                </div>
                <div>
                  <h1 className="text-xl font-bold font-mono tracking-wider text-white">
                    NEXUS<span className="text-cyan-400">.OS</span>
                  </h1>
                  <p className="text-[11px] text-cyan-400/80 font-mono">3D SPATIAL ACCESS GATEWAY</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                SUPABASE AUTH
              </span>
            </div>

            {/* Mode Switcher: Sign In vs Sign Up */}
            <div className="grid grid-cols-2 gap-1 bg-navy-900/90 p-1 rounded-xl border border-white/10 mb-4">
              <button
                type="button"
                onClick={() => setAuthMode('signin')}
                className={`py-2 rounded-lg text-xs font-mono font-semibold transition-all ${
                  authMode === 'signin'
                    ? 'bg-cyan-400 text-black font-bold shadow-md shadow-cyan-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                SIGN IN
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={`py-2 rounded-lg text-xs font-mono font-semibold transition-all ${
                  authMode === 'signup'
                    ? 'bg-cyan-400 text-black font-bold shadow-md shadow-cyan-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                REGISTER ACCOUNT
              </button>
            </div>

            {/* Identifier Switcher: Email vs Phone */}
            <div className="flex items-center justify-between mb-4 px-1">
              <span className="text-xs font-mono text-slate-400">AUTHENTICATE VIA:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIdentifierType('email')}
                  className={`px-3 py-1 rounded-lg text-xs font-mono flex items-center gap-1.5 transition-all ${
                    identifierType === 'email'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" /> Email
                </button>
                <button
                  type="button"
                  onClick={() => setIdentifierType('phone')}
                  className={`px-3 py-1 rounded-lg text-xs font-mono flex items-center gap-1.5 transition-all ${
                    identifierType === 'phone'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" /> Phone
                </button>
              </div>
            </div>

            {/* Form Fields */}
            <form onSubmit={handleFormSubmit} className="space-y-3.5">
              {/* Full Name (Sign Up only) */}
              {authMode === 'signup' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">PERSONNEL FULL NAME *</label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Priya Sharma (Store Owner)"
                      className="w-full bg-navy-900/90 border border-slate-700 focus:border-cyan-400 rounded-lg pl-10 pr-4 py-2 text-xs font-mono text-white focus:outline-none transition-all"
                    />
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  </div>
                </motion.div>
              )}

              {/* Identifier Input (Email or Phone) */}
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">
                  {identifierType === 'email' ? 'EMAIL ADDRESS *' : 'PHONE NUMBER (WITH COUNTRY CODE) *'}
                </label>
                <div className="relative">
                  {identifierType === 'email' ? (
                    <>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="operator@nexus.io"
                        className="w-full bg-navy-900/90 border border-slate-700 focus:border-cyan-400 rounded-lg pl-10 pr-4 py-2 text-xs font-mono text-white focus:outline-none transition-all"
                      />
                      <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    </>
                  ) : (
                    <>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+14155552671"
                        className="w-full bg-navy-900/90 border border-slate-700 focus:border-cyan-400 rounded-lg pl-10 pr-4 py-2 text-xs font-mono text-white focus:outline-none transition-all"
                      />
                      <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    </>
                  )}
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">
                  SECURITY PASSPHRASE * (MIN 6 CHARACTERS)
                </label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-navy-900/90 border border-slate-700 focus:border-cyan-400 rounded-lg pl-10 pr-4 py-2 text-xs font-mono text-white focus:outline-none transition-all"
                  />
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                </div>
              </div>

              {/* Role Dropdown (Sign Up only) */}
              {authMode === 'signup' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                >
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">
                    SYSTEM CLEARANCE ROLE (RBAC) *
                  </label>
                  <div className="relative">
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full bg-navy-900/90 border border-slate-700 focus:border-cyan-400 rounded-lg px-4 py-2 text-xs font-mono text-white focus:outline-none appearance-none cursor-pointer"
                    >
                      <option value="admin">Store Admin — Full Control &amp; Inventory Management</option>
                      <option value="staff">Store Staff — Billing, Catalogue &amp; Stock Operations</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                  </div>
                </motion.div>
              )}

              {/* Submit Button */}
              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg font-mono font-bold text-xs bg-gradient-to-r from-cyan-400 via-indigo-400 to-pink-500 text-black hover:opacity-95 shadow-lg shadow-cyan-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  {loading ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-black" />
                  ) : authMode === 'signup' ? (
                    <>
                      <Sparkles className="w-4 h-4 text-black" />
                      REGISTER & TRANSMIT OTP CODE
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 text-black" />
                      AUTHENTICATE WITH PASSPHRASE
                    </>
                  )}
                </button>

                {/* Passwordless OTP Login Trigger */}
                {authMode === 'signin' && (
                  <button
                    type="button"
                    onClick={handleRequestLoginOtp}
                    disabled={loading}
                    className="w-full py-2 rounded-lg font-mono text-[11px] text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/10 transition-all flex items-center justify-center gap-2"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    SIGN IN VIA ONE-TIME CODE (OTP)
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* =============================================================== */}
          {/* FACE 2: 3D FLIPPED OTP VERIFICATION MODAL */}
          {/* =============================================================== */}
          <div
            style={{
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
            }}
            className={`absolute inset-0 w-full p-6 sm:p-8 rounded-2xl glass-panel-glow border border-pink-500/40 shadow-2xl backdrop-blur-xl bg-navy-950/95 flex flex-col justify-between ${
              authStep !== 'otp' ? 'pointer-events-none' : ''
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <button
                  type="button"
                  onClick={() => setAuthStep('form')}
                  className="text-slate-400 hover:text-cyan-400 flex items-center gap-1.5 text-xs font-mono transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" /> CHANGE {identifierType.toUpperCase()}
                </button>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-pink-500/20 text-pink-400 border border-pink-500/30">
                  SECURITY CHALLENGE
                </span>
              </div>

              <div className="text-center my-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-pink-500 to-indigo-500 mx-auto flex items-center justify-center shadow-lg shadow-pink-500/30 mb-3">
                  <KeyRound className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-bold font-mono text-white">SECURITY ACCESS OTP</h3>
                <p className="text-xs font-mono text-slate-300 mt-1">
                  Transmitted 6-digit access token to:
                </p>
                <div className="inline-block mt-1 px-3 py-1 rounded bg-navy-900 border border-cyan-400/30 text-cyan-300 text-xs font-mono font-bold">
                  {currentIdentifier}
                </div>
              </div>

              {/* 6-Digit OTP Inputs */}
              <form onSubmit={handleOtpSubmit} className="space-y-6">
                <div className="flex items-center justify-center gap-2 sm:gap-2.5">
                  {otpCode.map((digit, idx) => (
                    <input
                      key={idx}
                      id={`otp-input-${idx}`}
                      type="text"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      autoFocus={idx === 0}
                      className="w-10 sm:w-11 h-12 text-center text-lg font-mono font-bold text-white bg-navy-900 border border-slate-700 focus:border-pink-500 rounded-xl focus:outline-none focus:ring-1 focus:ring-pink-500 transition-all shadow-inner"
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={loading || otpCode.join('').length < 6}
                  className="w-full py-2.5 rounded-lg font-mono font-bold text-xs bg-gradient-to-r from-pink-500 to-cyan-400 text-black hover:opacity-95 shadow-lg shadow-pink-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  {loading ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-black" />
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-black" />
                      VERIFY TOKEN & INITIALIZE 3D LINK
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Resend Countdown */}
            <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
              <span>DIDN'T RECEIVE CODE?</span>
              {canResend ? (
                <button
                  type="button"
                  onClick={handleResendOtp}
                  className="text-cyan-400 font-bold hover:underline"
                >
                  TRANSMIT AGAIN
                </button>
              ) : (
                <span className="text-slate-500">RESEND IN {countdown}s</span>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default LoginPage;
