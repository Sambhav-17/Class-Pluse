import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import type { UserAccount } from '../../types';
import { useFocusTrap, useScrollLock } from '../ui';
import { AuthForm, type AuthMode } from './AuthForm';
import { CampusGuide } from './CampusGuide';
import { CursorEffects } from './CursorEffects';
import { StudioBackdrop } from './StudioBackdrop';
import type { LoginPalette } from './AuthScene';
import './login.css';

const AuthScene = lazy(() => import('./AuthScene').then((module) => ({ default: module.AuthScene })));

const headline = ['Make', 'space', 'for', 'what', 'matters.'];
const palettes: { id: LoginPalette; label: string; first: string; second: string }[] = [
  { id: 'aurora', label: 'Aurora', first: '#b47cff', second: '#59e5d7' },
  { id: 'sunset', label: 'Sunset', first: '#ff9b82', second: '#ffd36f' },
  { id: 'tide', label: 'Tide', first: '#67baff', second: '#68e9c9' },
];

const PALETTE_KEY = 'cp_login_palette';

function readPalette(): LoginPalette {
  try {
    const saved = localStorage.getItem(PALETTE_KEY);
    return saved === 'sunset' || saved === 'tide' ? saved : 'aurora';
  } catch {
    return 'aurora';
  }
}

function ConfettiBurst() {
  const colors = ['#9c7cff', '#58d4e2', '#e087ee', '#d9caff', '#7fe0c6'];
  return (
    <div className="confetti-burst" aria-hidden="true">
      {Array.from({ length: 34 }, (_, index) => {
        const angle = (Math.PI * 2 * index) / 34;
        const distance = 55 + ((index * 17) % 80);
        return (
          <motion.span
            className="confetti-piece"
            key={index}
            style={{ '--confetti-color': colors[index % colors.length] } as React.CSSProperties}
            initial={{ x: 0, y: 0, opacity: 1, scale: 0.6, rotate: 0 }}
            animate={{
              x: Math.cos(angle) * distance,
              y: Math.sin(angle) * distance - 15,
              opacity: 0,
              scale: 1,
              rotate: 180 + (index % 2) * 90,
            }}
            transition={{ duration: 1.15, ease: 'easeOut', delay: index * 0.008 }}
          />
        );
      })}
    </div>
  );
}

const ROLE_HOME: Record<UserAccount['role'], string> = {
  student: 'your learning dashboard',
  teacher: "the Teacher's Lounge",
  parent: "your child's progress",
  admin: 'school operations',
};

/**
 * Full-screen ClassPulse sign-in / sign-up page. Replaces the old login dialog;
 * it opens from the header's sign-in button and closes on success, Escape or
 * "Back to ClassPulse".
 */
