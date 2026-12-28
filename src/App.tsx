import React, {useEffect, useRef, useState} from 'react';
import {Check, Volume2, VolumeX} from 'lucide-react';
import {
  AcousticMuteButton,
  BreakerThemeSwitch,
  CounterweightUpload,
  DocumentSignForm,
  DoorLogoutButton,
  type DoorLogoutPhase,
  GuardedDeleteControl,
  LaunchTabButton,
  PasswordStrengthInput,
  PasswordStrengthInputHandle,
  PlotClockInput,
  type PlungerPhase,
  PlungerRefreshButton,
  BurnApiKeyRow,
  StrutLoginButton,
  ComboCodeInput,
  type ComboCodeInputHandle,
  TearCopyButton,
  type GauntletResult,
} from './components';
import {burnAudio} from './lib/burnAudio';
import {structuralAudio} from './lib/structuralAudio';
import {deleteAudio} from './lib/deleteAudio';
import {scaleAudio} from './lib/scaleAudio';
import {documentAudio} from './lib/documentAudio';
import {breakerAudio} from './lib/breakerAudio';
import {plotClockAudio} from './lib/plotClockAudio';
import {muteAudio} from './lib/muteAudio';
import {getawayAudio} from './lib/getawayAudio';
import {tearAudio} from './lib/tearAudio';
import {launchAudio} from './lib/launchAudio';
import {plungerAudio} from './lib/plungerAudio';

type DemoTab = 'password' | 'delete' | 'upload' | 'sign' | 'theme' | 'time' | 'mute' | 'logout' | 'copy' | 'open' | 'refresh' | 'revoke' | 'login' | '2fa';

interface DemoApiKey {
  id: string;
  label: string;
  maskedKey: string;
  meta: string;
}

const DEMO_API_KEYS: DemoApiKey[] = [
  {id: 'prod', label: 'Production server', maskedKey: 'fn_live_••••••••84k2', meta: 'Last used 2m ago'},
  {id: 'ci', label: 'CI deploy hook', maskedKey: 'fn_live_••••••••39mQ', meta: 'Last used 4h ago'},
  {id: 'staging', label: 'Staging readonly', maskedKey: 'fn_test_••••••••7pRx', meta: 'Last used 2d ago'},
];

interface FeedStory {
  id: string;
  section: string;
  title: string;
  summary: string;
  age: string;
}

const FEED_POOL: FeedStory[] = [
  {
    id: 'optics',
    section: 'Hardware',
    title: 'Compact micro-OLED panels cross 4,000 nits in lab trials',
    summary: 'New stacked emitters cut display draw by a third without sacrificing shadow contrast.',
    age: '12m ago',
  },
  {
    id: 'rail',
    section: 'Transit',
    title: 'Overnight electric freight clears winter grade tests',
    summary: 'Regenerative braking recovered nearly forty percent of descent energy across the corridor.',
    age: '34m ago',
  },
  {
    id: 'type',
    section: 'Design',
    title: 'Why quiet tabular numerals still anchor utility software',
    summary: 'Stable digit widths stop dashboards and booking clocks from jittering during updates.',
    age: '1h ago',
  },
  {
    id: 'grids',
    section: 'Energy',
    title: 'Neighborhood iron-air batteries open first pilot substation',
    summary: 'Four-day storage bridges wind lulls using abundant steel and water electrolytes.',
    age: 'Just now',
  },
  {
    id: 'acoustics',
    section: 'Audio',
    title: 'Close-miked Foley beats synthetic chimes in blind studies',
    summary: 'Listeners judged short physical transients calmer and easier to notice at low volume.',
    age: 'Just now',
  },
  {
    id: 'materials',
    section: 'Materials',
    title: 'Anodized recycled aluminum hits optical matte consistency',
    summary: 'Improved bead-blast sorting eliminates subtle tint shifts between production batches.',
    age: 'Just now',
  },
];

interface MockDocItem {
  id: string;
  title: string;
  url: string;
  summary: string;
  body: string;
}

const MOCK_DOCS: MockDocItem[] = [
  {
    id: 'q2-notes',
    title: 'Q2 Launch Notes',
    url: 'atlas.studio/notes/q2',
    summary: 'Release scope, rollouts, and review milestones.',
    body: 'All core controls ship behind progressive rollout starting Monday. Final audio polish and motion checks are complete.',
  },
  {
    id: 'tokens',
    title: 'Design Tokens',
    url: 'atlas.studio/system/tokens',
    summary: 'Neutral surface palette, radii, and type scale.',
    body: 'Light and dark surfaces share matching hairline borders and tabular numerals so layouts stay quiet across themes.',
  },
  {
    id: 'changelog',
    title: 'API Changelog',
    url: 'atlas.studio/changelog',
    summary: 'Recent webhook events and SDK updates.',
    body: 'v2.4 adds signed payload verification, retry backoff controls, and zero-downtime key rotation.',
  },
];

const API_ENDPOINT = 'https://api.fieldnotes.dev/v2/webhooks';

const CURL_SNIPPET = `curl -X POST ${API_ENDPOINT} \\
  -H "Authorization: Bearer fn_live_84k29..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "url": "https://example.com/hooks/notes",
    "events": ["note.published"]
  }'`;

const NODE_SNIPPET = `import { Fieldnotes } from 'fieldnotes';

const client = new Fieldnotes(process.env.FIELDNOTES_KEY);

await client.webhooks.create({
  url: 'https://example.com/hooks/notes',
  events: ['note.published'],
});`;

const TEST_PINGS = [
  {sender: 'Maya Chen', message: 'Left two comments on the checkout copy.'},
  {sender: 'David Park', message: 'Moved the sync to 11:00 tomorrow.'},
  {sender: 'Sam Rivera', message: 'Uploaded revised header specs.'},
  {sender: 'Claire Hayes', message: 'Approved the Q1 release checklist.'},
];

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const SAMPLE_FILES = [
  {label: '1.2 MB', name: 'brief.pdf', sizeBytes: 1.2 * 1024 * 1024},
  {label: '4.4 MB', name: 'deck.key', sizeBytes: 4.4 * 1024 * 1024},
  {label: '6.4 MB', name: 'export.zip', sizeBytes: 6.4 * 1024 * 1024},
];

