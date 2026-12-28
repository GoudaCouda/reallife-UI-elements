import React, {useCallback, useEffect, useRef, useState} from 'react';
import {plungerAudio} from '../lib/plungerAudio';

export type PlungerPhase = 'idle' | 'dragging' | 'clickPress' | 'snap' | 'cancel';

export interface PlungerRefreshButtonProps {
  /** Fired right as the plunger snaps back up past release to trigger a reload. */
  onRefresh?: () => void;
  /** Reports live drag/click travel so the host feed can visibly ride the spring below the cursor. */
  onPullChange?: (pullPx: number, caught: boolean, phase: PlungerPhase) => void;
  /** Optional accessible label. */
  ariaLabel?: string;
  /** Toggle synthesized ratchet & spring recoil WebAudio Foley. */
  soundEnabled?: boolean;
  className?: string;
}

const MAX_PULL_PX = 50;
const CATCH_RATIO = 0.78;
const RATCHET_STEPS = 4;

/**
 * Spring Pull-Crank / Pinball Plunger Refresh Button.
 * Looks completely ordinary at rest (30×30 monochrome refresh icon button).
 * - Plain click (or Enter/Space): behaves like a crisp spring-loaded refresh button —
 *   depresses cleanly ~14px exposing a flash of the steel coil with one tight click,
 *   then snaps straight back up to spin and reload immediately.
 * - Pulling straight down: extends the full recessed housing channel with a real steel
 *   helical spring, 4 progressive ratchet clicks, catch notch clack, and heavy snap-back recoil.
 */
