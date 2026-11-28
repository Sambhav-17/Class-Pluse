import React, { useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { ArrowRight, Eye, EyeOff, GraduationCap, LoaderCircle, Presentation, Shield, Users } from 'lucide-react';
import { useClassPulse } from '../../context/ClassPulseContext';
import type { UserAccount, UserRole } from '../../types';

export type AuthMode = 'signin' | 'signup';

interface Values {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  agreed: boolean;
  remember: boolean;
}

type Errors = Partial<Record<keyof Values, string>>;

const DEMO_PASSWORD = 'demo1234';

const DEMO_ACCOUNTS: Array<{ label: string; email: string; role: UserRole; Icon: typeof GraduationCap }> = [
  { label: 'Student', email: 'aarav@classpulse.dev', role: 'student', Icon: GraduationCap },
  { label: 'Teacher', email: 'teacher@classpulse.dev', role: 'teacher', Icon: Presentation },
  { label: 'Parent', email: 'parent@classpulse.dev', role: 'parent', Icon: Users },
  { label: 'Admin', email: 'admin@classpulse.dev', role: 'admin', Icon: Shield },
];

function validate(values: Values, mode: AuthMode): Errors {
  const errors: Errors = {};
  const email = values.email.trim();
  if (!email) errors.email = 'Enter your email address.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!values.password) errors.password = 'Enter your password.';
  else if (values.password.length < 8) {
    errors.password = 'Use at least 8 characters.';
  }

  if (mode === 'signup') {
    if (!values.name.trim()) errors.name = 'Enter your name.';
    if (values.confirmPassword !== values.password) {
      errors.confirmPassword = 'Your passwords don’t match.';
    }
    if (!values.agreed) errors.agreed = 'Please accept the terms to continue.';
  }

  return errors;
}

function Field({
  id,
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  autoComplete,
  rightElement,
  inputMode,
}: {
  id: string;
  label: string;
  name: keyof Values;
  type?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?: string;
  autoComplete?: string;
  rightElement?: React.ReactNode;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
}) {
  const hasValue = Boolean(value);

  return (
    <div className={`field${error ? ' field--error' : ''}${hasValue ? ' field--filled' : ''}`}>
      <div className="input-wrap">
        <input
          id={id}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          inputMode={inputMode}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder=" "
          required
        />
        <label htmlFor={id}>{label}</label>
        {rightElement}
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            className="field-error"
            id={`${id}-error`}
            role="alert"
            initial={{ opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -4 }}
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AuthForm({
  mode,
  setMode,
  onSuccess,
  notice,
  setNotice,
}: {
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
  onSuccess: (user: UserAccount, mode: AuthMode) => void;
  notice: string;
  setNotice: (notice: string) => void;
}) {
  const { loginWithCredentials, registerAccount, currentUser } = useClassPulse();
  const id = useId();
  const cardRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isSignUp = mode === 'signup';
  const reduceMotion = useReducedMotion();
  const tiltX = useSpring(useMotionValue(0), { stiffness: 120, damping: 20 });
  const tiltY = useSpring(useMotionValue(0), { stiffness: 120, damping: 20 });
  const buttonX = useSpring(useMotionValue(0), { stiffness: 180, damping: 14 });
  const buttonY = useSpring(useMotionValue(0), { stiffness: 180, damping: 14 });
  const [ripple, setRipple] = useState<{ key: number; x: number; y: number } | null>(null);
  const [values, setValues] = useState<Values>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    agreed: false,
    remember: true,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [shake, setShake] = useState(false);

  const shakeCard = () => {
    setShake(true);
    window.setTimeout(() => setShake(false), 500);
  };

  const update = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, checked, type } = event.target;
    setValues((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    if (notice) setNotice('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    const nextErrors = validate(values, mode);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      shakeCard();
      return;
    }
    setLoading('form');
    setNotice('');
    try {
      const user = isSignUp
        ? await registerAccount(values.name.trim(), values.email.trim(), values.password, values.remember)
        : await loginWithCredentials(values.email.trim(), values.password, values.remember);
      onSuccess(user, mode);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
      shakeCard();
    } finally {
      setLoading(null);
    }
  };

  const handleDemo = async (email: string) => {
    if (loading) return;
    setValues((current) => ({ ...current, email, password: DEMO_PASSWORD }));
    setErrors({});
    setNotice('');
    setLoading(email);
    try {
      const user = await loginWithCredentials(email, DEMO_PASSWORD, values.remember);
      onSuccess(user, 'signin');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Demo sign-in failed.');
    } finally {
      setLoading(null);
    }
  };

  const handleForgot = (event: React.MouseEvent) => {
    event.preventDefault();
    setNotice(
      values.email.trim()
        ? 'Ask your class teacher or admissions@bosscoderschool.com to reset your password. Demo accounts use demo1234.'
        : 'Enter your email above first, then we’ll tell you how to reset it.'
    );
  };

  const handleCardPointerMove = (event: React.PointerEvent) => {
    if (reduceMotion || !cardRef.current || event.pointerType !== 'mouse') return;
    const bounds = cardRef.current.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    tiltX.set(-y * 3.2);
    tiltY.set(x * 3.2);
  };

  const resetCardTilt = () => {
    tiltX.set(0);
    tiltY.set(0);
  };

  const handleButtonPointerMove = (event: React.PointerEvent) => {
    if (reduceMotion || !buttonRef.current || event.pointerType !== 'mouse') return;
    const bounds = buttonRef.current.getBoundingClientRect();
    buttonX.set((event.clientX - bounds.left - bounds.width / 2) * 0.075);
    buttonY.set((event.clientY - bounds.top - bounds.height / 2) * 0.11);
  };

  const handleButtonPointerLeave = () => {
    buttonX.set(0);
    buttonY.set(0);
  };

  const handleButtonClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    setRipple({
      key: Date.now(),
      x: event.clientX ? event.clientX - bounds.left : bounds.width / 2,
      y: event.clientY ? event.clientY - bounds.top : bounds.height / 2,
    });
  };

  const switchMode = () => {
    setNotice('');
    setMode(isSignUp ? 'signin' : 'signup');
  };

  const passwordToggle = (
    <button
      className="password-toggle"
      type="button"
      onClick={() => setShowPassword((shown) => !shown)}
      aria-label={showPassword ? 'Hide password' : 'Show password'}
      aria-pressed={showPassword}
    >
      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );

  return (
    <motion.section
      className={`auth-card${shake ? ' auth-card--shake' : ''}`}
      ref={cardRef}
      onPointerMove={handleCardPointerMove}
      onPointerLeave={resetCardTilt}
      style={{ rotateX: tiltX, rotateY: tiltY }}
      initial={{ opacity: 0, y: reduceMotion ? 0 : 12, rotateY: reduceMotion ? 0 : -5 }}
      animate={{ opacity: 1, y: 0, rotateY: 0 }}
      exit={{ opacity: 0, y: reduceMotion ? 0 : -10, rotateY: reduceMotion ? 0 : 5 }}
      transition={{ duration: reduceMotion ? 0 : 0.32, ease: 'easeOut' }}
      aria-labelledby={`${id}-title`}
    >
      <div className="card-topline">
        <p className="card-kicker">{isSignUp ? 'START SOMETHING GOOD' : 'WELCOME BACK'}</p>
        <span className="card-index">
          {isSignUp ? '02' : '01'} <span>/</span> 02
        </span>
      </div>
      <h2 id={`${id}-title`}>{isSignUp ? 'Create your student account' : 'Sign in to ClassPulse'}</h2>
      <p className="card-subtitle">
        {isSignUp ? 'Join Class 10A and start learning in minutes.' : 'Pick up right where your class left off.'}
      </p>

      {!isSignUp && (
        <>
          <div className="social-row social-row--demo" role="group" aria-label="Sign in with a demo account">
            {DEMO_ACCOUNTS.map(({ label, email, Icon }) => {
              const current = currentUser.email === email;
              return (
                <button
                  key={email}
                  type="button"
                  className="social-button"
                  onClick={() => handleDemo(email)}
                  disabled={Boolean(loading)}
                  aria-label={`Sign in as the demo ${label.toLowerCase()}${current ? ' (current account)' : ''}`}
                >
                  {loading === email ? (
                    <LoaderCircle className="loading-icon" size={16} aria-hidden="true" />
                  ) : (
                    <Icon size={16} strokeWidth={2} aria-hidden="true" />
                  )}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          <div className="divider">
            <span>OR CONTINUE WITH EMAIL</span>
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} noValidate>
        {isSignUp && (
          <Field
            id={`${id}-name`}
            name="name"
            label="Full name"
            value={values.name}
            onChange={update}
            error={errors.name}
            autoComplete="name"
          />
        )}
        <Field
          id={`${id}-email`}
          name="email"
          label="Email address"
          type="email"
          value={values.email}
          onChange={update}
          error={errors.email}
          autoComplete="email"
          inputMode="email"
        />
        <Field
          id={`${id}-password`}
          name="password"
          label="Password"
          type={showPassword ? 'text' : 'password'}
          value={values.password}
          onChange={update}
          error={errors.password}
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          rightElement={passwordToggle}
        />
        {isSignUp && (
          <Field
            id={`${id}-confirm-password`}
            name="confirmPassword"
            label="Confirm password"
            type={showPassword ? 'text' : 'password'}
            value={values.confirmPassword}
            onChange={update}
            error={errors.confirmPassword}
            autoComplete="new-password"
          />
        )}

        {!isSignUp ? (
          <div className="form-options">
            <label className="check-label">
              <input type="checkbox" name="remember" checked={values.remember} onChange={update} />
              <span className="custom-check" aria-hidden="true">
                <span />
              </span>
              <span>Remember me</span>
            </label>
            <a className="text-link" href="#forgot" onClick={handleForgot}>
              Forgot password?
            </a>
          </div>
        ) : (
          <div className="signup-agreement">
            <label className="check-label">
              <input
                type="checkbox"
                name="agreed"
                checked={values.agreed}
                onChange={update}
                aria-invalid={Boolean(errors.agreed)}
                aria-describedby={errors.agreed ? `${id}-agreed-error` : undefined}
              />
              <span className="custom-check" aria-hidden="true">
                <span />
              </span>
              <span>I agree to follow the Bosscoder student code of conduct and privacy policy</span>
            </label>
            {errors.agreed && (
              <p className="field-error" id={`${id}-agreed-error`} role="alert">
                {errors.agreed}
              </p>
            )}
          </div>
        )}

        <motion.button
          className={`primary-button${loading === 'form' ? ' primary-button--loading' : ''}`}
          ref={buttonRef}
          type="submit"
          disabled={Boolean(loading)}
          onPointerMove={handleButtonPointerMove}
          onPointerLeave={handleButtonPointerLeave}
          onClick={handleButtonClick}
          whileHover={reduceMotion ? undefined : { scale: 1.015 }}
          whileTap={reduceMotion ? undefined : { scale: 0.985 }}
          style={{ x: buttonX, y: buttonY }}
        >
          <AnimatePresence>
            {ripple && (
              <motion.span
                className="button-ripple"
                key={ripple.key}
                style={{ left: ripple.x, top: ripple.y }}
                initial={{ scale: 0, opacity: 0.45 }}
                animate={{ scale: 8, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, ease: 'easeOut' }}
              />
            )}
          </AnimatePresence>
          {loading === 'form' ? (
            <>
              <LoaderCircle className="loading-icon" size={18} aria-hidden="true" />
              <span>{isSignUp ? 'Creating your account…' : 'Signing you in…'}</span>
            </>
          ) : (
            <>
              <span>{isSignUp ? 'Create account' : 'Sign in to ClassPulse'}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </>
          )}
        </motion.button>
      </form>

      {notice && (
        <p className="inline-notice" role="status">
          {notice}
        </p>
      )}

      <p className="switch-mode">
        {isSignUp ? 'Already have an account?' : 'New student?'}
        <button type="button" onClick={switchMode}>
          {isSignUp ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </motion.section>
  );
}
