import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Phone,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { isEmbeddedIframe, isInAppBrowser } from '../firebase';
import {
  COUNTRY_CODES,
  DEMO_EMAIL_MAGIC_CODE,
  DEMO_EMAIL_USER,
  formatPhoneIdentifier,
  generateDemoOtp,
  getAuthMethodLabel,
  sanitizePhoneDigits,
  validateEmailAddress,
  validateEmailPassword,
  validateOtpCode,
  validatePhoneNumber,
} from '../utils/authValidation';

type LoginTab = 'google' | 'email' | 'phone';
type EmailMode = 'password' | 'magic';

export const LoginPage: React.FC = () => {
  const {
    authSession,
    isAuthenticated,
    authReady,
    authLoading,
    authError,
    authErrorCode,
    signInWithGoogle,
    signInWithGoogleRedirect,
    continueWithDemoAccount,
    signInWithEmail,
    signInWithPhone,
    clearAuthError,
    signOutUser,
    navigate,
    pushToast,
  } = useInventory();

  const [activeTab, setActiveTab] = useState<LoginTab>('google');
  const inAppBrowser = isInAppBrowser();
  const embeddedIframe = isEmbeddedIframe();

  // Email state
  const [emailMode, setEmailMode] = useState<EmailMode>('password');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [magicCodeSent, setMagicCodeSent] = useState(false);
  const [magicCodeInput, setMagicCodeInput] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSubmitting, setEmailSubmitting] = useState(false);

  // Phone OTP state
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState<string>('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resendSecondsLeft, setResendSecondsLeft] = useState<number>(0);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneSubmitting, setPhoneSubmitting] = useState(false);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!otpSent || resendSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setResendSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpSent, resendSecondsLeft]);

  const fillOtpDigits = (code: string) => {
    const clean = code.replace(/\D/g, '').slice(0, 6);
    const next = Array.from({ length: 6 }, (_, i) => clean[i] ?? '');
    setOtpDigits(next);
    setPhoneError(null);
    const focusIdx = Math.min(5, Math.max(0, clean.length - 1));
    window.setTimeout(() => {
      otpInputRefs.current[focusIdx]?.focus();
    }, 10);
  };

  const issueDemoOtp = (toastVerb: 'sent' | 're-sent') => {
    const code = generateDemoOtp();
    setGeneratedOtp(code);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpSent(true);
    setResendSecondsLeft(30);
    setPhoneError(null);
    pushToast('info', `Demo OTP ${toastVerb}: ${code} — click to auto-fill`, {
      durationMs: 7000,
      action: {
        label: 'Auto-fill',
        onAction: () => fillOtpDigits(code),
      },
    });
    window.setTimeout(() => {
      otpInputRefs.current[0]?.focus();
    }, 30);
  };

  const handleTabSwitch = (tab: LoginTab) => {
    setActiveTab(tab);
    clearAuthError();
    setEmailError(null);
    setPhoneError(null);
  };

  const handleDemoEmailQuickFill = () => {
    setEmailInput(DEMO_EMAIL_USER.email);
    setPasswordInput(DEMO_EMAIL_USER.password);
    setMagicCodeInput(DEMO_EMAIL_MAGIC_CODE);
    setEmailError(null);
    pushToast('info', 'Demo email credentials filled. Click Sign In to continue.');
  };

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);

    const emailErr = validateEmailAddress(emailInput);
    if (emailErr) {
      setEmailError(emailErr);
      return;
    }

    if (emailMode === 'password') {
      const passErr = validateEmailPassword(passwordInput);
      if (passErr) {
        setEmailError(passErr);
        return;
      }
      setEmailSubmitting(true);
      window.setTimeout(() => {
        setEmailSubmitting(false);
        const nameHint =
          emailInput.trim().toLowerCase() === DEMO_EMAIL_USER.email
            ? DEMO_EMAIL_USER.name
            : undefined;
        signInWithEmail(emailInput, nameHint);
      }, 220);
      return;
    }

    // Magic Code mode
    if (!magicCodeSent) {
      setMagicCodeSent(true);
      pushToast('info', `Demo magic code ${DEMO_EMAIL_MAGIC_CODE} generated for ${emailInput.trim()}.`);
      return;
    }

    const codeErr = validateOtpCode(magicCodeInput, DEMO_EMAIL_MAGIC_CODE);
    if (codeErr) {
      setEmailError(codeErr);
      return;
    }

    setEmailSubmitting(true);
    window.setTimeout(() => {
      setEmailSubmitting(false);
      const nameHint =
        emailInput.trim().toLowerCase() === DEMO_EMAIL_USER.email
          ? DEMO_EMAIL_USER.name
          : undefined;
      signInWithEmail(emailInput, nameHint);
    }, 220);
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(null);

    const err = validatePhoneNumber(countryCode, phoneInput);
    if (err) {
      setPhoneError(err);
      return;
    }

    setPhoneSubmitting(true);
    window.setTimeout(() => {
      setPhoneSubmitting(false);
      issueDemoOtp('sent');
    }, 350);
  };

  const handleOtpDigitChange = (index: number, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, '');
    if (phoneError) setPhoneError(null);

    if (digitsOnly.length > 1) {
      const next = [...otpDigits];
      for (let offset = 0; offset < digitsOnly.length && index + offset < 6; offset += 1) {
        next[index + offset] = digitsOnly[offset];
      }
      setOtpDigits(next);
      const nextFocus = Math.min(5, index + digitsOnly.length);
      otpInputRefs.current[nextFocus]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = digitsOnly;
    setOtpDigits(next);
    if (digitsOnly && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (otpDigits[index]) {
        const next = [...otpDigits];
        next[index] = '';
        setOtpDigits(next);
      } else if (index > 0) {
        const next = [...otpDigits];
        next[index - 1] = '';
        setOtpDigits(next);
        otpInputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    fillOtpDigits(pasted);
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(null);

    const joined = otpDigits.join('');
    const err = validateOtpCode(joined, generatedOtp);
    if (err) {
      setPhoneError(err);
      return;
    }

    setPhoneSubmitting(true);
    window.setTimeout(() => {
      setPhoneSubmitting(false);
      signInWithPhone(formatPhoneIdentifier(countryCode, phoneInput));
    }, 220);
  };

  return (
    <div className="min-h-screen bg-[#F6F8F6] text-[#18221D] flex flex-col">
      {/* Compact Header */}
      <header className="bg-white/95 backdrop-blur-md border-b border-[#E2E8E3]">
        <div className="max-w-6xl mx-auto px-3 sm:px-8 h-16 flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="saas-btn flex items-center gap-1.5 sm:gap-2 font-display text-base sm:text-lg font-bold tracking-tight text-[#14452F] rounded-lg px-1.5 py-1.5 shrink-0 whitespace-nowrap touch-manipulation cursor-pointer"
          >
            <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>EXPIRY TRACKER</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="saas-btn min-h-[40px] text-xs sm:text-sm font-semibold text-[#14452F] hover:bg-[#EEF3EF] px-2.5 sm:px-3 py-1.5 rounded-lg whitespace-nowrap touch-manipulation cursor-pointer"
            >
              <span className="sm:hidden">Demo</span>
              <span className="hidden sm:inline">Open Demo Workspace</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="saas-btn min-h-[40px] text-xs sm:text-sm font-medium text-[#47564D] hover:text-[#14452F] inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg whitespace-nowrap touch-manipulation cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Home</span>
              <span className="hidden sm:inline">Back to Home</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Auth Container */}
      <main className="flex-1 flex items-center justify-center px-3.5 sm:px-4 py-6 sm:py-14">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Brand Context Panel (below sign-in card on mobile) */}
          <section className="order-2 lg:order-1 lg:col-span-5 bg-[#14452F] text-white rounded-2xl p-7 sm:p-9 flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-200">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>EXPIRY TRACKER Account</span>
              </div>
              <h1 className="mt-3 font-display text-3xl font-bold leading-tight">
                Track shelf life across your kitchen &amp; pantry.
              </h1>
              <p className="mt-3 text-sm text-emerald-100/90 leading-relaxed">
                Sign in with Google for cloud sync across devices, or switch to Email or Phone OTP for fast household access. Your local demo inventory stays preserved when switching accounts.
              </p>
            </div>

            <ul className="mt-8 space-y-3.5 text-sm text-emerald-50">
              <li className="flex items-start gap-2.5">
                <ScanLine className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Mobile camera &amp; OCR expiry date capture with manual verification</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Dual colour-coding for product category/storage and expiry urgency</span>
              </li>
              <li className="flex items-start gap-2.5">
                <BellRing className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Smart 7, 3, 1, and 0-day reminders with instant Yes, Used It tracking</span>
              </li>
            </ul>
          </section>

          {/* Right Multi-Method Authentication Card (first above fold on mobile) */}
          <section className="order-1 lg:order-2 lg:col-span-7 min-w-0 bg-white border border-[#E2E8E3] rounded-2xl p-5 sm:p-8 flex flex-col justify-center saas-panel-enter">
            {!authReady ? (
              <div className="py-12 text-center space-y-3">
                <Loader2 className="w-6 h-6 animate-spin text-[#14452F] mx-auto" aria-hidden="true" />
                <p className="text-sm text-[#5C6B62]">Checking authentication status...</p>
              </div>
            ) : isAuthenticated ? (
              <div className="space-y-6 saas-panel-enter">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#228B5D]">
                      Active Session · {getAuthMethodLabel(authSession.method)}
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-bold text-[#13221B]">
                      Signed in to EXPIRY TRACKER
                    </h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold">
                    {getAuthMethodLabel(authSession.method)}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-[#F6F8F6] border border-[#DCE4DE] flex items-center gap-3.5">
                  {authSession.photoURL ? (
                    <img
                      src={authSession.photoURL}
                      alt={authSession.displayName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-[#DCE4DE]"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-[#14452F] text-white font-display font-bold flex items-center justify-center">
                      {authSession.displayName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#18221D] truncate">
                      {authSession.displayName}
                    </div>
                    <div className="text-xs text-[#5C6B62] truncate">{authSession.identifier}</div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => navigate('dashboard')}
                    className="saas-btn w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#14452F] text-white text-sm font-semibold hover:bg-[#0F3524] inline-flex items-center justify-center gap-2"
                  >
                    <span>Continue to Dashboard</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={signOutUser}
                    disabled={authLoading}
                    className="saas-btn w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#D4DDD6] bg-white text-[#47564D] text-sm font-medium hover:bg-[#F3F6F4] hover:text-[#18221D] inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Sign Out / Switch Account</span>
                  </button>
                </div>

                <p className="text-xs text-[#5C6B62]">
                  Signing out keeps your local demo inventory intact unless you explicitly click Reset Demo Data.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#13221B]">
                    Sign in to EXPIRY TRACKER
                  </h2>
                  <p className="mt-1 text-sm text-[#47564D]">
                    Choose Google, Email &amp; Password / Magic Code, or Phone Number OTP to continue.
                  </p>
                </div>

                {/* Method Switcher */}
                <div
                  role="tablist"
                  aria-label="Sign-in methods"
                  className="grid grid-cols-3 gap-1.5 bg-[#EEF3EF] p-1 rounded-xl"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'google'}
                    onClick={() => handleTabSwitch('google')}
                    className={`saas-btn min-h-[44px] px-2 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap touch-manipulation cursor-pointer ${
                      activeTab === 'google'
                        ? 'bg-white text-[#14452F] shadow-xs'
                        : 'text-[#47564D] hover:text-[#18221D]'
                    }`}
                  >
                    <GoogleLogo className="w-4 h-4 shrink-0" />
                    <span>Google</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'email'}
                    onClick={() => handleTabSwitch('email')}
                    className={`saas-btn min-h-[44px] px-2 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap touch-manipulation cursor-pointer ${
                      activeTab === 'email'
                        ? 'bg-white text-[#14452F] shadow-xs'
                        : 'text-[#47564D] hover:text-[#18221D]'
                    }`}
                  >
                    <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Email</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'phone'}
                    onClick={() => handleTabSwitch('phone')}
                    className={`saas-btn min-h-[44px] px-2 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap touch-manipulation cursor-pointer ${
                      activeTab === 'phone'
                        ? 'bg-white text-[#14452F] shadow-xs'
                        : 'text-[#47564D] hover:text-[#18221D]'
                    }`}
                  >
                    <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Phone</span>
                  </button>
                </div>

                {/* GOOGLE SIGN-IN PANEL */}
                {activeTab === 'google' && (
                  <div role="tabpanel" className="space-y-4 saas-panel-enter">
                    {inAppBrowser && !authError && (
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed break-words">
                        You appear to be using an in-app browser. If Google blocks sign-in, open this page in Safari or Chrome, or use Email, Phone OTP, or the Demo Workspace below.
                      </div>
                    )}

                    {authError && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 leading-relaxed space-y-3 break-words"
                      >
                        <p>{authError}</p>
                        <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                          {!embeddedIframe && !inAppBrowser && authErrorCode !== 'auth/unconfigured' && (
                            <button
                              type="button"
                              onClick={() => void signInWithGoogleRedirect()}
                              disabled={authLoading}
                              className="saas-btn min-h-[42px] px-3.5 py-2 rounded-lg bg-white border border-red-300 text-red-900 font-semibold text-xs hover:bg-red-100/50 touch-manipulation cursor-pointer disabled:opacity-60"
                            >
                              Try Redirect Sign-In
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={continueWithDemoAccount}
                            className="saas-btn min-h-[42px] px-3.5 py-2 rounded-lg bg-[#14452F] text-white font-semibold text-xs hover:bg-[#0F3524] touch-manipulation cursor-pointer"
                          >
                            Continue with Demo Account
                          </button>
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      disabled={authLoading}
                      className="saas-btn relative z-10 w-full min-h-[52px] px-4 sm:px-5 py-3 rounded-xl border border-[#C8D4CB] bg-white hover:bg-[#F9FBF9] active:bg-[#EEF3EF] text-[#18221D] font-semibold text-sm sm:text-base shadow-xs inline-flex items-center justify-center gap-3 disabled:opacity-60 touch-manipulation cursor-pointer select-none"
                    >
                      {authLoading ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin text-[#14452F] shrink-0" aria-hidden="true" />
                          <span>Signing in with Google...</span>
                        </>
                      ) : (
                        <>
                          <GoogleLogo className="w-5 h-5 shrink-0" />
                          <span>Continue with Google</span>
                        </>
                      )}
                    </button>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#5C6B62] leading-relaxed">
                      <p>
                        Syncs your product batches, reminders, and analytics across devices via Firestore.
                      </p>
                      <button
                        type="button"
                        onClick={continueWithDemoAccount}
                        className="saas-btn shrink-0 self-start sm:self-auto font-semibold text-[#14452F] hover:underline py-1 touch-manipulation cursor-pointer whitespace-nowrap"
                      >
                        Use Demo Account
                      </button>
                    </div>
                  </div>
                )}

                {/* EMAIL SIGN-IN PANEL */}
                {activeTab === 'email' && (
                  <form
                    role="tabpanel"
                    onSubmit={handleEmailSubmit}
                    noValidate
                    className="space-y-4 saas-panel-enter"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1 bg-[#F3F6F4] p-1 rounded-lg">
                        <button
                          type="button"
                          onClick={() => {
                            setEmailMode('password');
                            setEmailError(null);
                          }}
                          className={`saas-btn px-2.5 py-1 rounded-md text-xs font-semibold ${
                            emailMode === 'password'
                              ? 'bg-white text-[#14452F] shadow-xs'
                              : 'text-[#5C6B62] hover:text-[#18221D]'
                          }`}
                        >
                          Password
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEmailMode('magic');
                            setEmailError(null);
                          }}
                          className={`saas-btn px-2.5 py-1 rounded-md text-xs font-semibold ${
                            emailMode === 'magic'
                              ? 'bg-white text-[#14452F] shadow-xs'
                              : 'text-[#5C6B62] hover:text-[#18221D]'
                          }`}
                        >
                          Magic Code
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleDemoEmailQuickFill}
                        className="saas-btn px-3 py-1.5 rounded-lg border border-[#D4DDD6] bg-[#F6F8F6] text-[#14452F] text-xs font-semibold hover:bg-[#EEF3EF] inline-flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Demo User Quick Fill</span>
                      </button>
                    </div>

                    {emailError && (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 leading-relaxed"
                      >
                        {emailError}
                      </div>
                    )}

                    <div>
                      <label htmlFor="login-email" className="block text-xs font-semibold text-[#18221D] mb-1">
                        Email Address *
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        value={emailInput}
                        onChange={(e) => {
                          setEmailInput(e.target.value);
                          if (emailError) setEmailError(null);
                        }}
                        placeholder="ananya.sharma@expirytracker.app"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DDD6] text-sm focus:outline-none focus:border-[#14452F]"
                      />
                    </div>

                    {emailMode === 'password' ? (
                      <div>
                        <label htmlFor="login-password" className="block text-xs font-semibold text-[#18221D] mb-1">
                          Password *
                        </label>
                        <div className="relative">
                          <input
                            id="login-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={passwordInput}
                            onChange={(e) => {
                              setPasswordInput(e.target.value);
                              if (emailError) setEmailError(null);
                            }}
                            placeholder="Minimum 6 characters"
                            className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#D4DDD6] text-sm focus:outline-none focus:border-[#14452F]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="saas-btn absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#5C6B62] hover:text-[#18221D] hover:bg-[#F3F6F4]"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <Eye className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {magicCodeSent && (
                          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                            <span>
                              Demo Magic Code:{' '}
                              <strong className="font-mono">{DEMO_EMAIL_MAGIC_CODE}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setMagicCodeInput(DEMO_EMAIL_MAGIC_CODE);
                                setEmailError(null);
                              }}
                              className="font-semibold text-[#14452F] underline"
                            >
                              Fill Code
                            </button>
                          </div>
                        )}
                        {magicCodeSent && (
                          <div>
                            <label htmlFor="login-magic-code" className="block text-xs font-semibold text-[#18221D] mb-1">
                              6-Digit Magic Code *
                            </label>
                            <input
                              id="login-magic-code"
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={magicCodeInput}
                              onChange={(e) => {
                                setMagicCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                                if (emailError) setEmailError(null);
                              }}
                              placeholder="Enter 6-digit code"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-mono tracking-widest focus:outline-none focus:border-[#14452F]"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={emailSubmitting}
                      className="saas-btn w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#14452F] text-white text-sm font-semibold hover:bg-[#0F3524] inline-flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {emailSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Signing in...</span>
                        </>
                      ) : emailMode === 'magic' && !magicCodeSent ? (
                        <>
                          <KeyRound className="w-4 h-4" aria-hidden="true" />
                          <span>Send Magic Code</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In with Email</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </>
                      )}
                    </button>

                    <p className="text-xs text-[#5C6B62]">
                      Email &amp; Magic Code sign-in runs an instant local demo account session and keeps your existing inventory intact.
                    </p>
                  </form>
                )}

                {/* PHONE OTP SIGN-IN PANEL */}
                {activeTab === 'phone' && (
                  <div role="tabpanel" className="space-y-4 saas-panel-enter">
                    {phoneError && (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 leading-relaxed"
                      >
                        {phoneError}
                      </div>
                    )}

                    {!otpSent ? (
                      <form onSubmit={handleSendOtp} noValidate className="space-y-4">
                        <div>
                          <label htmlFor="login-phone-number" className="block text-xs font-semibold text-[#18221D] mb-1">
                            Mobile Phone Number *
                          </label>
                          <div className="flex gap-2">
                            <label htmlFor="login-country-code" className="sr-only">
                              Country code
                            </label>
                            <select
                              id="login-country-code"
                              value={countryCode}
                              onChange={(e) => {
                                setCountryCode(e.target.value);
                                if (phoneError) setPhoneError(null);
                              }}
                              className="px-3 py-2.5 rounded-xl border border-[#D4DDD6] bg-white text-sm font-mono focus:outline-none focus:border-[#14452F]"
                            >
                              {COUNTRY_CODES.map((c) => (
                                <option key={c.code} value={c.code}>
                                  {c.code} ({c.country})
                                </option>
                              ))}
                            </select>

                            <input
                              id="login-phone-number"
                              type="tel"
                              inputMode="numeric"
                              value={phoneInput}
                              onChange={(e) => {
                                setPhoneInput(sanitizePhoneDigits(e.target.value).slice(0, 15));
                                if (phoneError) setPhoneError(null);
                              }}
                              placeholder="9876543210"
                              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-mono focus:outline-none focus:border-[#14452F]"
                            />
                          </div>
                          <p className="mt-1 text-[11px] text-[#5C6B62]">
                            Enter a 10-digit mobile number (defaults to +91).
                          </p>
                        </div>

                        <button
                          type="submit"
                          disabled={phoneSubmitting}
                          className="saas-btn w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#14452F] text-white text-sm font-semibold hover:bg-[#0F3524] inline-flex items-center justify-center gap-2 disabled:opacity-60"
                        >
                          {phoneSubmitting ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                              <span>Sending OTP...</span>
                            </>
                          ) : (
                            <>
                              <span>Send OTP Code</span>
                              <ArrowRight className="w-4 h-4" aria-hidden="true" />
                            </>
                          )}
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleVerifyOtp} noValidate className="space-y-4 saas-panel-enter">
                        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-[#14452F] text-white text-[10px] font-bold uppercase tracking-wider">
                                Prototype Verification Flow
                              </span>
                              <span>
                                Sent to{' '}
                                <strong className="font-mono">
                                  {formatPhoneIdentifier(countryCode, phoneInput)}
                                </strong>
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setOtpSent(false);
                                setOtpDigits(['', '', '', '', '', '']);
                                setGeneratedOtp('');
                                setResendSecondsLeft(0);
                                setPhoneError(null);
                              }}
                              className="font-semibold text-[#14452F] underline cursor-pointer"
                            >
                              Change Number
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => fillOtpDigits(generatedOtp)}
                            className="saas-btn w-full text-left px-3 py-2 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100/60 flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span>
                              Demo OTP sent:{' '}
                              <strong className="font-mono text-sm text-[#14452F] tracking-wider">
                                {generatedOtp}
                              </strong>{' '}
                              — click to auto-fill
                            </span>
                            <span className="font-semibold text-[#14452F] underline shrink-0">
                              Auto-fill
                            </span>
                          </button>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span id="otp-boxes-label" className="text-xs font-semibold text-[#18221D]">
                              Enter 6-Digit Verification Code *
                            </span>
                            <span className="text-[11px] font-mono text-[#5C6B62] tabular-nums">
                              {otpDigits.join('').length}/6 digits
                            </span>
                          </div>
                          <div
                            role="group"
                            aria-labelledby="otp-boxes-label"
                            className="grid grid-cols-6 gap-2 sm:gap-2.5"
                          >
                            {otpDigits.map((digit, idx) => (
                              <input
                                key={idx}
                                ref={(el) => {
                                  otpInputRefs.current[idx] = el;
                                }}
                                id={idx === 0 ? 'login-phone-otp-0' : `login-phone-otp-${idx}`}
                                type="text"
                                inputMode="numeric"
                                autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                                maxLength={1}
                                aria-label={`OTP digit ${idx + 1}`}
                                value={digit}
                                onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                                onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                                onPaste={handleOtpPaste}
                                className="h-12 w-full text-center rounded-xl border border-[#D4DDD6] bg-white text-lg font-mono font-bold text-[#18221D] focus:outline-none focus:border-[#14452F] focus:ring-2 focus:ring-[#14452F]/20 transition-all"
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            disabled={resendSecondsLeft > 0}
                            onClick={() => issueDemoOtp('re-sent')}
                            className="saas-btn px-4 min-h-[44px] rounded-xl border border-[#D4DDD6] bg-white text-xs font-semibold text-[#47564D] hover:bg-[#F3F6F4] inline-flex items-center gap-1.5 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="tabular-nums">
                              {resendSecondsLeft > 0
                                ? `Resend OTP in ${resendSecondsLeft}s`
                                : 'Resend OTP'}
                            </span>
                          </button>
                          <button
                            type="submit"
                            disabled={phoneSubmitting}
                            className="saas-btn flex-1 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#14452F] text-white text-sm font-semibold hover:bg-[#0F3524] inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                          >
                            {phoneSubmitting ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                <span>Verifying...</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                <span>Verify &amp; Sign In</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    )}

                    <p className="text-xs text-[#5C6B62]">
                      Built-in Prototype Verification Flow validates a dynamically generated 6-digit OTP immediately without waiting on external SMS providers.
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

const GoogleLogo: React.FC<{ className?: string }> = ({ className = 'w-5 h-5 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.46c-.29 1.52-1.14 2.81-2.42 3.68v3.05h3.92c2.29-2.11 3.53-5.22 3.53-8.97z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.92-3.05c-1.08.72-2.45 1.16-4.01 1.16-3.09 0-5.71-2.09-6.64-4.9H1.32v3.14C3.31 21.39 7.36 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.36 14.3c-.24-.72-.38-1.49-.38-2.3s.14-1.58.38-2.3V6.56H1.32A11.98 11.98 0 0 0 0 12c0 1.93.46 3.75 1.32 5.44l4.04-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.36 0 3.31 2.61 1.32 6.56l4.04 3.14c.93-2.81 3.55-4.93 6.64-4.93z"
    />
  </svg>
);
