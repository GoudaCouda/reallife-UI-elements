import React, {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Volume2, VolumeX} from 'lucide-react';
import {
  DEMO_CATEGORIES,
  DEMO_REGISTRY,
  type DemoTab,
  getDemoMeta,
  readHashTabOrNull,
} from './demos/registry';
import {LoginDemo} from './demos/LoginDemo';
import {TwoFaDemo} from './demos/TwoFaDemo';
import {RevokeDemo} from './demos/RevokeDemo';
import {BatDemo} from './demos/BatDemo';
import {DominoDemo} from './demos/DominoDemo';
import {HeadphoneMuteDemo} from './demos/HeadphoneMuteDemo';
import {LegacyShowcase} from './demos/LegacyShowcase';
import {
  playSoundToggleFeedback,
  setAllSoundEnabled,
  unlockAllAudio,
} from './lib/soundController';

export default function App() {
  const [activeTab, setActiveTab] = useState<DemoTab | null>(() => readHashTabOrNull());
  const [galleryView, setGalleryView] = useState<'mechanical' | 'living'>('mechanical');
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Shared theme & circuit-breaker blackout/generator state
  const [isDark, setIsDark] = useState(false);
  const [powerPhase, setPowerPhase] = useState<'idle' | 'gen' | 'mains'>('idle');
  const [powerNonce, setPowerNonce] = useState(0);
  const powerTimerRef = useRef<number | null>(null);
  const powerDoneRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Keep #tab hash synchronized for shareable deep links & browser back/forward
  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(readHashTabOrNull());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Press Escape on a demo stage to jump right back to the gallery index
  useEffect(() => {
    if (activeTab === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveTab(null);
        if (typeof window !== 'undefined' && window.location.hash) {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab]);

  useEffect(() => {
    return () => {
      if (powerTimerRef.current !== null) window.clearTimeout(powerTimerRef.current);
      if (powerDoneRef.current !== null) window.clearTimeout(powerDoneRef.current);
    };
  }, []);

  const openDemo = (id: DemoTab) => {
    setActiveTab(id);
    if (typeof window !== 'undefined' && window.location.hash !== `#${id}`) {
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  const closeDemo = () => {
    setActiveTab(null);
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleToggleTheme = (nextIsDark: boolean) => {
    if (powerTimerRef.current !== null) window.clearTimeout(powerTimerRef.current);
    if (powerDoneRef.current !== null) window.clearTimeout(powerDoneRef.current);

    setPowerNonce((n) => n + 1);
    setPowerPhase(nextIsDark ? 'gen' : 'mains');

    powerTimerRef.current = window.setTimeout(
      () => setIsDark(nextIsDark),
      nextIsDark ? 110 : 95
    );
    powerDoneRef.current = window.setTimeout(
      () => setPowerPhase('idle'),
      nextIsDark ? 1580 : 1520
    );
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setAllSoundEnabled(next);
    if (next) {
      unlockAllAudio();
      playSoundToggleFeedback();
    }
  };

  const activeMeta = activeTab ? getDemoMeta(activeTab) : null;
  const activeIndex = activeTab ? DEMO_REGISTRY.findIndex((d) => d.id === activeTab) : -1;

  const stepDemo = (delta: -1 | 1) => {
    if (activeIndex < 0) return;
    const nextIdx = (activeIndex + delta + DEMO_REGISTRY.length) % DEMO_REGISTRY.length;
    openDemo(DEMO_REGISTRY[nextIdx].id);
  };

  const renderActiveDemo = (tab: DemoTab) => {
    switch (tab) {
      case 'login':
        return <LoginDemo soundEnabled={soundEnabled} />;
      case '2fa':
        return <TwoFaDemo soundEnabled={soundEnabled} />;
      case 'revoke':
        return <RevokeDemo soundEnabled={soundEnabled} />;
      case 'bat':
        return <BatDemo soundEnabled={soundEnabled} />;
      case 'domino':
        return <DominoDemo soundEnabled={soundEnabled} />;
      case 'headphones':
        return <HeadphoneMuteDemo soundEnabled={soundEnabled} />;
      default:
        return (
          <LegacyShowcase
            activeTab={tab}
            soundEnabled={soundEnabled}
            isDark={isDark}
            powerPhase={powerPhase}
            handleToggleTheme={handleToggleTheme}
          />
        );
    }
  };

  return (
    <div
      className={`relative min-h-full flex flex-col transition-colors duration-200 ${
        powerPhase === 'gen'
          ? 'power-gen-active'
          : powerPhase === 'mains'
            ? 'power-mains-active'
            : ''
      }`}
      style={{backgroundColor: 'var(--page-bg)', color: 'var(--ink)'}}
    >
      {/* Power blackout overlay used by BreakerThemeSwitch */}
      {powerPhase !== 'idle' && (
        <div
          key={`blackout-${powerNonce}`}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40"
          style={{
            backgroundColor: '#050608',
            animation: 'blackoutDrop 760ms ease-out forwards',
          }}
        />
      )}

      {/* Minimal top corners: ← All (only when focused on a control) & Sound pill */}
      <div className="fixed top-4 left-4 right-4 z-30 flex items-center justify-between pointer-events-none">
        <div>
          {activeTab !== null && (
            <button
              type="button"
              onClick={closeDemo}
              className="pointer-events-auto focus-ring inline-flex items-center gap-1.5 px-3 h-[32px] rounded-full text-[12.5px] font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--switcher-active)',
                color: 'var(--ink)',
                border: '1px solid var(--card-border)',
                boxShadow: 'var(--switcher-active-shadow)',
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          className="pointer-events-auto focus-ring inline-flex items-center gap-1.5 px-3 h-[32px] rounded-full text-[12.5px] font-medium cursor-pointer transition-colors"
          style={{
            backgroundColor: soundEnabled ? 'var(--switcher-active)' : 'var(--switcher-bg)',
            color: soundEnabled ? 'var(--ink)' : 'var(--ink-muted)',
            border: '1px solid var(--card-border)',
            boxShadow: soundEnabled ? 'var(--switcher-active-shadow)' : 'none',
          }}
        >
          {soundEnabled ? (
            <Volume2 className="w-3.5 h-3.5" style={{color: 'var(--accent)'}} />
          ) : (
            <VolumeX className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
        </button>
      </div>

      {activeTab === null ? (
        /* Gallery Index View — clean two-tab split: Real-Life UI vs. Living Buttons */
        <main className="flex-1 w-full max-w-[820px] mx-auto px-5 sm:px-8 pt-20 pb-16">
          <header className="mb-9">
            <h1
              className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] leading-[1.15]"
              style={{color: 'var(--ink)'}}
            >
              {galleryView === 'living' ? 'Living Buttons' : 'Real-Life UI'}
            </h1>
            <p
              className="mt-2 text-[14.5px] leading-[1.5] max-w-[48ch]"
              style={{color: 'var(--ink-muted)'}}
            >
              {galleryView === 'living'
                ? 'Character-stylized controls with limbs, attitude, and synthesized Foley audio.'
                : 'Tactile web controls modeled after physical mechanisms, with synthesized Foley audio.'}
            </p>

            {/* Clean two-tab collection switcher */}
            <div
              role="tablist"
              aria-label="Component collection"
              className="mt-6 inline-flex items-center p-[3px] rounded-[10px]"
              style={{
                backgroundColor: 'var(--switcher-bg)',
                boxShadow: 'var(--switcher-shadow)',
              }}
            >
              {(
                [
                  {id: 'mechanical', label: 'Real-Life UI'},
                  {id: 'living', label: 'Living Buttons'},
                ] as const
              ).map((t) => {
                const selected = galleryView === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setGalleryView(t.id)}
                    className="focus-ring px-3.5 h-[30px] rounded-[7px] text-[13px] font-medium cursor-pointer transition-all select-none"
                    style={{
                      backgroundColor: selected ? 'var(--switcher-active)' : 'transparent',
                      color: selected ? 'var(--ink)' : 'var(--ink-muted)',
                      boxShadow: selected ? 'var(--switcher-active-shadow)' : 'none',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </header>

          <div className="space-y-9">
            {DEMO_CATEGORIES.filter((cat) =>
              galleryView === 'living' ? cat.id === 'living' : cat.id !== 'living'
            ).map((cat) => {
              const items = DEMO_REGISTRY.filter((d) => d.category === cat.id);
              return (
                <section key={cat.id}>
                  {galleryView === 'mechanical' && (
                    <h2
                      className="mb-3 text-[11px] font-semibold uppercase tracking-[0.07em]"
                      style={{color: 'var(--ink-subtle)'}}
                    >
                      {cat.label}
                    </h2>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setGalleryView(item.category === 'living' ? 'living' : 'mechanical');
                          openDemo(item.id);
                        }}
                        className="focus-ring group text-left rounded-[12px] px-4 py-3.5 cursor-pointer transition-all hover:-translate-y-[1px]"
                        style={{
                          backgroundColor: 'var(--card-bg)',
                          border: '1px solid var(--card-border)',
                          boxShadow: '0 1px 2px rgba(17, 17, 19, 0.03)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[14px] font-semibold tracking-[-0.015em]"
                            style={{color: 'var(--ink)'}}
                          >
                            {item.label}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-[12px] transition-transform group-hover:translate-x-0.5 opacity-40 group-hover:opacity-80"
                            style={{color: 'var(--ink)'}}
                          >
                            →
                          </span>
                        </div>
                        <p
                          className="mt-0.5 text-[12.5px] leading-[1.4]"
                          style={{color: 'var(--ink-muted)'}}
                        >
                          {item.cue}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </main>
      ) : (
        /* Full-Stage Focus View — zero nav clutter, just the control & its gesture hint */
        <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pt-16 pb-10 overflow-visible">
          <div
            className={`w-full overflow-visible ${
              activeMeta?.wide ? 'max-w-[780px]' : 'max-w-[460px]'
            }`}
          >
            {renderActiveDemo(activeTab)}

            <p
              className="mt-4 text-center text-[12.5px] select-none"
              style={{color: 'var(--ink-subtle)'}}
            >
              {activeMeta?.hint}
            </p>

            {/* Quiet Previous / Next navigation beneath the focused control */}
            <div className="mt-5 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => stepDemo(-1)}
                className="focus-ring inline-flex items-center gap-1.5 px-3 h-[30px] rounded-full text-[12px] font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--switcher-bg)',
                  color: 'var(--ink-muted)',
                  border: '1px solid var(--card-border)',
                }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
              <span
                className="px-1 text-[11.5px] font-mono tabular-nums select-none"
                style={{color: 'var(--ink-subtle)'}}
              >
                {activeIndex + 1} / {DEMO_REGISTRY.length}
              </span>
              <button
                type="button"
                onClick={() => stepDemo(1)}
                className="focus-ring inline-flex items-center gap-1.5 px-3 h-[30px] rounded-full text-[12px] font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--switcher-bg)',
                  color: 'var(--ink-muted)',
                  border: '1px solid var(--card-border)',
                }}
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
