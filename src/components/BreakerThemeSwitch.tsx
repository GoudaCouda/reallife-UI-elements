import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Moon, Sun} from 'lucide-react';
import {breakerAudio} from '../lib/breakerAudio';

export interface BreakerThemeSwitchProps {
  /** Whether dark mode (knife switch thrown RIGHT) is currently active. */
  isDark: boolean;
  /** Fired right as the switch clears dead center and snaps to the opposite side. */
  onChange: (nextIsDark: boolean) => void;
  /** Toggle synthesized electrical WebAudio feedback. */
  soundEnabled?: boolean;
  className?: string;
}

const DRAG_FULL_PX = 64;
const TRIP_THRESHOLD = 0.62;

/**
 * Nonlinear horizontal leverage curve:
 * unseats easily, visibly slows while lifting heavily over center (0.25 -> 0.80),
 * then snaps sharply across to the opposite side.
 */
function mapHeavyDrag(raw: number): number {
  const c = Math.max(0, Math.min(1, raw));
  if (c < 0.25) {
    return (c / 0.25) * 0.28;
  }
  if (c < 0.8) {
    const t = (c - 0.25) / 0.55;
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    return 0.28 + eased * 0.31;
  }
  const t = (c - 0.8) / 0.2;
  return 0.59 + t * 0.41;
}

/**
 * Heavy 3-stage rAF throw curve:
 * 0–65ms: clean unseat
 * 65–245ms: slower, labored lift through center
 * 245–315ms: crisp over-center snap to the opposite side
 */
function evalHeavyThrow(elapsedMs: number): number {
  const TOTAL = 315;
  const p = Math.max(0, Math.min(1, elapsedMs / TOTAL));
  if (p < 0.22) {
    const t = p / 0.22;
    return 0.28 * (1 - Math.pow(1 - t, 2));
  }
  if (p < 0.78) {
    const t = (p - 0.22) / 0.56;
    return 0.28 + 0.32 * (0.35 * t + 0.65 * Math.pow(t, 1.55));
  }
  const t = (p - 0.78) / 0.22;
  return 0.6 + 0.4 * Math.pow(t, 0.55);
}

/**
 * Slim Contained Horizontal Knife-Switch Dark Mode Toggle.
 * Compact 48×22 recessed housing with zero extra side contact dots/blocks so the
 * sculpted twin-blade fork-yoke handle sits cleanly with generous margin and never clips.
 */