export function LoginPage({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [signedIn, setSignedIn] = useState<{ user: UserAccount; mode: AuthMode } | null>(null);
  const [notice, setNotice] = useState('');
  const [palette, setPalette] = useState<LoginPalette>(readPalette);
  const [sceneReady, setSceneReady] = useState(false);
  const reduceMotion = useReducedMotion();
  const shellRef = useFocusTrap<HTMLDivElement>(open);
  useScrollLock(open);

  // Fresh form every time the page opens.
  useEffect(() => {
    if (!open) return;
    setMode('signin');
    setSignedIn(null);
    setNotice('');
  }, [open]);

  useEffect(() => {
    if (!open || reduceMotion) {
      setSceneReady(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setSceneReady(true), 220);
    return () => window.clearTimeout(timer);
  }, [open, reduceMotion]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // After a successful sign-in, celebrate briefly and then continue into the app.
  useEffect(() => {
    if (!signedIn) return;
    const timer = window.setTimeout(onClose, reduceMotion ? 900 : 1900);
    return () => window.clearTimeout(timer);
  }, [signedIn, onClose, reduceMotion]);

  const choosePalette = (id: LoginPalette) => {
    setPalette(id);
    try {
      localStorage.setItem(PALETTE_KEY, id);
    } catch {
      /* ignore */
    }
  };

  if (!open) return null;

  return (
    <div
      ref={shellRef}
      className="np-login"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to ClassPulse"
      tabIndex={-1}
    >
      <main className={`app-shell${signedIn ? ' app-shell--success' : ''}`} data-palette={palette}>
        {reduceMotion || !sceneReady ? (
          <div className="scene-fallback" aria-hidden="true" />
        ) : (
          <Suspense fallback={<div className="scene-fallback" aria-hidden="true" />}>
            <AuthScene successful={Boolean(signedIn)} palette={palette} />
          </Suspense>
        )}
        <CursorEffects />
        <div className="ambient ambient--left" aria-hidden="true" />
        <div className="ambient ambient--right" aria-hidden="true" />
        <StudioBackdrop />

        <header className="topbar">
          <span className="brand" aria-label="ClassPulse">
            <span className="brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>classpulse</span>
          </span>
          <div className="np-topbar-actions">
            <div className="topbar-note">
              <span className="status-dot" />
              <span>YOUR CLASSROOM, IN SYNC</span>
            </div>
            <button type="button" className="np-close" onClick={onClose}>
              <X size={14} aria-hidden="true" />
              <span>Back to ClassPulse</span>
            </button>
          </div>
        </header>

        <section className="auth-layout" aria-label="Account access">
          <div className="intro-panel">
            <div className="eyebrow">
              <span className="eyebrow-line" />
              <span>BOSSCODER SCHOOL OF TECHNOLOGY</span>
            </div>
            <h1 className="hero-title" aria-label={headline.join(' ')}>
              {headline.map((word, wordIndex) => (
                <span className="headline-word" key={word}>
                  {Array.from(word).map((letter, letterIndex) => (
                    <motion.span
                      className="headline-letter"
                      aria-hidden="true"
                      key={`${word}-${letterIndex}`}
                      initial={reduceMotion ? false : { opacity: 0, y: 22, filter: 'blur(8px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.55,
                        delay: reduceMotion ? 0 : 0.16 + wordIndex * 0.13 + letterIndex * 0.025,
                        ease: [0.2, 0.8, 0.2, 1],
                      }}
                    >
                      {letter}
                    </motion.span>
                  ))}
                  {wordIndex < headline.length - 1 && <span>&nbsp;</span>}
                </span>
              ))}
            </h1>
            <p className="hero-copy">
              Live classes, lessons, practice and feedback in one calm place — so you can focus on learning, not
              logistics.
            </p>
            <div className="feature-note">
              <span className="feature-icon" aria-hidden="true">
                <span />
              </span>
              <span>Good things happen in the flow.</span>
            </div>
            <div className="palette-picker" role="group" aria-label="Choose an ambient color palette">
              <span className="palette-label">SET THE MOOD</span>
              <div className="palette-options">
                {palettes.map((option) => (
                  <button
                    className={`palette-option${palette === option.id ? ' palette-option--active' : ''}`}
                    key={option.id}
                    type="button"
                    aria-pressed={palette === option.id}
                    onClick={() => choosePalette(option.id)}
                  >
                    <span
                      className="palette-swatch"
                      style={{ '--swatch-a': option.first, '--swatch-b': option.second } as React.CSSProperties}
                      aria-hidden="true"
                    />
                    <span>{option.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="orbit-caption" aria-hidden="true">
              <span className="orbit-caption-line" />
              <span>DESIGNED FOR YOUR NEXT CHAPTER</span>
            </div>
          </div>

          <div className="auth-column">
            <AnimatePresence mode="wait" initial={false}>
              {signedIn ? (
                <motion.section
                  className="auth-card success-card"
                  key="success"
                  initial={{ opacity: 0, scale: 0.96, rotateY: 8 }}
                  animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.45 }}
                  aria-live="polite"
                >
                  {!reduceMotion && <ConfettiBurst />}
                  <div className="success-orb" aria-hidden="true">
                    <span>✓</span>
                  </div>
                  <p className="card-kicker">{signedIn.mode === 'signup' ? 'ACCOUNT CREATED' : 'YOU’RE IN'}</p>
                  <h2>
                    {signedIn.mode === 'signup' ? 'Welcome' : 'Welcome back'}, {signedIn.user.name.split(' ')[0]}.
                  </h2>
                  <p className="success-copy">Taking you to {ROLE_HOME[signedIn.user.role]}…</p>
                  <button className="primary-button success-button" type="button" onClick={onClose} data-autofocus>
                    <span>Continue now</span>
                    <span className="button-arrow" aria-hidden="true">
                      ↗
                    </span>
                  </button>
                </motion.section>
              ) : (
                <AuthForm
                  key={mode}
                  mode={mode}
                  setMode={setMode}
                  onSuccess={(user, how) => setSignedIn({ user, mode: how })}
                  notice={notice}
                  setNotice={setNotice}
                />
              )}
            </AnimatePresence>
            <p className="secure-note">
              <span className="lock-icon" aria-hidden="true">
                ⌑
              </span>
              Passwords are hashed on the server and never shared with other users.
            </p>
          </div>
          <CampusGuide />
        </section>

        <footer className="footer">
          <span>© 2026 BOSSCODER SCHOOL OF TECHNOLOGY</span>
          <div className="footer-links">
            <span>CLASSPULSE</span>
            <span aria-hidden="true">·</span>
            <span>CLASS 10A</span>
          </div>
          <span className="footer-location">
            <span className="footer-star" aria-hidden="true">
              ✳
            </span>{' '}
            MADE FOR THE MOMENT
          </span>
        </footer>
        <div className="sr-only" role="status" aria-live="polite">
          {notice}
        </div>
      </main>
    </div>
  );
}