export const PlungerRefreshButton: React.FC<PlungerRefreshButtonProps> = ({
  onRefresh,
  onPullChange,
  ariaLabel = 'Refresh feed',
  soundEnabled = true,
  className = '',
}) => {
  const [phase, setPhase] = useState<PlungerPhase>('idle');
  const [pullPx, setPullPx] = useState(0);
  const [isCaught, setIsCaught] = useState(false);
  const [spinNonce, setSpinNonce] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);

  const dragStartYRef = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const pullRef = useRef(0);
  const lastStepRef = useRef(0);
  const caughtRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const onPullChangeRef = useRef(onPullChange);
  onPullChangeRef.current = onPullChange;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    plungerAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const setPull = useCallback((px: number) => {
    const clamped = Math.max(0, Math.min(MAX_PULL_PX + 5, px));
    pullRef.current = clamped;
    setPullPx(clamped);

    const ratio = Math.min(1, clamped / MAX_PULL_PX);
    const step = Math.floor(ratio * RATCHET_STEPS);
    if (step > lastStepRef.current) {
      lastStepRef.current = step;
      if (ratio < CATCH_RATIO) {
        plungerAudio.playRatchet(step);
      }
    } else if (step < lastStepRef.current) {
      lastStepRef.current = step;
    }

    if (ratio >= CATCH_RATIO && !caughtRef.current) {
      caughtRef.current = true;
      setIsCaught(true);
      plungerAudio.playCatch();
    } else if (ratio < CATCH_RATIO - 0.1 && caughtRef.current) {
      caughtRef.current = false;
      setIsCaught(false);
    }

    onPullChangeRef.current?.(clamped, caughtRef.current, 'dragging');
  }, []);

  const fireSnapReload = useCallback(() => {
    clearTimers();
    plungerAudio.playSnap();
    setPhase('snap');
    setPullPx(0);
    pullRef.current = 0;
    setIsCaught(false);
    caughtRef.current = false;
    lastStepRef.current = 0;
    onPullChangeRef.current?.(0, false, 'snap');

    const tKick = window.setTimeout(() => {
      setSpinNonce((n) => n + 1);
      setIsSpinning(true);
      onRefreshRef.current?.();
    }, 52);

    const tReset = window.setTimeout(() => {
      setPhase('idle');
      onPullChangeRef.current?.(0, false, 'idle');
    }, 340);

    const tStopSpin = window.setTimeout(() => {
      setIsSpinning(false);
    }, 760);

    timersRef.current.push(tKick, tReset, tStopSpin);
  }, [clearTimers]);

  const fireCancel = useCallback(() => {
    clearTimers();
    if (pullRef.current > 6) {
      plungerAudio.playCancel();
    }
    setPhase('cancel');
    setPullPx(0);
    pullRef.current = 0;
    setIsCaught(false);
    caughtRef.current = false;
    lastStepRef.current = 0;
    onPullChangeRef.current?.(0, false, 'cancel');

    const tReset = window.setTimeout(() => {
      setPhase('idle');
      onPullChangeRef.current?.(0, false, 'idle');
    }, 240);

    timersRef.current.push(tReset);
  }, [clearTimers]);

  const runClickReload = useCallback(() => {
    clearTimers();
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onRefreshRef.current?.();
      return;
    }

    // Keep the button stationary under the cursor while the feed bay below separates
    // generously (78px) with a gradual decelerating pull under rising tension,
    // shakes taut at the catch notch, then snaps shut.
    setPhase('clickPress');
    setPullPx(0);
    pullRef.current = 0;
    plungerAudio.playRatchet(0);
    onPullChangeRef.current?.(78, false, 'clickPress');

    // Progressively wider spacing matches the coil slowing under Hooke's law resistance
    const tTick1 = window.setTimeout(() => plungerAudio.playRatchet(1), 120);
    const tTick2 = window.setTimeout(() => plungerAudio.playRatchet(2), 270);
    const tTick3 = window.setTimeout(() => plungerAudio.playRatchet(3), 460);
    const tCatch = window.setTimeout(() => {
      plungerAudio.playCatch();
      onPullChangeRef.current?.(78, true, 'clickPress');
    }, 680);

    const tSnap = window.setTimeout(() => {
      fireSnapReload();
    }, 860);

    timersRef.current.push(tTick1, tTick2, tTick3, tCatch, tSnap);
  }, [clearTimers, fireSnapReload]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'idle' || e.button !== 0) return;
    plungerAudio.unlock();
    dragStartYRef.current = e.clientY;
    didDragRef.current = false;
    lastStepRef.current = 0;
    caughtRef.current = false;
    setIsCaught(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    setPhase('dragging');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'dragging' || dragStartYRef.current === null) return;
    const rawDelta = Math.max(0, e.clientY - dragStartYRef.current);
    if (rawDelta > 5) {
      didDragRef.current = true;
    }
    // Slight rubber-band resistance near the bottom stop
    const resisted =
      rawDelta <= MAX_PULL_PX
        ? rawDelta
        : MAX_PULL_PX + Math.sqrt(rawDelta - MAX_PULL_PX) * 1.4;
    setPull(resisted);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'dragging') return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStartYRef.current = null;

    if (!didDragRef.current) {
      // Plain click: immediate tactile spring-press refresh
      runClickReload();
      return;
    }

    if (caughtRef.current || pullRef.current >= MAX_PULL_PX * CATCH_RATIO) {
      fireSnapReload();
    } else {
      fireCancel();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === 'Enter' || e.key === ' ') && phase === 'idle') {
      e.preventDefault();
      plungerAudio.unlock();
      runClickReload();
    }
  };

  const ratio = Math.min(1, pullPx / MAX_PULL_PX);
  const channelVisible =
    phase === 'dragging' ||
    ((phase === 'snap' || phase === 'cancel') && pullPx > 0.5);
  const showChannelHeight = pullPx > 1;

  // Draw a clean 7-turn steel helical coil spanning continuously from the fixed upper housing
  // anchor (y = 0) straight down to the moving plunger cap (y = pullPx), keeping 1:1 stroke fidelity.
  const springSpan = Math.max(0, pullPx);
  const coilTopY = 2;
  const coilBottomY = Math.max(coilTopY + 1, springSpan);
  const coilH = coilBottomY - coilTopY;
  const turns = 7;
  const spread = 7.4 - ratio * 1.1; // coil narrows subtly under longitudinal tension
  const springPoints: string[] = [`M 15 0 L 15 ${coilTopY}`];
  for (let i = 0; i < turns; i++) {
    const y0 = coilTopY + (i / turns) * coilH;
    const yMid = coilTopY + ((i + 0.5) / turns) * coilH;
    const y1 = coilTopY + ((i + 1) / turns) * coilH;
    springPoints.push(`L ${(15 - spread).toFixed(2)} ${((y0 + yMid) / 2).toFixed(2)}`);
    springPoints.push(`L ${(15 + spread).toFixed(2)} ${((yMid + y1) / 2).toFixed(2)}`);
  }
  springPoints.push(`L 15 ${coilBottomY}`);
  const springPath = springPoints.join(' ');
  const springSvgH = Math.max(6, Math.ceil(springSpan + 4));

  const transitionCss =
    phase === 'snap'
      ? 'cubic-bezier(0.2, 1.48, 0.36, 1)'
      : phase === 'cancel'
        ? 'cubic-bezier(0.22, 1.15, 0.36, 1)'
        : phase === 'clickPress'
          ? 'cubic-bezier(0.25, 0.9, 0.35, 1)'
          : 'none';
  const transitionDur =
    phase === 'snap'
      ? '230ms'
      : phase === 'cancel'
        ? '190ms'
        : phase === 'clickPress'
          ? '85ms'
          : '0ms';

  const catchLineY = MAX_PULL_PX * CATCH_RATIO;

  return (
    <div className={`relative w-[30px] h-[30px] inline-flex items-center justify-center overflow-visible z-20 ${className}`}>
      {/* Connected recessed plunger channel growing straight down off the button's own frame */}
      {channelVisible && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 w-[30px] rounded-[7px]"
          style={{
            height: `${30 + (showChannelHeight ? pullPx : 0)}px`,
            backgroundColor: 'var(--row-bg)',
            border: '1px solid var(--card-border)',
            boxShadow: pullPx > 2 ? '0 6px 14px rgba(0,0,0,0.08)' : 'none',
            transition: transitionDur !== '0ms' ? `height ${transitionDur} ${transitionCss}, opacity 140ms ease` : 'none',
            opacity: pullPx > 0.5 ? 1 : 0,
          }}
        >
          {/* Side tick marks indicating detent ratchet steps along the channel */}
          <div className="absolute inset-x-0 top-[24px] bottom-[8px] overflow-hidden">
            {[0.25, 0.5, 0.75].map((f) => (
              <span
                key={f}
                className="absolute left-[3px] w-[3px] h-[1px]"
                style={{
                  top: `${f * MAX_PULL_PX * 0.85}px`,
                  backgroundColor: 'currentColor',
                  opacity: ratio >= f ? 0.5 : 0.18,
                  color: 'var(--ink-muted)',
                }}
              />
            ))}
            {/* Slightly bolder catch-point notch tick on both sides */}
            <span
              className="absolute left-[2px] right-[2px] flex items-center justify-between"
              style={{
                top: `${catchLineY * 0.82}px`,
                color: isCaught ? 'var(--ink)' : 'var(--ink-muted)',
              }}
            >
              <span
                className="w-[4px] h-[1.5px] rounded-full transition-opacity duration-100"
                style={{backgroundColor: 'currentColor', opacity: isCaught ? 0.9 : 0.35}}
              />
              <span
                className="w-[4px] h-[1.5px] rounded-full transition-opacity duration-100"
                style={{backgroundColor: 'currentColor', opacity: isCaught ? 0.9 : 0.35}}
              />
            </span>
          </div>

          {/* Helical steel spring spanning from top housing wall straight down to the moving plunger cap */}
          <svg
            viewBox={`0 0 30 ${springSvgH}`}
            className="absolute left-0 top-[2px] w-[30px] overflow-visible"
            style={{
              height: `${springSvgH}px`,
              color: isCaught ? 'var(--ink)' : 'var(--ink-muted)',
              transition: transitionDur !== '0ms' ? `height ${transitionDur} ${transitionCss}` : 'none',
            }}
            fill="none"
          >
            {/* Central guide rod */}
            <line
              x1="15"
              y1="0"
              x2="15"
              y2={coilBottomY}
              stroke="currentColor"
              strokeWidth="1.2"
              opacity="0.22"
            />
            {/* Steel coil — narrows subtly under tension while pulling down */}
            <path
              d={springPath}
              stroke="currentColor"
              strokeWidth="1.45"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={isCaught ? 0.95 : 0.65}
            />
          </svg>
        </div>
      )}

      {/* Draggable refresh plunger handle (pull straight down past the notch to reload) */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={fireCancel}
        onKeyDown={handleKeyDown}
        aria-label={ariaLabel}
        className={`focus-ring relative z-10 w-[30px] h-[30px] rounded-[7px] inline-flex flex-col items-center justify-center select-none touch-none ${
          phase === 'dragging'
            ? 'cursor-grabbing'
            : 'cursor-pointer hover:bg-black/[0.05] dark:hover:bg-white/[0.07]'
        }`}
        style={{
          color: isCaught ? 'var(--ink)' : 'var(--ink-muted)',
          backgroundColor: pullPx > 1 ? 'var(--card-bg)' : undefined,
          border: pullPx > 1 ? `1px solid ${isCaught ? 'var(--ink-muted)' : 'var(--card-border)'}` : '1px solid transparent',
          boxShadow: pullPx > 1 ? '0 2px 6px rgba(0,0,0,0.08)' : 'none',
          transform: `translateY(${pullPx}px) scale(${isCaught ? 0.96 : 1})`,
          transition:
            transitionDur !== '0ms'
              ? `transform ${transitionDur} ${transitionCss}, background-color 120ms ease, border-color 120ms ease, color 120ms ease`
              : 'background-color 120ms ease, border-color 120ms ease, color 120ms ease',
        }}
      >
        {/* Crisp refresh icon — subtly tilts while loaded, spins with momentum on snap release */}
        <svg
          key={isSpinning ? `spin-${spinNonce}` : 'rest'}
          viewBox="0 0 18 18"
          className="w-[15px] h-[15px]"
          fill="none"
          style={{
            transform: isSpinning ? undefined : `rotate(${-ratio * 70}deg)`,
            animation: isSpinning
              ? 'plungerRefreshSpin 680ms cubic-bezier(0.22, 1, 0.36, 1) forwards'
              : 'none',
          }}
        >
          <path
            d="M14.2 9a5.2 5.2 0 1 1-1.45-3.6L14.3 6.9"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14.4 3.5v3.4H11"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Subtle knurled plunger grip line appears at bottom of cap while pulling */}
        {pullPx > 4 && (
          <span
            aria-hidden="true"
            className="absolute bottom-[3px] w-[10px] h-[1.5px] rounded-full"
            style={{
              backgroundColor: 'currentColor',
              opacity: isCaught ? 0.75 : 0.38,
            }}
          />
        )}
      </button>

      <style>{`
        @keyframes plungerRefreshSpin {
          0% { transform: rotate(-60deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
