import { useState, type FormEvent } from 'react';
import { X, Mail, KeyRound, Sparkles, Users, MessageCircle, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface LoginPageProps {
  onSignedIn: () => void;
}

function normalizePhoneInput(raw: string): string {
  const cleaned = raw.trim().replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

export function LoginPage({ onSignedIn }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginMessage, setLoginMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [showSignUp, setShowSignUp] = useState(false);
  const [fullName, setFullName] = useState('');
  const [signupPhoneOrEmail, setSignupPhoneOrEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupLocation, setSignupLocation] = useState('');
  const [signupError, setSignupError] = useState('');
  const [signupMessage, setSignupMessage] = useState('');
  const [signingUp, setSigningUp] = useState(false);

  const handleSendCode = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginMessage('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setLoginError('Enter your Gmail address.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: { shouldCreateUser: false },
      });
      if (error) {
        setLoginError(error.message);
        return;
      }
      setCodeSent(true);
      setLoginMessage(`Code sent to ${cleanEmail}. Check your Gmail inbox.`);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to send code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();
    if (!cleanOtp) {
      setLoginError('Enter the code from your Gmail.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanOtp,
        type: 'email',
      });
      if (error) {
        setLoginError(error.message);
        return;
      }
      onSignedIn();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to log in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoginError('');
    setGoogleLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) {
        setLoginError(error.message);
        setGoogleLoading(false);
      }
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Google sign-in failed.');
      setGoogleLoading(false);
    }
  };

  const handleSignUp = async (e: FormEvent) => {
    e.preventDefault();
    setSignupError('');
    setSignupMessage('');
    const name = fullName.trim();
    const rawId = signupPhoneOrEmail.trim();
    if (!name || !rawId || signupPassword.length < 6) {
      setSignupError('Enter your name, email or phone number, and a password (6+ characters).');
      return;
    }
    setSigningUp(true);
    try {
      const isEmail = rawId.includes('@');
      const metadata = {
        full_name: name,
        location: signupLocation.trim(),
        phone: isEmail ? '' : normalizePhoneInput(rawId),
      };
      const { data, error } = isEmail
        ? await supabase.auth.signUp({ email: rawId, password: signupPassword, options: { data: metadata } })
        : await supabase.auth.signUp({ phone: normalizePhoneInput(rawId), password: signupPassword, options: { data: metadata } });
      if (error) {
        setSignupError(error.message);
        return;
      }
      if (data.user && data.session) {
        await supabase.from('chat_users').upsert({
          id: data.user.id,
          name,
          email: data.user.email || (isEmail ? rawId : null),
          phone: data.user.phone || (!isEmail ? normalizePhoneInput(rawId) : null),
          location: signupLocation.trim(),
          avatar_color: '#7c3aed',
          last_seen_at: new Date().toISOString(),
        });
        setShowSignUp(false);
        onSignedIn();
        return;
      }
      setSignupMessage(isEmail
        ? 'Account created! Please check your email inbox to confirm your address, then log in.'
        : 'Account created! Please verify your phone number with the code sent to you, then log in.');
    } catch (err) {
      setSignupError(err instanceof Error ? err.message : 'Could not create account.');
    } finally {
      setSigningUp(false);
    }
  };

  const inputClass =
    'w-full rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3.5 pl-11 text-[16px] text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/15';

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#070b1a] px-4 py-10 text-white sm:py-16">
      {/* Background glow */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-violet-600/40 blur-[110px]" />
      <div className="pointer-events-none absolute -right-32 top-1/3 h-96 w-96 rounded-full bg-sky-500/35 blur-[110px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-fuchsia-500/25 blur-[100px]" />

      <div className="relative mx-auto grid w-full max-w-[1080px] grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
        {/* Left side */}
        <div className="text-center lg:col-span-7 lg:text-left">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[13px] font-medium text-violet-100 backdrop-blur">
            <Sparkles className="h-4 w-4 text-amber-300" />
            Your people. Your vibe. Your chat.
          </div>

          <div className="flex items-center justify-center gap-3.5 lg:justify-start">
            <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-violet-500 via-fuchsia-500 to-sky-500 text-[32px] font-black shadow-lg shadow-violet-600/40">
              Y
            </span>
            <h1 className="bg-gradient-to-r from-white via-violet-200 to-sky-300 bg-clip-text text-[46px] font-black leading-none tracking-tight text-transparent sm:text-[64px]">
              Youth Chat
            </h1>
          </div>

          <p className="mx-auto mt-5 max-w-[520px] text-[21px] leading-[1.4] text-slate-300 lg:mx-0 sm:text-[25px]">
            Connect with friends and the world around you, faster and more beautifully than ever.
          </p>

          <div className="mt-8 hidden flex-wrap gap-3 lg:flex">
            {[
              { icon: MessageCircle, text: 'Fast messaging' },
              { icon: Users, text: 'Friends & groups' },
              { icon: ShieldCheck, text: 'Safe Gmail login' },
            ].map(({ icon: Icon, text }) => (
              <span key={text} className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-2.5 text-[14px] font-medium text-slate-200 backdrop-blur">
                <Icon className="h-4 w-4 text-sky-300" />
                {text}
              </span>
            ))}
          </div>
        </div>

        {/* Login card */}
        <div className="flex flex-col items-center lg:col-span-5">
          <div className="w-full max-w-[410px] rounded-[28px] border border-white/50 bg-white/95 p-6 text-slate-900 shadow-[0_25px_70px_rgba(0,0,0,0.45)] backdrop-blur sm:p-7">
            <h2 className="text-[26px] font-extrabold tracking-tight">
              {codeSent ? 'Check your Gmail' : 'Welcome back'}
            </h2>
            <p className="mb-6 mt-1 text-[14px] leading-relaxed text-slate-500">
              {codeSent
                ? 'We sent a login code to your Gmail. Enter it below.'
                : 'No password needed. We will send a login code to your Gmail.'}
            </p>

            {!codeSent ? (
              <form onSubmit={handleSendCode} className="space-y-3.5">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (loginError) setLoginError(''); }}
                    placeholder="Gmail address"
                    className={inputClass}
                  />
                </div>
                {loginError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-600">{loginError}</p>}
                {loginMessage && <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-700">{loginMessage}</p>}
                <button type="submit" disabled={submitting} className="w-full cursor-pointer rounded-2xl bg-gradient-to-r from-violet-600 to-sky-500 py-3.5 text-[17px] font-bold text-white shadow-lg shadow-violet-600/30 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-70">
                  {submitting ? 'Sending code...' : 'Send code to Gmail'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyCode} className="space-y-3.5">
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    value={otp}
                    onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '')); if (loginError) setLoginError(''); }}
                    placeholder="Enter code"
                    className={`${inputClass} text-center text-[24px] font-bold tracking-[0.35em] placeholder:text-[16px] placeholder:font-normal placeholder:tracking-normal`}
                  />
                </div>
                {loginError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-600">{loginError}</p>}
                {loginMessage && <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-700">{loginMessage}</p>}
                <button type="submit" disabled={submitting} className="w-full cursor-pointer rounded-2xl bg-gradient-to-r from-violet-600 to-sky-500 py-3.5 text-[17px] font-bold text-white shadow-lg shadow-violet-600/30 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-70">
                  {submitting ? 'Checking...' : 'Log in'}
                </button>
                <button type="button" onClick={() => { setCodeSent(false); setOtp(''); setLoginError(''); setLoginMessage(''); }} className="w-full cursor-pointer text-[14px] font-semibold text-violet-600 hover:underline">
                  Use a different Gmail / Send again
                </button>
              </form>
            )}

            <div className="my-5 flex items-center gap-3 text-[12px] font-medium uppercase tracking-wider text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              or
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <button type="button" onClick={handleGoogleLogin} disabled={googleLoading} className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white py-3 text-[15px] font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-70">
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>{googleLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
            </button>

            <button type="button" onClick={() => { setSignupError(''); setSignupMessage(''); setShowSignUp(true); }} className="mt-3.5 w-full cursor-pointer rounded-2xl bg-emerald-500 py-3 text-[16px] font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-600 active:scale-[0.99]">
              Create new account
            </button>
          </div>

          <p className="mt-6 text-center text-[13px] text-slate-400">
            <span className="font-bold text-slate-200">Youth Chat</span> for friends, groups, and everyday updates.
          </p>
        </div>
      </div>

      {/* Sign Up Modal */}
      {showSignUp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm" onClick={() => setShowSignUp(false)}>
          <div role="dialog" aria-modal="true" className="w-full max-w-[432px] overflow-hidden rounded-[26px] bg-white text-slate-900 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="text-[28px] font-extrabold leading-tight tracking-tight">Sign Up</h2>
                <p className="text-[15px] text-slate-500">It&apos;s quick and easy.</p>
              </div>
              <button type="button" onClick={() => setShowSignUp(false)} className="cursor-pointer rounded-full bg-slate-100 p-1.5 text-slate-500 transition hover:bg-slate-200" aria-label="Close sign up">
                <X className="h-6 w-6" />
              </button>
            </div>
            <form onSubmit={handleSignUp} className="space-y-3 p-6">
              <input type="text" autoFocus maxLength={60} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name" className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-[15px] outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/15" />
              <input type="text" maxLength={120} value={signupPhoneOrEmail} onChange={(e) => setSignupPhoneOrEmail(e.target.value)} placeholder="Mobile number (e.g. +94771234567) or email" className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-[15px] outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/15" />
              <input type="password" value={signupPassword} onChange={(e) => setSignupPassword(e.target.value)} placeholder="New password (min 6 characters)" className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-[15px] outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/15" />
              <input type="text" maxLength={80} value={signupLocation} onChange={(e) => setSignupLocation(e.target.value)} placeholder="City (optional)" className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-[15px] outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/15" />
              {signupError && <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-600">{signupError}</p>}
              {signupMessage && <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-700">{signupMessage}</p>}
              <button type="submit" disabled={signingUp} className="w-full cursor-pointer rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3.5 text-[17px] font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:brightness-110 disabled:opacity-70">
                {signingUp ? 'Creating...' : 'Sign Up'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
