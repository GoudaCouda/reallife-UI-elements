import React, {useEffect, useRef, useState} from 'react';
import {Volume2, VolumeX} from 'lucide-react';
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

const ROW_TOP = DEMO_CATEGORIES.slice(0, 2); // Auth & Identity | Destructive
const ROW_BOTTOM = DEMO_CATEGORIES.slice(2); // System & Controls | Micro / Everyday

export default function App() {
  const [activeTab, setActiveTab] = useState<DemoTab>(() => readHashTab('login'));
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

  const renderPillRow = (categories: typeof DEMO_CATEGORIES) => (
    <div
      className="inline-flex flex-wrap items-center justify-center gap-y-1 p-[3px] rounded-[11px] max-w-full"
      style={{
        backgroundColor: 'var(--switcher-bg)',
        boxShadow: 'var(--switcher-shadow)',
      }}
    >
      {categories.map((cat, catIdx) => {
        const items = DEMO_REGISTRY.filter((d) => d.category === cat.id);
        return (
          <React.Fragment key={cat.id}>
            {catIdx > 0 && (
              <span
                aria-hidden="true"
                className="hidden sm:inline-block mx-1.5 w-[1px] h-[16px]"
                style={{backgroundColor: 'var(--line)'}}
              />
            )}
            <div className="inline-flex flex-wrap items-center justify-center">
              {items.map((item) => {
                const active = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => selectTab(item.id)}
                    className="focus-ring px-3 h-[28px] rounded-[8px] text-[12.5px] font-medium cursor-pointer transition-all select-none"
                    style={{
                      backgroundColor: active ? 'var(--switcher-active)' : 'transparent',
                      color: active ? 'var(--ink)' : 'var(--ink-muted)',
                      boxShadow: active ? 'var(--switcher-active-shadow)' : 'none',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </React.Fragment>
        );
      })}
    </div>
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

      {/* Quiet top-right Sound pill */}
      <div className="fixed top-3.5 right-3.5 sm:top-4 sm:right-4 z-30">
        <button
          type="button"
          onClick={handleToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          className="focus-ring inline-flex items-center gap-1.5 px-2.5 h-[30px] rounded-full text-[12px] font-medium cursor-pointer transition-colors"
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

      {/* Centered pill-deck switcher + stage */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pt-14 pb-10 overflow-visible">
        <nav
          role="tablist"
          aria-label="UI controls"
          className="mb-7 flex flex-col items-center gap-1.5 max-w-full"
        >
          {renderPillRow(ROW_TOP)}
          {renderPillRow(ROW_BOTTOM)}
        </nav>

        <main
          className={`w-full overflow-visible ${
            activeMeta.wide ? 'max-w-[780px]' : 'max-w-[460px]'
          }`}
        >
          {renderActiveDemo()}

          <p
            className="mt-4 text-center text-[12.5px] select-none"
            style={{color: 'var(--ink-subtle)'}}
          >
            {activeMeta.hint}
          </p>
        </main>
      </div>
    </div>
  );
}