export default function App() {
  const [activeTab, setActiveTab] = useState<DemoTab>('password');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [revokedKeyIds, setRevokedKeyIds] = useState<Record<string, boolean>>({});
  const [loginCompleted, setLoginCompleted] = useState(false);
  const [loginNonce, setLoginNonce] = useState(0);
  const [loginBump, setLoginBump] = useState(false);
  const [twoFaDone, setTwoFaDone] = useState(false);
  const [twoFaNonce, setTwoFaNonce] = useState(0);
  const [twoFaStatus, setTwoFaStatus] = useState<'idle' | 'resetting'>('idle');
  const comboRef = useRef<ComboCodeInputHandle | null>(null);

  // Password sign-up tab state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorNote, setErrorNote] = useState<string | null>(null);
  const passwordRef = useRef<PasswordStrengthInputHandle | null>(null);

  // Upload sample trigger state (lives outside the shareable component)
  const [sampleFile, setSampleFile] = useState<{
    name: string;
    sizeBytes: number;
    nonce: number;
  } | null>(null);

  // Sign tab next-page confirmation state
  const [signCompleted, setSignCompleted] = useState(false);

  // Breaker dark-mode state & power-cycle animation phase
  const [isDark, setIsDark] = useState(false);
  const [powerPhase, setPowerPhase] = useState<'idle' | 'gen' | 'mains'>('idle');
  const [powerNonce, setPowerNonce] = useState(0);
  const [mockNav, setMockNav] = useState<'Product' | 'Pricing' | 'Docs'>('Product');
  const [timeValue, setTimeValue] = useState('09:30');
  const [bookingDate, setBookingDate] = useState<'Mon 28' | 'Tue 29' | 'Wed 30'>('Mon 28');
  const [bookingName, setBookingName] = useState('');
  const [bookingDone, setBookingDone] = useState(false);

  // Mute tab state (Relay inbox mock site)
  const [isMuted, setIsMuted] = useState(false);
  const [pingNonce, setPingNonce] = useState(0);
  const [pingIdx, setPingIdx] = useState(0);
  const [notifications, setNotifications] = useState<
    {id: number; sender: string; message: string; time: string; read: boolean; held: boolean}[]
  >([
    {
      id: 1,
      sender: 'Maya Chen',
      message: 'Left two comments on the checkout copy.',
      time: '4m ago',
      read: false,
      held: false,
    },
    {
      id: 2,
      sender: 'David Park',
      message: 'Shared the sprint retrospective notes.',
      time: '28m ago',
      read: true,
      held: false,
    },
    {
      id: 3,
      sender: 'Sam Rivera',
      message: 'Updated spacing on the mobile drawer.',
      time: '2h ago',
      read: true,
      held: false,
    },
  ]);

  // Logout tab state (Harbor workspace mock site)
  const [signedOut, setSignedOut] = useState(false);
  const [getawayPhase, setGetawayPhase] = useState<DoorLogoutPhase>('idle');

  // Copy tab state (Fieldnotes API docs mock site)
  const [snippetLang, setSnippetLang] = useState<'curl' | 'node'>('curl');

  // Open-in-new-tab state (Atlas Studio docs index)
  const [openedDocId, setOpenedDocId] = useState<string | null>(null);

  // Refresh tab state (Dispatch news feed)
  const [feedCursor, setFeedCursor] = useState(0);
  const [feedItems, setFeedItems] = useState<FeedStory[]>(() => FEED_POOL.slice(0, 3));
  const [feedUpdatedLabel, setFeedUpdatedLabel] = useState('Updated 12m ago');
  const [feedRefreshNonce, setFeedRefreshNonce] = useState(0);
  const [feedPull, setFeedPull] = useState<{px: number; caught: boolean; phase: PlungerPhase}>({
    px: 0,
    caught: false,
    phase: 'idle',
  });
  const powerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    return () => {
      if (powerTimerRef.current !== null) window.clearTimeout(powerTimerRef.current);
      document.documentElement.classList.remove('dark');
    };
  }, []);

  const handleBreakerToggle = (nextIsDark: boolean) => {
    if (powerTimerRef.current !== null) window.clearTimeout(powerTimerRef.current);
    setIsDark(nextIsDark);
    setPowerNonce((n) => n + 1);
    setPowerPhase(nextIsDark ? 'gen' : 'mains');

    powerTimerRef.current = window.setTimeout(
      () => {
        setPowerPhase('idle');
      },
      nextIsDark ? 1580 : 1520
    );
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    structuralAudio.setEnabled(next);
    deleteAudio.setEnabled(next);
    scaleAudio.setEnabled(next);
    documentAudio.setEnabled(next);
    breakerAudio.setEnabled(next);
    plotClockAudio.setEnabled(next);
    muteAudio.setEnabled(next);
    getawayAudio.setEnabled(next);
    tearAudio.setEnabled(next);
    launchAudio.setEnabled(next);
    plungerAudio.setEnabled(next);
    if (next) {
      structuralAudio.unlock();
      deleteAudio.unlock();
      scaleAudio.unlock();
      documentAudio.unlock();
      breakerAudio.unlock();
      plotClockAudio.unlock();
      muteAudio.unlock();
      getawayAudio.unlock();
      tearAudio.unlock();
      launchAudio.unlock();
      plungerAudio.unlock();
      structuralAudio.playMemberLock(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isTesting) return;

    if (password.length === 0) {
      setErrorNote('Enter a password to continue.');
      passwordRef.current?.focus();
      return;
    }

    setSubmitted(false);
    setErrorNote(null);
    passwordRef.current?.verify();
  };

  const handleVerifyComplete = (result: GauntletResult) => {
    if (result.passed) {
      setErrorNote(null);
      setSubmitted(true);
    } else {
      setSubmitted(false);
      setErrorNote('Choose a stronger password to continue.');
    }
  };

  const tabs: {id: DemoTab; label: string}[] = [
    {id: 'password', label: 'Password'},
    {id: 'delete', label: 'Delete'},
    {id: 'upload', label: 'Upload'},
    {id: 'sign', label: 'Sign'},
    {id: 'theme', label: 'Theme'},
    {id: 'time', label: 'Time'},
    {id: 'mute', label: 'Mute'},
    {id: 'logout', label: 'Logout'},
    {id: 'copy', label: 'Copy'},
    {id: 'open', label: 'Open'},
    {id: 'refresh', label: 'Refresh'},
    {id: 'revoke', label: 'Revoke'},
    {id: 'login', label: 'Login'},
    {id: '2fa', label: '2FA'},
  ];

  const handleFeedRefresh = () => {
    const nextIdx = (feedCursor + 3) % FEED_POOL.length;
    const incoming = FEED_POOL[nextIdx];
    setFeedCursor((c) => c + 1);
    setFeedRefreshNonce((n) => n + 1);
    setFeedUpdatedLabel('Updated just now');
    setFeedItems((prev) => [
      {...incoming, age: 'Just now'},
      ...prev.filter((item) => item.id !== incoming.id).slice(0, 2),
    ]);
  };

  const handleSendTestPing = () => {
    muteAudio.unlock();
    const nextItem = TEST_PINGS[pingIdx % TEST_PINGS.length];
    setPingIdx((i) => i + 1);
    setPingNonce((n) => n + 1);
    setNotifications((prev) => [
      {
        id: Date.now() + pingIdx,
        sender: nextItem.sender,
        message: nextItem.message,
        time: 'Just now',
        read: false,
        held: isMuted,
      },
      ...prev.slice(0, 3),
    ]);
  };

  return (
    <div
      className={`relative min-h-screen flex items-start justify-center px-5 pt-[max(32px,calc(50vh-250px))] pb-14 overflow-x-hidden ${
        powerPhase === 'gen'
          ? 'power-phase-gen'
          : powerPhase === 'mains'
            ? 'power-phase-mains'
            : ''
      }`}
    >
      {/* Blackout scrim during breaker trip -> backup generator spin-up */}
      {powerPhase === 'gen' && (
        <div
          key={`blackout-${powerNonce}`}
          aria-hidden="true"
          className="power-blackout-overlay fixed inset-0 z-40 pointer-events-none bg-[#040507]"
        />
      )}

      <div className="w-full flex flex-col items-center">
        {/* Whisper-quiet segmented tab switcher — roomy width so all 11 tabs sit cleanly on one row */}
        <div className="power-fast mb-5 w-full max-w-[840px] flex justify-center">
          <div
            role="tablist"
            aria-label="UI controls"
            className="relative inline-flex flex-wrap justify-center items-center gap-0.5 rounded-[10px] p-1"
            style={{
              backgroundColor: 'var(--switcher-bg)',
              boxShadow: 'var(--switcher-shadow)',
            }}
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="focus-ring relative z-10 rounded-[7px] px-2.5 py-1.5 text-[12px] font-medium cursor-pointer transition-all duration-150 whitespace-nowrap"
                style={{
                  color: activeTab === tab.id ? 'var(--ink)' : 'var(--ink-muted)',
                  backgroundColor: activeTab === tab.id ? 'var(--switcher-active)' : 'transparent',
                  boxShadow:
                    activeTab === tab.id
                      ? 'var(--switcher-active-shadow)'
                      : 'none',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <main
          key={`main-${powerPhase}-${powerNonce}`}
          className={`w-full transition-[max-width] duration-200 ${
            activeTab === 'theme' ||
            activeTab === 'time' ||
            activeTab === 'mute' ||
            activeTab === 'logout' ||
            activeTab === 'copy' ||
            activeTab === 'open' ||
            activeTab === 'refresh' ||
            activeTab === 'revoke'
              ? 'max-w-[780px]'
              : 'max-w-[460px]'
          }`}
        >

        {activeTab === 'password' && (
          <div
            className="studio-card power-early rounded-[14px] px-7 py-8 sm:px-8 sm:py-9 overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <div className="power-mid">
            <h1
              className="text-[22px] font-semibold tracking-[-0.025em] leading-tight"
              style={{color: 'var(--ink)'}}
            >
              Create account
            </h1>
            <p className="mt-1.5 text-[14px]" style={{color: 'var(--ink-muted)'}}>
              Enter your email and choose a password.
            </p>

            <form onSubmit={handleSubmit} className="mt-7" noValidate>
              <div className="mb-5">
                <label
                  htmlFor="email"
                  className="block text-[13px] font-medium mb-1.5"
                  style={{color: '#111113'}}
                >
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="focus-ring w-full rounded-[9px] px-3.5 py-2.5 text-[14px] transition-colors placeholder:text-[#a1a3ad]"
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid rgba(17, 17, 19, 0.14)',
                    color: '#111113',
                  }}
                />
              </div>

              <PasswordStrengthInput
                ref={passwordRef}
                value={password}
                onChange={(val) => {
                  setPassword(val);
                  setSubmitted(false);
                  setErrorNote(null);
                }}
                onStageChange={(stage) => setIsTesting(stage !== null)}
                onVerifyComplete={handleVerifyComplete}
                error={errorNote}
                verified={submitted}
                soundEnabled={soundEnabled}
              />

              <button
                type="submit"
                disabled={isTesting}
                className="mt-2 focus-ring relative z-0 w-full rounded-[9px] py-2.5 px-4 text-[14px] font-medium cursor-pointer transition-all active:scale-[0.99] disabled:opacity-75 disabled:cursor-wait flex items-center justify-center gap-2"
                style={{
                  backgroundColor: submitted ? '#0f766e' : 'var(--primary-btn-bg)',
                  color: submitted ? '#ffffff' : 'var(--primary-btn-ink)',
                }}
              >
                {submitted ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Account created</span>
                  </>
                ) : isTesting ? (
                  <span>Creating account…</span>
                ) : (
                  <span>Create account</span>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-[13px]" style={{color: 'var(--ink-subtle)'}}>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => passwordRef.current?.focus()}
                className="dark-invert-text font-medium underline underline-offset-2 cursor-pointer"
                style={{color: 'var(--ink)'}}
              >
                Sign in
              </button>
            </p>
            </div>
          </div>
        )}

        {activeTab === 'delete' && (
          <div
            className="studio-card power-early rounded-[14px] px-7 py-8 sm:px-8 sm:py-9 overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <div className="power-mid">
            <h1
              className="text-[22px] font-semibold tracking-[-0.025em] leading-tight"
              style={{color: 'var(--ink)'}}
            >
              Delete file
            </h1>
            <p className="mt-1.5 text-[14px]" style={{color: 'var(--ink-muted)'}}>
              This action cannot be undone.
            </p>

            <div className="mt-7">
              <GuardedDeleteControl
                fileName="Q4_Board_Deck.pdf"
                fileMeta="4.2 MB"
                buttonLabel="Delete"
                hitsToBreak={4}
                shredDurationMs={2200}
                soundEnabled={soundEnabled}
              />
            </div>
            </div>
          </div>
        )}

        {activeTab === 'upload' && (
          <>
            <div
              className="studio-card power-early rounded-[14px] px-7 py-8 sm:px-8 sm:py-9 overflow-visible"
              style={{
                backgroundColor: 'var(--card-bg)',
                border: '1px solid var(--card-border)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <div className="power-mid">
              <h1
                className="text-[22px] font-semibold tracking-[-0.025em] leading-tight"
                style={{color: 'var(--ink)'}}
              >
                Upload file
              </h1>
              <p className="mt-1.5 text-[14px]" style={{color: 'var(--ink-muted)'}}>
                Files must be 5 MB or smaller.
              </p>

              <div className="mt-7">
                <CounterweightUpload
                  maxSizeBytes={MAX_UPLOAD_BYTES}
                  sampleFile={sampleFile}
                  soundEnabled={soundEnabled}
                />
              </div>
              </div>
            </div>

            {/* Quiet external sample buttons so the component itself stays 100% pure */}
            <div className="power-mid mt-3.5 flex items-center justify-center gap-3 text-[11.5px]" style={{color: 'var(--ink-subtle)'}}>
              <span>Try sample:</span>
              {SAMPLE_FILES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() =>
                    setSampleFile((prev) => ({
                      name: s.name,
                      sizeBytes: s.sizeBytes,
                      nonce: (prev?.nonce ?? 0) + 1,
                    }))
                  }
                  className="font-mono underline underline-offset-2 cursor-pointer transition-colors hover:opacity-100"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </>
        )}

        {activeTab === 'sign' && (
          <div
            className="studio-card power-early rounded-[14px] px-7 py-8 sm:px-8 sm:py-9 overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <div className="power-mid">
            {!signCompleted ? (
              <>
                <h1
                  className="text-[22px] font-semibold tracking-[-0.025em] leading-tight"
                  style={{color: 'var(--ink)'}}
                >
                  Confirm agreement
                </h1>
                <p className="mt-1.5 text-[14px]" style={{color: 'var(--ink-muted)'}}>
                  Accept the terms to submit.
                </p>

                <div className="mt-7">
                  <DocumentSignForm
                    soundEnabled={soundEnabled}
                    onSubmitted={() => setSignCompleted(true)}
                  />
                </div>
              </>
            ) : (
              <div className="py-3 flex flex-col items-center text-center animate-[nextPageIn_280ms_cubic-bezier(0.22,1,0.36,1)_forwards]">
                <div
                  aria-hidden="true"
                  className="w-12 h-12 mb-4"
                  style={{filter: 'drop-shadow(0 3px 6px rgba(17,17,22,0.22))'}}
                >
                  <svg viewBox="0 0 48 48" className="w-full h-full overflow-visible">
                    <defs>
                      <radialGradient id="confirmWaxOuter" cx="38%" cy="32%" r="72%">
                        <stop offset="0%" stopColor="#ef4444" />
                        <stop offset="48%" stopColor="#c41c1c" />
                        <stop offset="86%" stopColor="#8a1212" />
                        <stop offset="100%" stopColor="#640b0b" />
                      </radialGradient>
                      <radialGradient id="confirmWaxWell" cx="44%" cy="38%" r="68%">
                        <stop offset="0%" stopColor="#d42323" />
                        <stop offset="70%" stopColor="#9f1515" />
                        <stop offset="100%" stopColor="#770f0f" />
                      </radialGradient>
                    </defs>
                    <path
                      d="M24 2.5 C27.2 2.4, 29.8 4.4, 32.8 5.2 C35.8 6, 38.6 7.8, 40.2 10.6 C41.9 13.4, 42.3 16.5, 43.8 19.3 C45.2 22.1, 45.2 25.9, 43.8 28.7 C42.3 31.5, 41.9 34.6, 40.2 37.4 C38.6 40.2, 35.8 42, 32.8 42.8 C29.8 43.6, 27.2 45.6, 24 45.5 C20.8 45.6, 18.2 43.6, 15.2 42.8 C12.2 42, 9.4 40.2, 7.8 37.4 C6.1 34.6, 5.7 31.5, 4.2 28.7 C2.8 25.9, 2.8 22.1, 4.2 19.3 C5.7 16.5, 6.1 13.4, 7.8 10.6 C9.4 7.8, 12.2 6, 15.2 5.2 C18.2 4.4, 20.8 2.4, 24 2.5 Z"
                      fill="url(#confirmWaxOuter)"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r="15.4"
                      fill="url(#confirmWaxWell)"
                      stroke="rgba(58,6,6,0.48)"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r="13.2"
                      fill="none"
                      stroke="rgba(255,216,216,0.34)"
                      strokeWidth="0.7"
                      strokeDasharray="1.8 1.6"
                    />
                    <path
                      d="M16.8 24.4 L21.7 29.3 L31.6 18.6"
                      fill="none"
                      stroke="rgba(62,5,5,0.48)"
                      strokeWidth="3.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      transform="translate(0, 1)"
                    />
                    <path
                      d="M16.8 24.4 L21.7 29.3 L31.6 18.6"
                      fill="none"
                      stroke="rgba(255,234,234,0.92)"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <ellipse
                      cx="19"
                      cy="14"
                      rx="7"
                      ry="3.2"
                      fill="rgba(255,255,255,0.16)"
                      transform="rotate(-22 19 14)"
                    />
                  </svg>
                </div>
                <h1
                  className="text-[20px] font-semibold tracking-[-0.02em]"
                  style={{color: 'var(--ink)'}}
                >
                  Submitted
                </h1>
                <p className="mt-1 text-[13.5px]" style={{color: 'var(--ink-muted)'}}>
                  Your agreement has been received.
                </p>
                <button
                  type="button"
                  onClick={() => setSignCompleted(false)}
                  className="mt-5 text-[12.5px] underline underline-offset-2 cursor-pointer transition-colors"
                  style={{color: 'var(--ink-subtle)'}}
                >
                  Back
                </button>
              </div>
            )}
            </div>
          </div>
        )}

        {activeTab === 'theme' && (
          <div
            className="studio-card rounded-[14px] overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {/* Realistic Top Navigation Bar with the horizontal breaker switch integrated on the right */}
            <header
              className="flex items-center justify-between gap-4 px-5 sm:px-7 h-[60px] rounded-t-[14px]"
              style={{borderBottom: '1px solid var(--row-border)'}}
            >
              <div className="power-fast flex items-center gap-6 min-w-0">
                <a
                  href="#northline"
                  onClick={(e) => {
                    e.preventDefault();
                    setMockNav('Product');
                  }}
                  className="inline-flex items-center gap-2 font-semibold text-[15px] tracking-[-0.02em] shrink-0"
                  style={{color: 'var(--ink)'}}
                >
                  <span
                    aria-hidden="true"
                    className="w-[18px] h-[18px] rounded-[5px] inline-flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--primary-btn-bg)',
                      color: 'var(--primary-btn-ink)',
                    }}
                  >
                    <svg viewBox="0 0 12 12" className="w-[10px] h-[10px]" fill="none">
                      <path
                        d="M2.2 9.4V2.6L9.8 9.4V2.6"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span>Northline</span>
                </a>

                <nav
                  aria-label="Mock site navigation"
                  className="hidden sm:flex items-center gap-5 text-[13px]"
                >
                  {(['Product', 'Pricing', 'Docs'] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setMockNav(item)}
                      className="cursor-pointer transition-colors"
                      style={{
                        color: mockNav === item ? 'var(--ink)' : 'var(--ink-muted)',
                        fontWeight: mockNav === item ? 600 : 400,
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </nav>
              </div>

              {/* Only the physical breaker switch stays un-faded above the blackout scrim */}
              <div className="flex items-center gap-3 shrink-0">
                <span
                  className="hidden sm:inline text-[12px] font-medium power-fast"
                  style={{color: 'var(--ink-subtle)'}}
                >
                  Log in
                </span>
                <div className="relative z-50 flex items-center">
                  <BreakerThemeSwitch
                    isDark={isDark}
                    onChange={handleBreakerToggle}
                    soundEnabled={soundEnabled}
                  />
                </div>
              </div>
            </header>

            {/* Simple Realistic Website Body waking up across staggered power tiers */}
            <div className="px-6 sm:px-9 py-9 sm:py-10">
              <div className="max-w-[520px]">
                <h1
                  className="power-early text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] leading-[1.14]"
                  style={{color: 'var(--ink)'}}
                >
                  {mockNav === 'Product' && 'A quiet workspace for finished work.'}
                  {mockNav === 'Pricing' && 'Simple pricing for small teams.'}
                  {mockNav === 'Docs' && 'Everything your team needs to start.'}
                </h1>
                <p
                  className="power-mid mt-3 text-[14.5px] leading-[1.58]"
                  style={{color: 'var(--ink-muted)'}}
                >
                  {mockNav === 'Product' &&
                    'Draft specs, keep decisions readable, and ship updates without managing another noisy feed.'}
                  {mockNav === 'Pricing' &&
                    'One flat monthly rate per workspace with unlimited documents, history, and guest readers.'}
                  {mockNav === 'Docs' &&
                    'Clear guides for setting up your first workspace, importing notes, and sharing read-only links.'}
                </p>

                <div className="power-mid mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMockNav('Docs')}
                    className="focus-ring rounded-[8px] px-4 py-2 text-[13.5px] font-medium cursor-pointer transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--primary-btn-bg)',
                      color: 'var(--primary-btn-ink)',
                    }}
                  >
                    {mockNav === 'Pricing' ? 'Start free trial' : 'Get started'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMockNav(mockNav === 'Product' ? 'Pricing' : 'Product')}
                    className="focus-ring rounded-[8px] px-4 py-2 text-[13.5px] font-medium cursor-pointer transition-colors"
                    style={{
                      color: 'var(--ink)',
                      border: '1px solid var(--row-border)',
                      backgroundColor: 'var(--row-bg)',
                    }}
                  >
                    {mockNav === 'Product' ? 'See pricing' : 'Back to overview'}
                  </button>
                </div>
              </div>

              {/* Three staggered feature columns (mid / late / slowest wake-up waves) */}
              <div
                className="mt-10 pt-8 grid grid-cols-1 sm:grid-cols-3 gap-4"
                style={{borderTop: '1px solid var(--row-border)'}}
              >
                <div
                  className="power-mid rounded-[10px] p-4"
                  style={{
                    backgroundColor: 'var(--row-bg)',
                    border: '1px solid var(--row-border)',
                  }}
                >
                  <h2 className="text-[13.5px] font-semibold" style={{color: 'var(--ink)'}}>
                    Shared notes
                  </h2>
                  <p className="mt-1 text-[12.5px] leading-[1.5]" style={{color: 'var(--ink-muted)'}}>
                    Clean pages with real typography and simple comments.
                  </p>
                </div>

                <div
                  className="power-late rounded-[10px] p-4"
                  style={{
                    backgroundColor: 'var(--row-bg)',
                    border: '1px solid var(--row-border)',
                  }}
                >
                  <h2 className="text-[13.5px] font-semibold" style={{color: 'var(--ink)'}}>
                    Fast search
                  </h2>
                  <p className="mt-1 text-[12.5px] leading-[1.5]" style={{color: 'var(--ink-muted)'}}>
                    Find past specs, links, and decisions in under a second.
                  </p>
                </div>

                <div
                  className="power-slowest rounded-[10px] p-4"
                  style={{
                    backgroundColor: 'var(--row-bg)',
                    border: '1px solid var(--row-border)',
                  }}
                >
                  <h2 className="text-[13.5px] font-semibold" style={{color: 'var(--ink)'}}>
                    Version history
                  </h2>
                  <p className="mt-1 text-[12.5px] leading-[1.5]" style={{color: 'var(--ink-muted)'}}>
                    Review every edit and restore earlier drafts cleanly.
                  </p>
                </div>
              </div>

              {/* Quiet recent changelog rows to ground the mini site */}
              <div className="mt-6 space-y-2">
                <div
                  className="power-late flex items-center justify-between gap-4 rounded-[8px] px-3.5 py-2.5 text-[12.5px]"
                  style={{border: '1px solid var(--row-border)'}}
                >
                  <span className="font-medium truncate" style={{color: 'var(--ink)'}}>
                    Quarterly roadmap template
                  </span>
                  <span className="shrink-0" style={{color: 'var(--ink-subtle)'}}>
                    Updated 2h ago
                  </span>
                </div>
                <div
                  className="power-slowest flex items-center justify-between gap-4 rounded-[8px] px-3.5 py-2.5 text-[12.5px]"
                  style={{border: '1px solid var(--row-border)'}}
                >
                  <span className="font-medium truncate" style={{color: 'var(--ink)'}}>
                    Mobile reader layout improvements
                  </span>
                  <span className="shrink-0" style={{color: 'var(--ink-subtle)'}}>
                    Dec 19
                  </span>
                </div>
              </div>
            </div>

            {/* Quiet footer */}
            <footer
              className="power-slowest flex items-center justify-between px-6 sm:px-9 py-4 text-[12px] rounded-b-[14px]"
              style={{
                borderTop: '1px solid var(--row-border)',
                color: 'var(--ink-subtle)',
              }}
            >
              <span>© 2026 Northline</span>
              <div className="flex items-center gap-4">
                <span>Privacy</span>
                <span>Terms</span>
                <span>Contact</span>
              </div>
            </footer>
          </div>
        )}

        {activeTab === 'time' && (
          <div
            className="studio-card power-early rounded-[14px] overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {/* Quiet scheduling page header */}
            <header
              className="power-fast flex items-center justify-between gap-4 px-5 sm:px-7 h-[58px] rounded-t-[14px]"
              style={{borderBottom: '1px solid var(--row-border)'}}
            >
              <div className="inline-flex items-center gap-2 font-semibold text-[15px] tracking-[-0.02em]" style={{color: 'var(--ink)'}}>
                <span
                  aria-hidden="true"
                  className="w-[18px] h-[18px] rounded-[5px] inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--primary-btn-bg)',
                    color: 'var(--primary-btn-ink)',
                  }}
                >
                  <svg viewBox="0 0 12 12" className="w-[10px] h-[10px]" fill="none">
                    <circle cx="6" cy="6" r="4.2" stroke="currentColor" strokeWidth="1.4" />
                    <path d="M6 3.5V6.2L7.8 7.3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span>Tempo</span>
              </div>
              <span className="text-[12.5px] tabular-nums" style={{color: 'var(--ink-subtle)'}}>
                {bookingDate}, Dec · 30 min
              </span>
            </header>

            <div className="power-mid grid grid-cols-1 sm:grid-cols-[1fr_1.15fr] gap-0">
              {/* Left booking summary column */}
              <div
                className="px-6 sm:px-8 py-7 sm:py-8 sm:border-r"
                style={{borderColor: 'var(--row-border)'}}
              >
                <p className="text-[12.5px] font-medium" style={{color: 'var(--ink-muted)'}}>
                  Hannah Miller
                </p>
                <h1
                  className="mt-1 text-[22px] font-semibold tracking-[-0.025em] leading-tight"
                  style={{color: 'var(--ink)'}}
                >
                  Design review
                </h1>
                <p className="mt-2.5 text-[13.5px] leading-[1.55]" style={{color: 'var(--ink-muted)'}}>
                  Quick 30-minute walkthrough of layouts, open questions, and next milestones.
                </p>

                <div className="mt-6 space-y-2 text-[12.5px]" style={{color: 'var(--ink-muted)'}}>
                  <div className="flex items-center justify-between">
                    <span>Duration</span>
                    <span className="font-medium tabular-nums" style={{color: 'var(--ink)'}}>30 min</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Location</span>
                    <span className="font-medium" style={{color: 'var(--ink)'}}>Video call</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Time zone</span>
                    <span className="font-medium" style={{color: 'var(--ink)'}}>Pacific (PT)</span>
                  </div>
                </div>

                {/* Simple day picker */}
                <div className="mt-7">
                  <p className="text-[12px] font-medium mb-2" style={{color: 'var(--ink-subtle)'}}>
                    Day
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Mon 28', 'Tue 29', 'Wed 30'] as const).map((day) => {
                      const active = bookingDate === day;
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            setBookingDate(day);
                            setBookingDone(false);
                          }}
                          className="focus-ring rounded-[8px] py-2 text-[12.5px] font-medium cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--primary-btn-bg)' : 'var(--row-bg)',
                            color: active ? 'var(--primary-btn-ink)' : 'var(--ink)',
                            border: active ? '1px solid transparent' : '1px solid var(--row-border)',
                          }}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right booking form column featuring PlotClockInput seamlessly inline */}
              <div className="px-6 sm:px-8 py-7 sm:py-8">
                {!bookingDone ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setBookingDone(true);
                    }}
                    className="space-y-5"
                  >
                    <PlotClockInput
                      value={timeValue}
                      onChange={(next) => {
                        setTimeValue(next);
                        setBookingDone(false);
                      }}
                      label="Preferred time"
                      soundEnabled={soundEnabled}
                    />

                    {/* Ordinary available time slots — clicking any triggers the inline PlotClock rewrite */}
                    <div className="flex flex-wrap items-center gap-2 -mt-2">
                      {(['09:30', '11:00', '14:05', '16:30'] as const).map((slot) => {
                        const selected = timeValue === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => {
                              setTimeValue(slot);
                              setBookingDone(false);
                            }}
                            className="focus-ring rounded-[7px] px-2.5 py-1 text-[12px] font-medium tabular-nums cursor-pointer transition-colors"
                            style={{
                              backgroundColor: selected ? 'var(--switcher-bg)' : 'var(--row-bg)',
                              color: selected ? 'var(--ink)' : 'var(--ink-muted)',
                              border: selected ? '1px solid var(--line)' : '1px solid var(--row-border)',
                            }}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>

                    <div>
                      <label
                        htmlFor="booking-name"
                        className="block text-[13px] font-medium mb-1.5"
                        style={{color: 'var(--ink)'}}
                      >
                        Your name
                      </label>
                      <input
                        id="booking-name"
                        type="text"
                        value={bookingName}
                        onChange={(e) => setBookingName(e.target.value)}
                        placeholder="Alex Morgan"
                        className="focus-ring w-full rounded-[9px] px-3.5 py-2.5 text-[14px] transition-colors placeholder:text-[#a1a3ad]"
                        style={{
                          backgroundColor: 'var(--input-bg)',
                          border: '1px solid var(--line)',
                          color: 'var(--ink)',
                        }}
                      />
                    </div>

                    <button
                      type="submit"
                      className="focus-ring w-full rounded-[9px] py-2.5 px-4 text-[14px] font-medium cursor-pointer transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--primary-btn-bg)',
                        color: 'var(--primary-btn-ink)',
                      }}
                    >
                      Confirm booking
                    </button>
                  </form>
                ) : (
                  <div className="h-full flex flex-col items-start justify-center py-6">
                    <div
                      className="w-9 h-9 rounded-full inline-flex items-center justify-center mb-4"
                      style={{
                        backgroundColor: 'var(--primary-btn-bg)',
                        color: 'var(--primary-btn-ink)',
                      }}
                    >
                      <Check className="w-4 h-4" />
                    </div>
                    <h2
                      className="text-[19px] font-semibold tracking-[-0.02em]"
                      style={{color: 'var(--ink)'}}
                    >
                      You’re booked
                    </h2>
                    <p className="mt-1.5 text-[13.5px] leading-[1.55] tabular-nums" style={{color: 'var(--ink-muted)'}}>
                      Design review{bookingName.trim() ? ` for ${bookingName.trim()}` : ''} on {bookingDate}, Dec at {timeValue}.
                    </p>
                    <button
                      type="button"
                      onClick={() => setBookingDone(false)}
                      className="mt-5 text-[12.5px] underline underline-offset-2 cursor-pointer"
                      style={{color: 'var(--ink-subtle)'}}
                    >
                      Change time
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'mute' && (
          <div
            className="studio-card power-early rounded-[14px] overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {/* Quiet team inbox navbar with the minimal AcousticMuteButton integrated on the right */}
            <header
              className="power-fast flex items-center justify-between gap-4 px-5 sm:px-7 h-[58px] rounded-t-[14px]"
              style={{borderBottom: '1px solid var(--row-border)'}}
            >
              <div className="flex items-center gap-6 min-w-0">
                <div
                  className="inline-flex items-center gap-2 font-semibold text-[15px] tracking-[-0.02em] shrink-0"
                  style={{color: 'var(--ink)'}}
                >
                  <span
                    aria-hidden="true"
                    className="w-[18px] h-[18px] rounded-[5px] inline-flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--primary-btn-bg)',
                      color: 'var(--primary-btn-ink)',
                    }}
                  >
                    <svg viewBox="0 0 12 12" className="w-[10px] h-[10px]" fill="none">
                      <path
                        d="M2.5 8.5L5.2 3.2H9.5L6.8 8.5H2.5Z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span>Relay</span>
                </div>

                <nav
                  aria-label="Inbox sections"
                  className="hidden sm:flex items-center gap-5 text-[13px]"
                >
                  <span className="font-semibold" style={{color: 'var(--ink)'}}>
                    Inbox
                  </span>
                  <span style={{color: 'var(--ink-muted)'}}>Mentions</span>
                  <span style={{color: 'var(--ink-muted)'}}>Activity</span>
                </nav>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span
                  className="hidden sm:inline text-[12px]"
                  style={{color: 'var(--ink-subtle)'}}
                >
                  {isMuted ? 'Muted' : 'Active'}
                </span>
                <AcousticMuteButton
                  muted={isMuted}
                  onChange={setIsMuted}
                  pingNonce={pingNonce}
                  unreadCount={notifications.filter((n) => !n.read).length}
                  soundEnabled={soundEnabled}
                />
              </div>
            </header>

            <div className="power-mid px-6 sm:px-8 py-7 sm:py-8">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h1
                    className="text-[20px] font-semibold tracking-[-0.025em] leading-tight"
                    style={{color: 'var(--ink)'}}
                  >
                    Inbox
                  </h1>
                  <p className="mt-1 text-[13.5px]" style={{color: 'var(--ink-muted)'}}>
                    {isMuted
                      ? 'Notifications are silenced until you lift the dome.'
                      : 'Chimes play as new messages arrive.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSendTestPing}
                  className="focus-ring rounded-[8px] px-3.5 py-2 text-[13px] font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--row-bg)',
                    color: 'var(--ink)',
                    border: '1px solid var(--row-border)',
                  }}
                >
                  Send test ping
                </button>
              </div>

              <div className="space-y-2">
                {notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setNotifications((prev) =>
                        prev.map((n) => (n.id === item.id ? {...n, read: true} : n))
                      )
                    }
                    className="w-full text-left flex items-start justify-between gap-4 rounded-[10px] px-4 py-3 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: item.read ? 'transparent' : 'var(--row-bg)',
                      border: '1px solid var(--row-border)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {!item.read && (
                          <span
                            aria-hidden="true"
                            className="w-[6px] h-[6px] rounded-full shrink-0"
                            style={{
                              backgroundColor: item.held ? 'var(--ink-subtle)' : '#e03c14',
                            }}
                          />
                        )}
                        <span className="text-[13.5px] font-medium" style={{color: 'var(--ink)'}}>
                          {item.sender}
                        </span>
                        {item.held && (
                          <span
                            className="text-[11px]"
                            style={{color: 'var(--ink-subtle)'}}
                          >
                            Silenced
                          </span>
                        )}
                      </div>
                      <p
                        className="mt-0.5 text-[13px] truncate"
                        style={{color: 'var(--ink-muted)'}}
                      >
                        {item.message}
                      </p>
                    </div>
                    <span
                      className="text-[12px] tabular-nums shrink-0 pt-0.5"
                      style={{color: 'var(--ink-subtle)'}}
                    >
                      {item.time}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'logout' && (() => {
          const roadCruising = getawayPhase === 'cruise';
          const roadExiting = getawayPhase === 'exit';
          const applyBlur = roadCruising || roadExiting;

          return (
            <div
              className="studio-card power-early relative rounded-[14px] overflow-visible"
              style={{
                backgroundColor: 'var(--card-bg)',
                border: '1px solid var(--card-border)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              {/* Single static directional X-axis blur filter (cached once, zero per-frame kernel cost) */}
              <svg aria-hidden="true" className="absolute w-0 h-0 pointer-events-none">
                <defs>
                  <filter id="harborMotionBlur" x="-20%" y="0%" width="140%" height="100%">
                    <feGaussianBlur in="SourceGraphic" stdDeviation="11 0" />
                  </filter>
                </defs>
              </svg>

              {!signedOut ? (
                <>
                  {/* Clipped car-window viewport holding GPU-composited soft gradient scenery streaks */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[14px] overflow-hidden"
                  >
                    {/* Distant slower wide soft bands (pre-blurred via gradient stops — 0% filter cost) */}
                    <div
                      className="absolute inset-y-0 left-0 w-[200%] flex will-change-transform transition-opacity duration-300"
                      style={{
                        opacity: roadExiting ? 0.56 : roadCruising ? 0.8 : 0,
                        animation: applyBlur
                          ? roadExiting
                            ? 'windowSceneryScroll 360ms linear infinite'
                            : 'windowSceneryScroll 640ms linear infinite'
                          : 'none',
                      }}
                    >
                      <div
                        className="w-1/2 h-full"
                        style={{
                          background:
                            'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--ink) 4%, transparent) 8%, color-mix(in srgb, var(--ink) 10%, transparent) 18%, color-mix(in srgb, var(--ink) 4%, transparent) 28%, transparent 36%, color-mix(in srgb, var(--ink) 3%, transparent) 44%, color-mix(in srgb, var(--ink) 12%, transparent) 58%, color-mix(in srgb, var(--ink) 5%, transparent) 72%, transparent 82%, color-mix(in srgb, var(--ink) 7%, transparent) 91%, transparent 100%)',
                        }}
                      />
                      <div
                        className="w-1/2 h-full"
                        style={{
                          background:
                            'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--ink) 4%, transparent) 8%, color-mix(in srgb, var(--ink) 10%, transparent) 18%, color-mix(in srgb, var(--ink) 4%, transparent) 28%, transparent 36%, color-mix(in srgb, var(--ink) 3%, transparent) 44%, color-mix(in srgb, var(--ink) 12%, transparent) 58%, color-mix(in srgb, var(--ink) 5%, transparent) 72%, transparent 82%, color-mix(in srgb, var(--ink) 7%, transparent) 91%, transparent 100%)',
                        }}
                      />
                    </div>

                    {/* Closer faster feathery light/pillar streaks (pure GPU transform) */}
                    <div
                      className="absolute inset-y-0 left-0 w-[200%] flex will-change-transform transition-opacity duration-250"
                      style={{
                        opacity: roadExiting ? 0.52 : roadCruising ? 0.72 : 0,
                        animation: applyBlur
                          ? roadExiting
                            ? 'windowSceneryScroll 165ms linear infinite'
                            : 'windowSceneryScroll 275ms linear infinite'
                          : 'none',
                      }}
                    >
                      <div
                        className="w-1/2 h-full"
                        style={{
                          background:
                            'linear-gradient(90deg, transparent 0%, transparent 10%, color-mix(in srgb, var(--ink) 11%, transparent) 16%, transparent 23%, transparent 42%, color-mix(in srgb, var(--ink) 9%, transparent) 49%, transparent 56%, transparent 69%, color-mix(in srgb, var(--ink) 13%, transparent) 76%, transparent 84%, transparent 100%)',
                        }}
                      />
                      <div
                        className="w-1/2 h-full"
                        style={{
                          background:
                            'linear-gradient(90deg, transparent 0%, transparent 10%, color-mix(in srgb, var(--ink) 11%, transparent) 16%, transparent 23%, transparent 42%, color-mix(in srgb, var(--ink) 9%, transparent) 49%, transparent 56%, transparent 69%, color-mix(in srgb, var(--ink) 13%, transparent) 76%, transparent 84%, transparent 100%)',
                        }}
                      />
                    </div>
                  </div>

                  {/* Header: logo shoots left out the window while Log out button stays sharp & steady */}
                  <header
                    className="power-fast relative z-20 flex items-center justify-between gap-4 px-5 sm:px-7 h-[58px] overflow-visible"
                    style={{borderBottom: '1px solid var(--row-border)'}}
                  >
                    <div className="flex-1 min-w-0 overflow-hidden pr-4">
                      <div
                        className="inline-flex items-center gap-2 font-semibold text-[15px] tracking-[-0.02em] will-change-transform"
                        style={{
                          color: 'var(--ink)',
                          opacity: applyBlur ? 0 : 1,
                          transform: roadExiting
                            ? 'translateX(-150%)'
                            : roadCruising
                              ? 'translateX(-115%)'
                              : 'translateX(0px)',
                          transition: applyBlur
                            ? 'transform 620ms cubic-bezier(0.45, 0.02, 0.85, 0.45), opacity 360ms ease 260ms'
                            : 'transform 260ms ease, opacity 200ms ease',
                          filter: applyBlur ? 'url(#harborMotionBlur)' : 'none',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="w-[18px] h-[18px] rounded-[5px] inline-flex items-center justify-center"
                          style={{
                            backgroundColor: 'var(--primary-btn-bg)',
                            color: 'var(--primary-btn-ink)',
                          }}
                        >
                          <svg viewBox="0 0 12 12" className="w-[10px] h-[10px]" fill="none">
                            <path
                              d="M2.5 9.2H9.5M3.5 9.2V4.8L6 2.8L8.5 4.8V9.2"
                              stroke="currentColor"
                              strokeWidth="1.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                        <span>Harbor</span>
                      </div>
                    </div>

                    <DoorLogoutButton
                      label="Log out"
                      soundEnabled={soundEnabled}
                      onPhaseChange={setGetawayPhase}
                      onLogout={() => {
                        setGetawayPhase('idle');
                        setSignedOut(true);
                      }}
                    />
                  </header>

                  {/* Harbor workspace body clipped cleanly inside window frame as it rushes past left */}
                  <div className="relative overflow-hidden rounded-b-[14px]">
                    <div
                      className="power-mid px-6 sm:px-8 py-7 sm:py-8 will-change-transform"
                      style={{
                        opacity: applyBlur ? 0 : 1,
                        transform: roadExiting
                          ? 'translateX(-125%)'
                          : roadCruising
                            ? 'translateX(-92%)'
                            : 'translateX(0px)',
                        transition: applyBlur
                          ? 'transform 680ms cubic-bezier(0.42, 0.04, 0.86, 0.42), opacity 380ms ease 280ms'
                          : 'transform 260ms ease, opacity 200ms ease',
                        filter: applyBlur ? 'url(#harborMotionBlur)' : 'none',
                      }}
                    >
                    <div
                      className="flex flex-wrap items-center justify-between gap-4 pb-6"
                      style={{borderBottom: '1px solid var(--row-border)'}}
                    >
                      <div className="flex items-center gap-3.5">
                        <div
                          className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[13px] font-semibold"
                          style={{
                            backgroundColor: 'var(--row-bg)',
                            border: '1px solid var(--row-border)',
                            color: 'var(--ink)',
                          }}
                        >
                          AM
                        </div>
                        <div>
                          <h1
                            className="text-[16px] font-semibold tracking-[-0.02em]"
                            style={{color: 'var(--ink)'}}
                          >
                            Alex Morgan
                          </h1>
                          <p className="text-[13px]" style={{color: 'var(--ink-muted)'}}>
                            alex@harbor.work · Product design
                          </p>
                        </div>
                      </div>
                      <span className="text-[12px]" style={{color: 'var(--ink-subtle)'}}>
                        Signed in on this device
                      </span>
                    </div>

                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div
                        className="rounded-[10px] p-4"
                        style={{
                          backgroundColor: 'var(--row-bg)',
                          border: '1px solid var(--row-border)',
                        }}
                      >
                        <p className="text-[12px]" style={{color: 'var(--ink-subtle)'}}>Active projects</p>
                        <p className="mt-1 text-[20px] font-semibold tabular-nums" style={{color: 'var(--ink)'}}>4</p>
                      </div>
                      <div
                        className="rounded-[10px] p-4"
                        style={{
                          backgroundColor: 'var(--row-bg)',
                          border: '1px solid var(--row-border)',
                        }}
                      >
                        <p className="text-[12px]" style={{color: 'var(--ink-subtle)'}}>Open drafts</p>
                        <p className="mt-1 text-[20px] font-semibold tabular-nums" style={{color: 'var(--ink)'}}>12</p>
                      </div>
                      <div
                        className="rounded-[10px] p-4"
                        style={{
                          backgroundColor: 'var(--row-bg)',
                          border: '1px solid var(--row-border)',
                        }}
                      >
                        <p className="text-[12px]" style={{color: 'var(--ink-subtle)'}}>Session</p>
                        <p className="mt-1 text-[20px] font-semibold" style={{color: 'var(--ink)'}}>Active</p>
                      </div>
                    </div>

                      <div className="mt-6 flex items-center justify-between text-[13px]" style={{color: 'var(--ink-muted)'}}>
                        <span>Last activity</span>
                        <span className="tabular-nums" style={{color: 'var(--ink)'}}>Today, 12:41 PM</span>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="px-8 py-16 flex flex-col items-center text-center animate-[nextPageIn_320ms_cubic-bezier(0.22,1,0.36,1)_forwards]">
                  <h1
                    className="text-[20px] font-semibold tracking-[-0.025em]"
                    style={{color: 'var(--ink)'}}
                  >
                    Signed out
                  </h1>
                  <p className="mt-1.5 text-[13.5px] max-w-[290px]" style={{color: 'var(--ink-muted)'}}>
                    Your session drove off. Sign back in anytime.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      getawayAudio.unlock();
                      getawayAudio.playReturnBeep();
                      setSignedOut(false);
                      setGetawayPhase('idle');
                    }}
                    className="focus-ring mt-6 rounded-[8px] px-4 py-2 text-[13.5px] font-medium cursor-pointer transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--primary-btn-bg)',
                      color: 'var(--primary-btn-ink)',
                    }}
                  >
                    Sign back in
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {activeTab === 'copy' && (
          <div
            className="studio-card power-early rounded-[14px] overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {/* Quiet docs header */}
            <header
              className="power-fast flex items-center justify-between gap-4 px-5 sm:px-7 h-[58px]"
              style={{borderBottom: '1px solid var(--row-border)'}}
            >
              <div
                className="inline-flex items-center gap-2 font-semibold text-[15px] tracking-[-0.02em]"
                style={{color: 'var(--ink)'}}
              >
                <span
                  aria-hidden="true"
                  className="w-[18px] h-[18px] rounded-[5px] inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--primary-btn-bg)',
                    color: 'var(--primary-btn-ink)',
                  }}
                >
                  <svg viewBox="0 0 12 12" className="w-[10px] h-[10px]" fill="none">
                    <path
                      d="M3 3.2H9M3 6H7.2M3 8.8H5.8"
                      stroke="currentColor"
                      strokeWidth="1.45"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <span>Fieldnotes</span>
              </div>

              <div className="flex items-center gap-3 text-[12.5px]" style={{color: 'var(--ink-subtle)'}}>
                <span>API Reference</span>
                <span className="font-mono text-[11px]" style={{color: 'var(--ink-muted)'}}>
                  v2
                </span>
              </div>
            </header>

            <div className="power-mid px-6 sm:px-8 py-7 sm:py-8">
              <h1
                className="text-[19px] font-semibold tracking-[-0.025em]"
                style={{color: 'var(--ink)'}}
              >
                Create a webhook
              </h1>
              <p className="mt-1 text-[13.5px]" style={{color: 'var(--ink-muted)'}}>
                Send a signed payload whenever a note is published.
              </p>

              {/* Inline API endpoint bar with tear-off copy link button */}
              <div
                className="mt-5 h-[42px] pl-3.5 pr-1.5 rounded-[9px] flex items-center justify-between gap-2 overflow-visible"
                style={{
                  backgroundColor: 'var(--row-bg)',
                  border: '1px solid var(--row-border)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0 font-mono text-[12.5px]">
                  <span
                    className="font-semibold text-[11px] tracking-[0.03em] shrink-0"
                    style={{color: '#0f766e'}}
                  >
                    POST
                  </span>
                  <span className="truncate" style={{color: 'var(--ink)'}}>
                    {API_ENDPOINT}
                  </span>
                </div>

                <TearCopyButton
                  value={API_ENDPOINT}
                  icon="link"
                  slipKind="link"
                  ariaLabel="Copy endpoint URL"
                  soundEnabled={soundEnabled}
                />
              </div>

              {/* Code snippet card with language switch & tear-off copy code button */}
              <div
                className="mt-4 rounded-[10px] overflow-visible"
                style={{
                  backgroundColor: 'var(--row-bg)',
                  border: '1px solid var(--row-border)',
                }}
              >
                <div
                  className="h-[40px] pl-3.5 pr-1.5 flex items-center justify-between overflow-visible"
                  style={{borderBottom: '1px solid var(--row-border)'}}
                >
                  <div className="inline-flex items-center gap-3 text-[12px] font-medium">
                    <button
                      type="button"
                      onClick={() => setSnippetLang('curl')}
                      className="cursor-pointer transition-colors"
                      style={{
                        color: snippetLang === 'curl' ? 'var(--ink)' : 'var(--ink-subtle)',
                      }}
                    >
                      cURL
                    </button>
                    <button
                      type="button"
                      onClick={() => setSnippetLang('node')}
                      className="cursor-pointer transition-colors"
                      style={{
                        color: snippetLang === 'node' ? 'var(--ink)' : 'var(--ink-subtle)',
                      }}
                    >
                      Node.js
                    </button>
                  </div>

                  <TearCopyButton
                    value={snippetLang === 'curl' ? CURL_SNIPPET : NODE_SNIPPET}
                    icon="copy"
                    slipKind="code"
                    ariaLabel="Copy code snippet"
                    soundEnabled={soundEnabled}
                  />
                </div>

                <pre
                  className="px-4 py-4 font-mono text-[12.5px] leading-[1.65] overflow-x-auto"
                  style={{color: 'var(--ink)'}}
                >
                  <code>{snippetLang === 'curl' ? CURL_SNIPPET : NODE_SNIPPET}</code>
                </pre>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'open' && (
          <div
            className="studio-card power-early rounded-[14px] overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <header
              className="power-fast flex items-center justify-between gap-4 px-5 sm:px-7 h-[58px]"
              style={{borderBottom: '1px solid var(--row-border)'}}
            >
              <div
                className="inline-flex items-center gap-2 font-semibold text-[15px] tracking-[-0.02em]"
                style={{color: 'var(--ink)'}}
              >
                <span
                  aria-hidden="true"
                  className="w-[18px] h-[18px] rounded-[5px] inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--primary-btn-bg)',
                    color: 'var(--primary-btn-ink)',
                  }}
                >
                  <svg viewBox="0 0 12 12" className="w-[10px] h-[10px]" fill="none">
                    <path
                      d="M3 8.8L8.8 3M8.8 3H4.6M8.8 3V7.2"
                      stroke="currentColor"
                      strokeWidth="1.45"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span>Atlas</span>
              </div>

              <span className="text-[12.5px]" style={{color: 'var(--ink-subtle)'}}>
                Resources
              </span>
            </header>

            <div className="power-mid px-6 sm:px-8 py-7 sm:py-8">
              <h1
                className="text-[19px] font-semibold tracking-[-0.025em]"
                style={{color: 'var(--ink)'}}
              >
                Documents
              </h1>
              <p className="mt-1 text-[13.5px]" style={{color: 'var(--ink-muted)'}}>
                External links that launch right off their own arrow.
              </p>

              <div className="mt-5 flex flex-col gap-2.5 overflow-visible">
                {MOCK_DOCS.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-[10px] px-4 py-3.5 flex items-center justify-between gap-4 overflow-visible"
                    style={{
                      backgroundColor: 'var(--row-bg)',
                      border: '1px solid var(--row-border)',
                    }}
                  >
                    <div className="min-w-0">
                      <div
                        className="text-[13.5px] font-semibold tracking-[-0.01em]"
                        style={{color: 'var(--ink)'}}
                      >
                        {doc.title}
                      </div>
                      <p
                        className="mt-0.5 text-[12.5px] truncate"
                        style={{color: 'var(--ink-muted)'}}
                      >
                        {doc.summary}
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-2 shrink-0 overflow-visible">
                      <span
                        className="text-[11.5px] transition-opacity duration-200 select-none"
                        style={{
                          color: 'var(--ink-subtle)',
                          opacity: openedDocId === doc.id ? 1 : 0,
                        }}
                      >
                        Opened
                      </span>
                      <LaunchTabButton
                        ariaLabel={`Open ${doc.title} in new tab`}
                        soundEnabled={soundEnabled}
                        onLaunchComplete={() => {
                          setOpenedDocId(doc.id);
                          window.setTimeout(() => {
                            setOpenedDocId((curr) => (curr === doc.id ? null : curr));
                          }, 1200);
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'refresh' && (
          <div
            className="studio-card power-early rounded-[14px] overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <header
              className="power-fast relative z-20 flex items-center justify-between gap-4 px-5 sm:px-7 h-[58px] overflow-visible"
              style={{borderBottom: '1px solid var(--row-border)'}}
            >
              <div
                className="inline-flex items-center gap-2 font-semibold text-[15px] tracking-[-0.02em]"
                style={{color: 'var(--ink)'}}
              >
                <span
                  aria-hidden="true"
                  className="w-[18px] h-[18px] rounded-[5px] inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--primary-btn-bg)',
                    color: 'var(--primary-btn-ink)',
                  }}
                >
                  <svg viewBox="0 0 12 12" className="w-[10px] h-[10px]" fill="none">
                    <path
                      d="M2.2 3.2h7.6M2.2 6h5.4M2.2 8.8h6.4"
                      stroke="currentColor"
                      strokeWidth="1.35"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <span>Dispatch</span>
              </div>

              <div className="inline-flex items-center gap-3 overflow-visible">
                <span
                  className="text-[12px] tabular-nums select-none"
                  style={{color: 'var(--ink-subtle)'}}
                >
                  {feedUpdatedLabel}
                </span>
                <PlungerRefreshButton
                  ariaLabel="Refresh feed"
                  soundEnabled={soundEnabled}
                  onRefresh={handleFeedRefresh}
                  onPullChange={(px, caught, phase) => setFeedPull({px, caught, phase})}
                />
              </div>
            </header>

            {/* Visible spring-bay drop for plain clicks — grows generously to 78px, slowing gradually under tension, shaking at catch, then snapping shut */}
            {(() => {
              const isClickBay = feedPull.phase === 'clickPress';
              const isDragPull = feedPull.phase === 'dragging' && feedPull.px > 2;
              const isStraining = feedPull.caught && (isClickBay || isDragPull);
              const bayH = isClickBay ? 78 : isDragPull ? Math.round(feedPull.px * 0.44) : 0;
              const showBayCoil = isClickBay;
              const bayTransition =
                feedPull.phase === 'snap'
                  ? 'height 240ms cubic-bezier(0.2, 1.45, 0.36, 1), opacity 200ms ease'
                  : feedPull.phase === 'cancel'
                    ? 'height 200ms cubic-bezier(0.22, 1.15, 0.36, 1), opacity 170ms ease'
                    : feedPull.phase === 'clickPress'
                      ? 'height 690ms cubic-bezier(0.22, 0.72, 0.3, 1), opacity 140ms ease'
                      : 'none';
              return (
                <div
                  aria-hidden="true"
                  className="relative w-full overflow-hidden flex items-center justify-center"
                  style={{
                    height: `${bayH}px`,
                    backgroundColor: bayH > 0 && (showBayCoil || feedPull.phase === 'snap') ? 'var(--row-bg)' : 'transparent',
                    borderBottom: bayH > 0 && (showBayCoil || feedPull.phase === 'snap') ? '1px solid var(--row-border)' : '1px solid transparent',
                    opacity: bayH > 0 ? 1 : 0,
                    transition: bayTransition,
                  }}
                >
                  {/* Tall 9-turn exposed steel helical coil stretching smoothly from header down to feed */}
                  <svg
                    viewBox="0 0 36 78"
                    preserveAspectRatio="none"
                    className="w-[34px] h-full"
                    fill="none"
                    style={{
                      color: isStraining ? 'var(--ink)' : 'var(--ink-muted)',
                      opacity: showBayCoil || feedPull.phase === 'snap' ? (isStraining ? 0.96 : 0.72) : 0,
                      transition: 'opacity 160ms ease, color 160ms ease',
                      animation: isStraining ? 'springStrainShake 115ms linear infinite' : 'none',
                    }}
                  >
                    {/* End mounting plates */}
                    <line x1="11" y1="1.5" x2="25" y2="1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity="0.6" />
                    <line x1="11" y1="76.5" x2="25" y2="76.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity="0.6" />
                    {/* Central steel guide rod */}
                    <line x1="18" y1="1.5" x2="18" y2="76.5" stroke="currentColor" strokeWidth="1.2" opacity="0.2" vectorEffect="non-scaling-stroke" />
                    {/* 9-turn helical spring */}
                    <path
                      d="M18 1.5 L18 5 L8.5 8.8 L27.5 13 L8.5 17.2 L27.5 21.4 L8.5 25.6 L27.5 29.8 L8.5 34 L27.5 38.2 L8.5 42.4 L27.5 46.6 L8.5 50.8 L27.5 55 L8.5 59.2 L27.5 63.4 L8.5 67.6 L27.5 71 L18 73.5 L18 76.5"
                      stroke="currentColor"
                      strokeWidth="1.55"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                </div>
              );
            })()}

            <div
              className="power-mid px-6 sm:px-8 py-7 sm:py-8"
              style={{
                animation:
                  feedPull.caught && (feedPull.phase === 'clickPress' || feedPull.phase === 'dragging')
                    ? 'springStrainShake 140ms linear infinite'
                    : 'none',
              }}
            >
              <h1
                className="text-[19px] font-semibold tracking-[-0.025em]"
                style={{color: 'var(--ink)'}}
              >
                Briefing
              </h1>
              <p className="mt-1 text-[13.5px]" style={{color: 'var(--ink-muted)'}}>
                Click to refresh, or pull the icon down past the notch.
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                {feedItems.map((story, idx) => (
                  <article
                    key={`${story.id}-${idx === 0 ? feedRefreshNonce : 'stay'}`}
                    className="rounded-[10px] px-4 py-3.5"
                    style={{
                      backgroundColor: 'var(--row-bg)',
                      border: '1px solid var(--row-border)',
                      animation:
                        idx === 0 && feedRefreshNonce > 0
                          ? 'nextPageIn 260ms cubic-bezier(0.22, 1, 0.36, 1) forwards'
                          : 'none',
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className="text-[11px] font-medium tracking-[0.02em] uppercase"
                        style={{color: 'var(--ink-subtle)'}}
                      >
                        {story.section}
                      </span>
                      <span
                        className="text-[11.5px] tabular-nums"
                        style={{color: 'var(--ink-subtle)'}}
                      >
                        {story.age}
                      </span>
                    </div>
                    <h2
                      className="mt-1 text-[14px] font-semibold tracking-[-0.015em]"
                      style={{color: 'var(--ink)'}}
                    >
                      {story.title}
                    </h2>
                    <p
                      className="mt-0.5 text-[12.5px] leading-[1.45]"
                      style={{color: 'var(--ink-muted)'}}
                    >
                      {story.summary}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'revoke' && (
          <div
            className="studio-card power-early rounded-[14px] overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <header
              className="power-fast relative z-20 flex items-center justify-between gap-4 px-5 sm:px-7 h-[58px]"
              style={{borderBottom: '1px solid var(--row-border)'}}
            >
              <div
                className="inline-flex items-center gap-2 font-semibold text-[15px] tracking-[-0.02em]"
                style={{color: 'var(--ink)'}}
              >
                <span
                  aria-hidden="true"
                  className="w-[18px] h-[18px] rounded-[5px] inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--primary-btn-bg)',
                    color: 'var(--primary-btn-ink)',
                  }}
                >
                  <svg viewBox="0 0 12 12" className="w-[10px] h-[10px]" fill="none">
                    <circle cx="4.3" cy="6" r="2.1" stroke="currentColor" strokeWidth="1.3" />
                    <path d="M6.4 6H10M8.6 6v1.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                  </svg>
                </span>
                <span>API Keys</span>
              </div>

              {Object.keys(revokedKeyIds).length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    burnAudio.setEnabled(soundEnabled);
                    burnAudio.playRestore();
                    setRevokedKeyIds({});
                  }}
                  className="focus-ring text-[12px] font-medium cursor-pointer transition-opacity opacity-70 hover:opacity-100"
                  style={{color: 'var(--ink-muted)'}}
                >
                  Restore keys
                </button>
              )}
            </header>

            <div className="p-5 sm:p-7">
              <div className="mb-5">
                <h1
                  className="text-[20px] font-semibold tracking-[-0.025em]"
                  style={{color: 'var(--ink)'}}
                >
                  Active keys
                </h1>
                <p
                  className="mt-1 text-[13.5px]"
                  style={{color: 'var(--ink-muted)'}}
                >
                  Revoked keys burn straight down to ash and cannot be recovered.
                </p>
              </div>

              <div className="space-y-3 overflow-visible">
                {DEMO_API_KEYS.map((item) => (
                  <BurnApiKeyRow
                    key={item.id}
                    label={item.label}
                    maskedKey={item.maskedKey}
                    meta={item.meta}
                    revoked={!!revokedKeyIds[item.id]}
                    soundEnabled={soundEnabled}
                    onRevoke={() =>
                      setRevokedKeyIds((prev) => ({...prev, [item.id]: true}))
                    }
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'login' && (
          <div
            className="studio-card power-early rounded-[14px] overflow-visible"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
              transform: loginBump ? 'translateY(1px)' : 'translateY(0px)',
              transition: 'transform 220ms cubic-bezier(0.33, 1, 0.68, 1)',
            }}
          >
            {loginCompleted ? (
              <div
                className="p-7 text-center"
                style={{animation: 'nextPageIn 280ms cubic-bezier(0.22, 1, 0.36, 1) forwards'}}
              >
                <div
                  className="mx-auto mb-3.5 w-10 h-10 rounded-full inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--row-bg)',
                    border: '1px solid var(--row-border)',
                    color: 'var(--ink)',
                  }}
                >
                  <Check className="w-5 h-5" />
                </div>
                <h1
                  className="text-[20px] font-semibold tracking-[-0.025em]"
                  style={{color: 'var(--ink)'}}
                >
                  Welcome back
                </h1>
                <p
                  className="mt-1.5 text-[13.5px]"
                  style={{color: 'var(--ink-muted)'}}
                >
                  You walked right into your workspace.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setLoginCompleted(false);
                    setLoginNonce((n) => n + 1);
                  }}
                  className="focus-ring mt-5 inline-flex items-center justify-center px-3.5 h-[34px] rounded-[8px] text-[13px] font-medium cursor-pointer transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--row-bg)',
                    border: '1px solid var(--row-border)',
                    color: 'var(--ink)',
                  }}
                >
                  Replay login
                </button>
              </div>
            ) : (
              <div className="p-7 overflow-visible">
                <div className="mb-6">
                  <h1
                    className="text-[22px] font-semibold tracking-[-0.025em]"
                    style={{color: 'var(--ink)'}}
                  >
                    Sign in
                  </h1>
                  <p
                    className="mt-1 text-[13.5px]"
                    style={{color: 'var(--ink-muted)'}}
                  >
                    Enter your workspace credentials to continue.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="strut-email"
                      className="block text-[12.5px] font-medium mb-1.5"
                      style={{color: 'var(--ink)'}}
                    >
                      Email
                    </label>
                    <input
                      id="strut-email"
                      type="email"
                      defaultValue="maya@aperture.studio"
                      className="focus-ring w-full h-[38px] px-3 rounded-[9px] text-[13.5px]"
                      style={{
                        backgroundColor: 'var(--input-bg)',
                        border: '1px solid var(--line)',
                        color: 'var(--ink)',
                      }}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="strut-password"
                      className="block text-[12.5px] font-medium mb-1.5"
                      style={{color: 'var(--ink)'}}
                    >
                      Password
                    </label>
                    <input
                      id="strut-password"
                      type="password"
                      defaultValue="••••••••••••"
                      className="focus-ring w-full h-[38px] px-3 rounded-[9px] text-[13.5px]"
                      style={{
                        backgroundColor: 'var(--input-bg)',
                        border: '1px solid var(--line)',
                        color: 'var(--ink)',
                      }}
                    />
                  </div>

                  <div className="pt-2 overflow-visible">
                    <StrutLoginButton
                      key={loginNonce}
                      soundEnabled={soundEnabled}
                      onJumpLand={() => {
                        setLoginBump(true);
                        window.setTimeout(() => setLoginBump(false), 180);
                      }}
                      onComplete={() => setLoginCompleted(true)}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === '2fa' && (
          <div
            className="studio-card power-early rounded-[14px]"
            style={{
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {twoFaDone ? (
              <div
                className="p-7 text-center"
                style={{animation: 'nextPageIn 280ms cubic-bezier(0.22, 1, 0.36, 1) forwards'}}
              >
                <div
                  className="mx-auto mb-3.5 w-10 h-10 rounded-full inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--row-bg)',
                    border: '1px solid var(--row-border)',
                    color: '#0f766e',
                  }}
                >
                  <Check className="w-5 h-5" />
                </div>
                <h1
                  className="text-[20px] font-semibold tracking-[-0.025em]"
                  style={{color: 'var(--ink)'}}
                >
                  Verified
                </h1>
                <p
                  className="mt-1.5 text-[13.5px]"
                  style={{color: 'var(--ink-muted)'}}
                >
                  Tumblers cleared back to zero. You are signed in.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTwoFaDone(false);
                    setTwoFaStatus('idle');
                    setTwoFaNonce((n) => n + 1);
                  }}
                  className="focus-ring mt-5 inline-flex items-center justify-center px-3.5 h-[34px] rounded-[8px] text-[13px] font-medium cursor-pointer transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--row-bg)',
                    border: '1px solid var(--row-border)',
                    color: 'var(--ink)',
                  }}
                >
                  Replay 2FA
                </button>
              </div>
            ) : (
              <div className="p-7">
                <div className="text-center mb-6">
                  <h1
                    className="text-[22px] font-semibold tracking-[-0.025em]"
                    style={{color: 'var(--ink)'}}
                  >
                    Two-factor code
                  </h1>
                  <p
                    className="mt-1 text-[13.5px]"
                    style={{color: 'var(--ink-muted)'}}
                  >
                    Enter any 6-digit code from your authenticator app.
                  </p>
                </div>

                <ComboCodeInput
                  key={twoFaNonce}
                  ref={comboRef}
                  soundEnabled={soundEnabled}
                  onAccepted={() => setTwoFaStatus('resetting')}
                  onComplete={() => setTwoFaDone(true)}
                />

                <div className="mt-6 flex items-center justify-center h-[28px]">
                  {twoFaStatus === 'resetting' ? (
                    <span
                      className="text-[12px] font-mono tracking-[0.02em]"
                      style={{color: '#0f766e'}}
                    >
                      Resetting lock…
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => comboRef.current?.fillAndVerify('482917')}
                      className="focus-ring text-[12.5px] font-medium cursor-pointer transition-opacity opacity-75 hover:opacity-100"
                      style={{color: 'var(--ink-muted)'}}
                    >
                      Fill demo code (482917)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      </div>

      {/* Shared corner sound toggle */}
      <button
        type="button"
        onClick={handleToggleSound}
        aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
        aria-pressed={soundEnabled}
        className="focus-ring fixed bottom-4 right-4 z-50 p-2 rounded-md cursor-pointer transition-opacity opacity-40 hover:opacity-85"
        style={{color: 'var(--ink)'}}
      >
        {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
      </button>
    </div>
  );
}
