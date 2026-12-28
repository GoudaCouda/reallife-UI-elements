import React, {useEffect, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight, Menu, Volume2, VolumeX, X} from 'lucide-react';
import {
  DEMO_CATEGORIES,
  DEMO_REGISTRY,
  type DemoTab,
  getDemoMeta,
  readHashTab,
} from './demos/registry';
import {LoginDemo} from './demos/LoginDemo';
import {TwoFaDemo} from './demos/TwoFaDemo';
import {RevokeDemo} from './demos/RevokeDemo';
import {BatDemo} from './demos/BatDemo';
import {LegacyShowcase} from './demos/LegacyShowcase';
import {
  playSoundToggleFeedback,
  setAllSoundEnabled,
  unlockAllAudio,
} from './lib/soundController';

export default function App() {
  const [activeTab, setActiveTab] = useState<DemoTab>(() => readHashTab('login'));
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Shared theme & circuit-breaker blackout/generator state
  const [isDark, setIsDark] = useState(false);
  const [powerPhase, setPowerPhase] = useState<'idle' | 'gen' | 'mains'>('idle');
  const [powerNonce, setPowerNonce] = useState(0);
  const powerTimerRef = useRef<number | null>(null);
  const powerDoneRef = useRef<number | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
  }, [isDark]);

  // Keep #tab hash synchronized for shareable deep links & back/forward navigation
  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(readHashTab('login'));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    return () => {
      if (powerTimerRef.current !== null) window.clearTimeout(powerTimerRef.current);
      if (powerDoneRef.current !== null) window.clearTimeout(powerDoneRef.current);
    };
  }, []);

  const selectTab = (id: DemoTab) => {
    setActiveTab(id);
    setDrawerOpen(false);
    if (typeof window !== 'undefined' && window.location.hash !== `#${id}`) {
      window.history.replaceState(null, '', `#${id}`);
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

  const activeMeta = getDemoMeta(activeTab);
  const activeCategory = DEMO_CATEGORIES.find((c) => c.id === activeMeta.category);
  const activeIndex = DEMO_REGISTRY.findIndex((d) => d.id === activeTab);

  const stepDemo = (delta: -1 | 1) => {
    const nextIdx = (activeIndex + delta + DEMO_REGISTRY.length) % DEMO_REGISTRY.length;
    selectTab(DEMO_REGISTRY[nextIdx].id);
  };

  const renderNavContent = () => (
    <nav className="flex flex-col gap-5" aria-label="UI controls">
      {DEMO_CATEGORIES.map((cat) => {
        const items = DEMO_REGISTRY.filter((d) => d.category === cat.id);
        return (
          <div key={cat.id}>
            <div
              className="px-2.5 mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] select-none"
              style={{color: 'var(--ink-subtle)'}}
            >
              {cat.label}
            </div>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = item.id === activeTab;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => selectTab(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className="focus-ring w-full text-left px-2.5 h-[32px] rounded-[7px] text-[13px] font-medium inline-flex items-center justify-between cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--switcher-active)' : 'transparent',
                        color: active ? 'var(--ink)' : 'var(--ink-muted)',
                        boxShadow: active ? 'var(--switcher-active-shadow)' : 'none',
                      }}
                    >
                      <span>{item.label}</span>
                      {active && (
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full"
                          style={{backgroundColor: 'var(--accent)'}}
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const renderSoundPill = (compact = false) => (
    <button
      type="button"
      onClick={handleToggleSound}
      aria-pressed={soundEnabled}
      aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
      className={`focus-ring inline-flex items-center justify-center gap-1.5 rounded-full font-medium cursor-pointer transition-colors ${
        compact ? 'px-2.5 h-[30px] text-[12px]' : 'w-full px-3 h-[34px] text-[12.5px]'
      }`}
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
      <span>{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
    </button>
  );

  const renderActiveDemo = () => {
    switch (activeTab) {
      case 'login':
        return <LoginDemo soundEnabled={soundEnabled} />;
      case '2fa':
        return <TwoFaDemo soundEnabled={soundEnabled} />;
      case 'revoke':
        return <RevokeDemo soundEnabled={soundEnabled} />;
      case 'bat':
        return <BatDemo soundEnabled={soundEnabled} />;
      default:
        return (
          <LegacyShowcase
            activeTab={activeTab}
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
      className={`relative min-h-full flex flex-col lg:flex-row transition-colors duration-200 ${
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

      {/* Desktop Left Sidebar */}
      <aside
        className="hidden lg:flex lg:flex-col lg:w-[236px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen px-4 py-5"
        style={{
          borderRight: '1px solid var(--card-border)',
          backgroundColor: 'var(--page-bg)',
        }}
      >
        <div className="px-2.5 mb-5">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full"
              style={{backgroundColor: 'var(--accent)'}}
            />
            <span className="text-[13.5px] font-semibold tracking-[-0.02em]">
              Real-Life UI
            </span>
          </div>
          <p className="mt-1 text-[11.5px] leading-[1.35]" style={{color: 'var(--ink-subtle)'}}>
            Interactive demo gallery · {DEMO_REGISTRY.length} tactile controls with Foley audio
          </p>
        </div>

        <div className="flex-1 overflow-y-auto pr-1">{renderNavContent()}</div>

        <div className="pt-4 mt-4" style={{borderTop: '1px solid var(--card-border)'}}>
          {renderSoundPill(false)}
        </div>
      </aside>

      {/* Mobile Compact Header + Scrollable Quick Switcher */}
      <div
        className="lg:hidden sticky top-0 z-30"
        style={{
          backgroundColor: 'var(--page-bg)',
          borderBottom: '1px solid var(--card-border)',
        }}
      >
        <header className="flex items-center justify-between gap-3 px-4 h-[48px]">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open controls menu"
            className="focus-ring inline-flex items-center gap-2 px-2.5 h-[30px] rounded-[7px] text-[12.5px] font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--switcher-bg)',
              color: 'var(--ink)',
            }}
          >
            <Menu className="w-3.5 h-3.5" />
            <span>UI Demos ({DEMO_REGISTRY.length})</span>
          </button>

          {renderSoundPill(true)}
        </header>

        <div className="flex items-center gap-1.5 overflow-x-auto px-4 pb-2.5 no-scrollbar">
          {DEMO_REGISTRY.map((item) => {
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className="focus-ring shrink-0 px-2.5 h-[26px] rounded-full text-[12px] font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--switcher-active)' : 'var(--switcher-bg)',
                  color: active ? 'var(--ink)' : 'var(--ink-muted)',
                  boxShadow: active ? 'var(--switcher-active-shadow)' : 'none',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/35"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div
            className="relative z-10 w-[264px] max-w-[82vw] h-full flex flex-col px-4 py-4 shadow-xl"
            style={{
              backgroundColor: 'var(--card-bg)',
              borderRight: '1px solid var(--card-border)',
            }}
          >
            <div className="flex items-center justify-between px-2.5 mb-5">
              <div className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full"
                  style={{backgroundColor: 'var(--accent)'}}
                />
                <span className="text-[14px] font-semibold tracking-[-0.02em]">
                  Real-Life UI
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="focus-ring p-1.5 rounded-[7px] cursor-pointer"
                style={{color: 'var(--ink-muted)'}}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderNavContent()}</div>
          </div>
        </div>
      )}

      {/* Centered Demo Stage with unmistakable showcase header + quick Prev/Next */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-8 sm:py-10 overflow-visible">
        <div
          className={`w-full overflow-visible ${
            activeMeta.wide ? 'max-w-[780px]' : 'max-w-[460px]'
          }`}
        >
          {/* Compact showcase bar so visitors immediately see this is a browsable UI demo */}
          <div
            className="mb-4 pb-3 flex items-center justify-between gap-3"
            style={{borderBottom: '1px solid var(--card-border)'}}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className="text-[10.5px] font-semibold uppercase tracking-[0.06em]"
                  style={{color: 'var(--ink-subtle)'}}
                >
                  {activeCategory?.label ?? 'Control'}
                </span>
                <span
                  className="text-[11px] font-mono tabular-nums"
                  style={{color: 'var(--ink-subtle)'}}
                >
                  {activeIndex + 1} / {DEMO_REGISTRY.length}
                </span>
              </div>
              <p
                className="mt-0.5 text-[12.5px] truncate"
                style={{color: 'var(--ink-muted)'}}
              >
                <span className="font-semibold" style={{color: 'var(--ink)'}}>
                  {activeMeta.label}
                </span>
                {' — '}
                {activeMeta.hint}
              </p>
            </div>

            <div className="shrink-0 inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepDemo(-1)}
                aria-label="Previous control"
                className="focus-ring w-[28px] h-[28px] rounded-[7px] inline-flex items-center justify-center cursor-pointer transition-colors hover:opacity-100 opacity-75"
                style={{
                  backgroundColor: 'var(--switcher-bg)',
                  color: 'var(--ink)',
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepDemo(1)}
                aria-label="Next control"
                className="focus-ring w-[28px] h-[28px] rounded-[7px] inline-flex items-center justify-center cursor-pointer transition-colors hover:opacity-100 opacity-75"
                style={{
                  backgroundColor: 'var(--switcher-bg)',
                  color: 'var(--ink)',
                }}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {renderActiveDemo()}
        </div>
      </main>
    </div>
  );
}