export const BreakerThemeSwitch: React.FC<BreakerThemeSwitchProps> = ({
  isDark,
  onChange,
  soundEnabled = true,
  className = '',
}) => {
  // pos: 0 = LEFT (Light), 1 = RIGHT (Dark)
  const [pos, setPos] = useState(isDark ? 1 : 0);
  const [dragging, setDragging] = useState(false);
  const [zapFrame, setZapFrame] = useState<0 | 1 | 2 | 3>(0);
  const [zapSide, setZapSide] = useState<'left' | 'right'>('right');
  const [zapWarm, setZapWarm] = useState(false);
  const [recoilX, setRecoilX] = useState(0);

  const posRef = useRef(isDark ? 1 : 0);
  const dragStartXRef = useRef(0);
  const dragOriginRef = useRef<0 | 1>(isDark ? 1 : 0);
  const movedDistRef = useRef(0);
  const lastStepRef = useRef(0);
  const isAnimatingRef = useRef(false);
  const trippedInDragRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    breakerAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  useEffect(() => {
    if (!dragging && !isAnimatingRef.current) {
      const target = isDark ? 1 : 0;
      posRef.current = target;
      setPos(target);
    }
  }, [isDark, dragging]);

  const triggerZap = useCallback((side: 'left' | 'right', warm: boolean) => {
    setZapSide(side);
    setZapWarm(warm);
    setZapFrame(1);
    const t1 = window.setTimeout(() => setZapFrame(2), 42);
    const t2 = window.setTimeout(() => setZapFrame(3), 88);
    const t3 = window.setTimeout(() => setZapFrame(0), 148);
    timersRef.current.push(t1, t2, t3);
  }, []);

  const fireTrip = useCallback(
    (targetPos: 0 | 1) => {
      const nextIsDark = targetPos === 1;
      isAnimatingRef.current = true;
      posRef.current = targetPos;
      setPos(targetPos);
      setRecoilX(targetPos === 1 ? 1.6 : -1.6);
      triggerZap(targetPos === 1 ? 'right' : 'left', nextIsDark);

      if (nextIsDark) {
        breakerAudio.playPowerCutAndGenerator();
      } else {
        breakerAudio.playPowerUp();
      }

      onChangeRef.current(nextIsDark);

      const t1 = window.setTimeout(() => setRecoilX(0), 120);
      const t2 = window.setTimeout(() => {
        isAnimatingRef.current = false;
      }, 220);
      timersRef.current.push(t1, t2);
    },
    [triggerZap]
  );

  const runWeightedThrow = useCallback(
    (origin: 0 | 1, target: 0 | 1) => {
      if (isAnimatingRef.current) return;
      clearTimers();
      isAnimatingRef.current = true;
      let playedGrab = false;
      let playedBreakZap = false;
      let playedStrain = false;
      let fired = false;
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = evalHeavyThrow(elapsed);
        const nextPos = origin === 0 ? progress : 1 - progress;
        posRef.current = nextPos;
        setPos(nextPos);

        if (!playedGrab && progress >= 0.14) {
          playedGrab = true;
          breakerAudio.playLeverRatchet(0.35);
        }
        if (!playedBreakZap && progress >= 0.18) {
          playedBreakZap = true;
          triggerZap(origin === 0 ? 'left' : 'right', target === 1);
        }
        if (!playedStrain && progress >= 0.42) {
          playedStrain = true;
          breakerAudio.playDetentStrain();
        }

        if (elapsed >= 315) {
          rafRef.current = null;
          if (!fired) {
            fired = true;
            fireTrip(target);
          }
          return;
        }
        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    },
    [clearTimers, fireTrip, triggerZap]
  );

  const handleClickToggle = useCallback(() => {
    if (isAnimatingRef.current) return;
    breakerAudio.unlock();
    const origin: 0 | 1 = posRef.current >= 0.5 ? 1 : 0;
    const target: 0 | 1 = origin === 0 ? 1 : 0;
    runWeightedThrow(origin, target);
  }, [runWeightedThrow]);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isAnimatingRef.current) return;
    breakerAudio.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartXRef.current = e.clientX;
    dragOriginRef.current = posRef.current >= 0.5 ? 1 : 0;
    movedDistRef.current = 0;
    lastStepRef.current = 0;
    trippedInDragRef.current = false;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging || trippedInDragRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    movedDistRef.current = Math.max(movedDistRef.current, Math.abs(dx));

    const dir = dragOriginRef.current === 0 ? 1 : -1;
    const raw = (dx * dir) / DRAG_FULL_PX;
    const weighted = mapHeavyDrag(raw);

    const nextPos = dragOriginRef.current === 0 ? weighted : 1 - weighted;
    posRef.current = nextPos;
    setPos(nextPos);

    if (weighted >= 0.18 && lastStepRef.current < 1) {
      lastStepRef.current = 1;
      breakerAudio.playLeverRatchet(0.4);
      triggerZap(dragOriginRef.current === 0 ? 'left' : 'right', dragOriginRef.current === 0);
    } else if (weighted >= 0.42 && lastStepRef.current < 2) {
      lastStepRef.current = 2;
      breakerAudio.playDetentStrain();
    }

    if (weighted >= TRIP_THRESHOLD) {
      trippedInDragRef.current = true;
      setDragging(false);
      fireTrip(dragOriginRef.current === 0 ? 1 : 0);
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!dragging) return;
    setDragging(false);
    if (trippedInDragRef.current) return;

    if (movedDistRef.current < 5) {
      handleClickToggle();
      return;
    }

    breakerAudio.playRevertClack();
    const origin = dragOriginRef.current;
    setRecoilX(origin === 0 ? -1.1 : 1.1);
    posRef.current = origin;
    setPos(origin);
    const t = window.setTimeout(() => setRecoilX(0), 100);
    timersRef.current.push(t);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClickToggle();
    } else if (e.key === 'ArrowRight' && posRef.current < 0.5) {
      e.preventDefault();
      breakerAudio.unlock();
      runWeightedThrow(0, 1);
    } else if (e.key === 'ArrowLeft' && posRef.current >= 0.5) {
      e.preventDefault();
      breakerAudio.unlock();
      runWeightedThrow(1, 0);
    }
  };

  // Generous inner margin inside viewBox 0 0 48 22 so handle is always fully visible:
  const alpha = pos * Math.PI;
  const reach = -Math.cos(alpha); // -1 (left) -> 0 (center) -> +1 (right)
  const lift = Math.sin(alpha); // 0 (flat) -> 1 (peaked facing viewer)

  const cx = 24;
  const topY = 7.2;
  const botY = 14.8;
  const midY = 11;

  const bladeEndX = cx + reach * 7.6; // 16.4 left / 31.6 right
  const bladeLiftY = -lift * 1.5;
  const yokeTipX = cx + reach * 11.8; // 12.2 left / 35.8 right
  const yokeLiftY = -lift * 2.1;
  const handleEndX = cx + reach * 15.8; // 8.2 left / 39.8 right (6+ px margin on each side!)
  const handleLiftY = -lift * 2.5;

  const tipTopY = topY + bladeLiftY;
  const tipBotY = botY + bladeLiftY;
  const gripW = 3.8 + lift * 1.1;

  // Tiny electric zap arcs directly at the blade contact endpoints
  const zapX = zapSide === 'left' ? 16.2 : 31.8;
  const zd = zapSide === 'left' ? 1 : -1;
  const topZap =
    zapFrame === 1
      ? `M ${zapX - zd * 1.8} ${topY - 2.0} L ${zapX + zd * 0.6} ${topY - 0.4} L ${zapX - zd * 0.9} ${topY + 0.9} L ${zapX + zd * 1.6} ${topY + 2.0}`
      : zapFrame === 2
        ? `M ${zapX - zd * 2.0} ${topY - 0.9} L ${zapX + zd * 0.2} ${topY - 2.2} L ${zapX + zd * 1.2} ${topY + 0.4} L ${zapX + zd * 2.0} ${topY + 1.4}`
        : `M ${zapX - zd * 1.2} ${topY - 2.2} L ${zapX + zd * 1.0} ${topY - 0.5} L ${zapX - zd * 0.4} ${topY + 1.2} L ${zapX + zd * 1.5} ${topY + 2.2}`;
  const botZap =
    zapFrame === 1
      ? `M ${zapX - zd * 1.6} ${botY + 1.9} L ${zapX + zd * 0.6} ${botY + 0.3} L ${zapX - zd * 0.7} ${botY - 0.9} L ${zapX + zd * 1.7} ${botY - 1.9}`
      : zapFrame === 2
        ? `M ${zapX - zd * 1.8} ${botY + 0.7} L ${zapX + zd * 0.3} ${botY + 2.1} L ${zapX + zd * 1.3} ${botY - 0.3} L ${zapX + zd * 2.0} ${botY - 1.3}`
        : `M ${zapX - zd * 1.1} ${botY + 2.0} L ${zapX + zd * 0.9} ${botY + 0.4} L ${zapX - zd * 0.3} ${botY - 1.1} L ${zapX + zd * 1.5} ${botY - 2.1}`;

  const zapColor = zapWarm ? '#f59e0b' : '#38bdf8';

  return (
    <div className={`inline-flex items-center gap-1.5 select-none ${className}`}>
      <button
        type="button"
        onClick={() => {
          if (posRef.current >= 0.5 && !isAnimatingRef.current) {
            breakerAudio.unlock();
            runWeightedThrow(1, 0);
          }
        }}
        aria-label="Switch to light mode"
        tabIndex={-1}
        className="cursor-pointer transition-opacity duration-200 p-0.5"
        style={{
          color: 'var(--ink)',
          opacity: isDark ? 0.25 : 0.68,
        }}
      >
        <Sun className="w-[11.5px] h-[11.5px]" strokeWidth={1.75} />
      </button>

      {/* Slim 48×22 Contained Housing — handle never clips, zero extra side dots */}
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={isDark ? 'Flip switch left for light mode' : 'Flip switch right for dark mode'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="focus-ring relative w-[48px] h-[22px] rounded-[5px] inline-flex items-center justify-center cursor-grab active:cursor-grabbing touch-none overflow-visible"
        style={{
          transform: `translateX(${recoilX}px)`,
          transition: recoilX === 0 ? 'transform 125ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
          background: isDark
            ? 'linear-gradient(180deg, #20232b 0%, #171a20 100%)'
            : 'linear-gradient(180deg, #f1f2f5 0%, #e5e8ee 100%)',
          border: isDark
            ? '1px solid rgba(255,255,255,0.1)'
            : '1px solid rgba(17,17,19,0.11)',
          boxShadow: isDark
            ? 'inset 0 1px 2.5px rgba(0,0,0,0.48), 0 1px 0 rgba(255,255,255,0.05)'
            : 'inset 0 1px 2.5px rgba(17,17,19,0.07), 0 1px 0 rgba(255,255,255,0.85)',
        }}
      >
        <svg
          viewBox="0 0 48 22"
          className="w-[48px] h-[22px] overflow-visible"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="skBlade" gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="16">
              <stop offset="0%" stopColor={isDark ? '#585f6e' : '#3a3e47'} />
              <stop offset="50%" stopColor={isDark ? '#3a3f4a' : '#24272e'} />
              <stop offset="100%" stopColor={isDark ? '#252830' : '#14161a'} />
            </linearGradient>
            <linearGradient id="skGrip" gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="16">
              <stop offset="0%" stopColor={isDark ? '#686e7d' : '#4a4f59'} />
              <stop offset="55%" stopColor={isDark ? '#3f4450' : '#262930'} />
              <stop offset="100%" stopColor={isDark ? '#2a2d36' : '#15171b'} />
            </linearGradient>
            <filter id="skZapGlow" x="-70%" y="-70%" width="240%" height="240%">
              <feGaussianBlur stdDeviation="1" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Clean recessed trough — zero extra side dots/clips */}
          <rect
            x="3"
            y="3"
            width="42"
            height="16"
            rx="3"
            fill={isDark ? '#121419' : '#dfe2e9'}
            opacity="0.82"
          />

          {/* Subtle dynamic shadow cast beneath the moving switch */}
          <g opacity={0.14 + lift * 0.16}>
            <line
              x1={cx}
              y1={topY + 1.2}
              x2={bladeEndX}
              y2={topY + 1.2 + lift * 0.9}
              stroke="#000"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <line
              x1={cx}
              y1={botY + 1.2}
              x2={bladeEndX}
              y2={botY + 1.2 + lift * 0.9}
              stroke="#000"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <line
              x1={yokeTipX}
              y1={midY + 1.3 + lift * 1.1}
              x2={handleEndX}
              y2={midY + 1.3 + lift * 1.2}
              stroke="#000"
              strokeWidth={gripW}
              strokeLinecap="round"
            />
          </g>

          {/* Twin satin-bronze metallic knife blades */}
          <line
            x1={cx}
            y1={topY}
            x2={bladeEndX}
            y2={tipTopY}
            stroke="url(#skBlade)"
            strokeWidth={2.0 + lift * 0.3}
            strokeLinecap="round"
          />
          <line
            x1={cx}
            y1={botY}
            x2={bladeEndX}
            y2={tipBotY}
            stroke="url(#skBlade)"
            strokeWidth={2.0 + lift * 0.3}
            strokeLinecap="round"
          />

          {/* Sculpted angled V-yoke joining blade tips to grip handle */}
          <path
            d={`M ${bladeEndX} ${tipTopY} L ${yokeTipX} ${midY + yokeLiftY} L ${bladeEndX} ${tipBotY}`}
            stroke="url(#skGrip)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Cylindrical grip handle — always clearly visible inside the box */}
          <line
            x1={yokeTipX}
            y1={midY + yokeLiftY}
            x2={handleEndX}
            y2={midY + handleLiftY}
            stroke="url(#skGrip)"
            strokeWidth={gripW}
            strokeLinecap="round"
          />
          {Math.abs(reach) > 0.32 && (
            <>
              <line
                x1={yokeTipX + (handleEndX - yokeTipX) * 0.22}
                y1={midY + yokeLiftY + (handleLiftY - yokeLiftY) * 0.22 - gripW * 0.24}
                x2={handleEndX - (handleEndX - yokeTipX) * 0.14}
                y2={midY + handleLiftY - (handleLiftY - yokeLiftY) * 0.14 - gripW * 0.24}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="0.55"
                strokeLinecap="round"
              />
              <line
                x1={yokeTipX + (handleEndX - yokeTipX) * 0.56}
                y1={midY + yokeLiftY + (handleLiftY - yokeLiftY) * 0.56 - gripW * 0.34}
                x2={yokeTipX + (handleEndX - yokeTipX) * 0.56}
                y2={midY + yokeLiftY + (handleLiftY - yokeLiftY) * 0.56 + gripW * 0.34}
                stroke="rgba(0,0,0,0.32)"
                strokeWidth="0.55"
              />
            </>
          )}

          {/* Crisp central machined pivot pins */}
          <circle
            cx={cx}
            cy={topY}
            r="1.7"
            fill={isDark ? '#3a3f4a' : '#f3f4f7'}
            stroke={isDark ? 'rgba(255,255,255,0.24)' : 'rgba(17,17,19,0.26)'}
            strokeWidth="0.8"
          />
          <circle cx={cx} cy={topY} r="0.55" fill={isDark ? '#a6acb9' : '#656b78'} />
          <circle
            cx={cx}
            cy={botY}
            r="1.7"
            fill={isDark ? '#3a3f4a' : '#f3f4f7'}
            stroke={isDark ? 'rgba(255,255,255,0.24)' : 'rgba(17,17,19,0.26)'}
            strokeWidth="0.8"
          />
          <circle cx={cx} cy={botY} r="0.55" fill={isDark ? '#a6acb9' : '#656b78'} />

          {/* Tiny crisp electric zap arcs right at the blade contact endpoints */}
          {zapFrame > 0 && (
            <g filter="url(#skZapGlow)">
              <circle cx={zapX} cy={topY} r={zapFrame === 2 ? 2.2 : 1.4} fill={zapColor} opacity="0.48" />
              <circle cx={zapX} cy={botY} r={zapFrame === 2 ? 2.2 : 1.4} fill={zapColor} opacity="0.48" />
              <path
                d={topZap}
                stroke={zapColor}
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={topZap}
                stroke="#ffffff"
                strokeWidth="0.55"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={botZap}
                stroke={zapColor}
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={botZap}
                stroke="#ffffff"
                strokeWidth="0.55"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )}
        </svg>
      </button>

      <button
        type="button"
        onClick={() => {
          if (posRef.current < 0.5 && !isAnimatingRef.current) {
            breakerAudio.unlock();
            runWeightedThrow(0, 1);
          }
        }}
        aria-label="Switch to dark mode"
        tabIndex={-1}
        className="cursor-pointer transition-opacity duration-200 p-0.5"
        style={{
          color: 'var(--ink)',
          opacity: isDark ? 0.68 : 0.25,
        }}
      >
        <Moon className="w-[11.5px] h-[11.5px]" strokeWidth={1.75} />
      </button>
    </div>
  );
};
