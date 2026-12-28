import React, {useCallback, useEffect, useRef, useState} from 'react';
import {launchAudio} from '../lib/launchAudio';

export interface LaunchTabButtonProps {
  /** Fired synchronously on click (safe for window.open without popup blockers). */
  onLaunchStart?: () => void;
  /** Fired as the rocket clears its frame. */
  onLaunchComplete?: () => void;
  /** Optional accessible label. */
  ariaLabel?: string;
  /** Toggle synthesized thruster WebAudio Foley. */
  soundEnabled?: boolean;
  className?: string;
}

type LaunchPhase = 'idle' | 'ignite' | 'liftoff' | 'return';

interface PuffConfig {
  id: number;
  x: number;
  y: number;
  size: number;
  dx: number;
  dy: number;
  delay: number;
  duration: number;
  peakOpacity: number;
}

const PAD_PUFFS: PuffConfig[] = [
  {id: 1, x: 10, y: 19, size: 6, dx: -9, dy: 3, delay: 30, duration: 360, peakOpacity: 0.42},
  {id: 2, x: 13, y: 21, size: 7, dx: -2, dy: 9, delay: 75, duration: 380, peakOpacity: 0.38},
  {id: 3, x: 9, y: 17, size: 5.5, dx: -11, dy: 0, delay: 115, duration: 340, peakOpacity: 0.36},
  {id: 4, x: 14, y: 22, size: 6.5, dx: 2, dy: 10, delay: 155, duration: 370, peakOpacity: 0.34},
  {id: 5, x: 11, y: 20, size: 7.5, dx: -7, dy: 8, delay: 200, duration: 390, peakOpacity: 0.4},
];

const TRAIL_PUFFS: PuffConfig[] = [
  {id: 11, x: 15, y: 13, size: 8, dx: -8, dy: 8, delay: 20, duration: 420, peakOpacity: 0.46},
  {id: 12, x: 20, y: 8, size: 7.5, dx: -7, dy: 7, delay: 80, duration: 410, peakOpacity: 0.44},
  {id: 13, x: 26, y: 2, size: 6.8, dx: -6, dy: 6, delay: 140, duration: 390, peakOpacity: 0.4},
  {id: 14, x: 33, y: -5, size: 6.2, dx: -5, dy: 5, delay: 200, duration: 370, peakOpacity: 0.36},
  {id: 15, x: 40, y: -12, size: 5.5, dx: -4.5, dy: 4.5, delay: 255, duration: 350, peakOpacity: 0.3},
  {id: 16, x: 48, y: -20, size: 4.8, dx: -4, dy: 4, delay: 300, duration: 330, peakOpacity: 0.25},
];

/**
 * Universal Monochrome Rocket-Arrow Open-in-New-Tab Button.
 * Stays faithful to the button's exact color (`currentColor`) with true rocket physics (no crossbow pullback):
 * 1. Holds firmly in place on the pad while small swept fins unfold on the arrow shaft,
 *    a monochrome thrust cone flares underneath, the pad gently shakes, and smoke rolls out.
 * 2. Lifts off slowly and accelerates exponentially out along its 45° diagonal, trailing soft smoke puffs.
 * 3. Smoothly fades a fresh ordinary arrow back inside its square frame.
 */
export const LaunchTabButton: React.FC<LaunchTabButtonProps> = ({
  onLaunchStart,
  onLaunchComplete,
  ariaLabel = 'Open in new tab',
  soundEnabled = true,
  className = '',
}) => {
  const [phase, setPhase] = useState<LaunchPhase>('idle');
  const [nonce, setNonce] = useState(0);
  const timersRef = useRef<number[]>([]);
  const onStartRef = useRef(onLaunchStart);
  onStartRef.current = onLaunchStart;
  const onDoneRef = useRef(onLaunchComplete);
  onDoneRef.current = onLaunchComplete;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    launchAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const handleClick = () => {
    if (phase !== 'idle') return;
    clearTimers();
    launchAudio.unlock();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onStartRef.current?.();
      onDoneRef.current?.();
      return;
    }

    onStartRef.current?.();
    launchAudio.playLaunch();
    setNonce((n) => n + 1);
    setPhase('ignite');

    // 1. Hold on the pad under building thrust, then begin slow-to-fast liftoff
    const tLiftoff = window.setTimeout(() => {
      setPhase('liftoff');
    }, 280);

    // 2. Notify host once the rocket clears the square frame
    const tDone = window.setTimeout(() => {
      onDoneRef.current?.();
    }, 560);

    // 3. Softly seat a fresh arrow back inside the tray with a subtle detent click
    const tReturn = window.setTimeout(() => {
      setPhase('return');
    }, 840);

    const tReturnClick = window.setTimeout(() => {
      launchAudio.playReturnClick();
    }, 930);

    // 4. Ready again
    const tIdle = window.setTimeout(() => {
      setPhase('idle');
    }, 1150);

    timersRef.current.push(tLiftoff, tDone, tReturn, tReturnClick, tIdle);
  };

  const isRocket = phase === 'ignite' || phase === 'liftoff';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      className={`focus-ring relative w-[30px] h-[30px] rounded-[7px] inline-flex items-center justify-center cursor-pointer transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07] select-none overflow-visible ${className}`}
      style={{
        color: 'var(--ink-muted)',
        animation:
          phase === 'ignite'
            ? 'launchPadShake 280ms linear forwards'
            : phase === 'liftoff'
              ? 'launchPadAfterShake 160ms ease-out forwards'
              : 'none',
      }}
    >
      {/* Rolling monochrome smoke puffs spreading sideways/down during ignition */}
      {phase === 'ignite' && (
        <span
          key={`pad-smoke-${nonce}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          {PAD_PUFFS.map((p) => (
            <span
              key={p.id}
              className="absolute rounded-full"
              style={{
                left: `${p.x}px`,
                top: `${p.y}px`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                marginLeft: `${-p.size / 2}px`,
                marginTop: `${-p.size / 2}px`,
                backgroundColor: 'currentColor',
                ['--dx' as string]: `${p.dx}px`,
                ['--dy' as string]: `${p.dy}px`,
                ['--peak' as string]: `${p.peakOpacity}`,
                animation: `launchSmokePuff ${p.duration}ms ease-out ${p.delay}ms forwards`,
                opacity: 0,
              }}
            />
          ))}
        </span>
      )}

      {/* Expanding monochrome smoke trail left behind during accelerating ascent */}
      {phase === 'liftoff' && (
        <span
          key={`trail-smoke-${nonce}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          {TRAIL_PUFFS.map((p) => (
            <span
              key={p.id}
              className="absolute rounded-full"
              style={{
                left: `${p.x}px`,
                top: `${p.y}px`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                marginLeft: `${-p.size / 2}px`,
                marginTop: `${-p.size / 2}px`,
                backgroundColor: 'currentColor',
                ['--dx' as string]: `${p.dx}px`,
                ['--dy' as string]: `${p.dy}px`,
                ['--peak' as string]: `${p.peakOpacity}`,
                animation: `launchSmokePuff ${p.duration}ms ease-out ${p.delay}ms forwards`,
                opacity: 0,
              }}
            />
          ))}
        </span>
      )}

      <svg viewBox="0 0 18 18" className="w-[15px] h-[15px] overflow-visible" fill="none">
        {/* Anchored square tray */}
        <path
          d="M10.2 3.5H5.2A1.7 1.7 0 0 0 3.5 5.2v7.6a1.7 1.7 0 0 0 1.7 1.7h7.6a1.7 1.7 0 0 0 1.7-1.7V7.8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            opacity: phase === 'liftoff' ? 0.58 : 1,
            transition: 'opacity 200ms ease',
          }}
        />

        {/* Faint monochrome scorch smudge & puff ring left inside the tray after blast */}
        {(phase === 'liftoff' || phase === 'return') && (
          <g key={`scorch-${nonce}`} aria-hidden="true">
            <circle
              cx="8.6"
              cy="9.4"
              r="3.2"
              fill="currentColor"
              style={{
                opacity: 0,
                animation:
                  phase === 'liftoff'
                    ? 'launchTrayScorch 560ms ease-out forwards'
                    : 'launchTrayScorchFade 240ms ease-out forwards',
              }}
            />
            {phase === 'liftoff' && (
              <circle
                cx="8.6"
                cy="9.4"
                r="2.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.9"
                style={{
                  transformOrigin: '8.6px 9.4px',
                  animation: 'launchTrayRing 420ms ease-out forwards',
                }}
              />
            )}
          </g>
        )}

        {/* The 45° arrow — holds steady on the pad (NO pullback!), unfolds subtle fins, then accelerates exponentially up-right */}
        <g
          key={phase === 'idle' || phase === 'return' ? 'resting' : `rocket-${nonce}`}
          style={{
            transformOrigin: '11.2px 6.8px',
            animation:
              phase === 'liftoff'
                ? 'launchRocketAscent 500ms cubic-bezier(0.58, 0, 0.9, 0.35) forwards'
                : phase === 'return'
                  ? 'launchArrowReturn 270ms cubic-bezier(0.22, 1, 0.36, 1) forwards'
                  : 'none',
          }}
        >
          {/* Tapered monochrome rocket exhaust cone flickering beneath the nozzle */}
          {isRocket && (
            <g transform="translate(8.4 9.6) rotate(45)">
              <g
                style={{
                  transformOrigin: '0px 0px',
                  animation:
                    phase === 'liftoff'
                      ? 'launchFlameLiftoff 480ms ease-out forwards'
                      : 'launchFlameBuild 280ms ease-out forwards',
                }}
              >
                <path
                  d="M-2 0 Q-1.2 4.6 0 7.6 Q1.2 4.6 2 0 Z"
                  fill="currentColor"
                  opacity="0.55"
                />
                <path
                  d="M-1 0 Q-0.6 2.6 0 4.4 Q0.6 2.6 1 0 Z"
                  fill="currentColor"
                  opacity="0.88"
                />
              </g>
            </g>
          )}

          {/* Subtle same-color rocket fins that pop out of the arrow shaft on ignition */}
          {isRocket && (
            <g transform="translate(8.8 9.2) rotate(45)">
              <g
                style={{
                  transformOrigin: '0px 0px',
                  animation: 'launchFinsPop 160ms cubic-bezier(0.2, 1, 0.35, 1) forwards',
                }}
              >
                {/* Left & right swept fins + subtle nozzle cap */}
                <path
                  d="M-1.1 -2.8 L-3.6 0.6 L-1.1 0.1 Z"
                  fill="currentColor"
                />
                <path
                  d="M1.1 -2.8 L3.6 0.6 L1.1 0.1 Z"
                  fill="currentColor"
                />
                <rect
                  x="-1.55"
                  y="-0.2"
                  width="3.1"
                  height="1.2"
                  rx="0.4"
                  fill="currentColor"
                />
              </g>
            </g>
          )}

          {/* Original crisp 45° external-link arrow doubles as rocket nose + body */}
          <path
            d="M9.6 3.5h4.9v4.9M14.3 3.7L8.2 9.8"
            stroke="currentColor"
            strokeWidth={isRocket ? '1.85' : '1.55'}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{transition: 'stroke-width 140ms ease'}}
          />
        </g>
      </svg>

      <style>{`
        @keyframes launchPadShake {
          0%, 100% { transform: translate(0px, 0px); }
          12% { transform: translate(-0.7px, 0.5px); }
          25% { transform: translate(0.7px, -0.45px); }
          38% { transform: translate(-0.8px, 0.65px); }
          50% { transform: translate(0.8px, -0.55px); }
          63% { transform: translate(-0.95px, 0.7px); }
          76% { transform: translate(0.95px, -0.6px); }
          88% { transform: translate(-0.8px, 0.55px); }
        }
        @keyframes launchPadAfterShake {
          0% { transform: translate(-0.5px, 0.5px); }
          40% { transform: translate(0.35px, -0.35px); }
          100% { transform: translate(0px, 0px); }
        }
        /* True rocket ascent: slow heavy liftoff off the pad, then rapidly accelerates away */
        @keyframes launchRocketAscent {
          0% { opacity: 1; transform: translate(0px, 0px) scale(1); }
          24% { opacity: 1; transform: translate(4.5px, -4.5px) scale(1.04); }
          55% { opacity: 1; transform: translate(18px, -18px) scale(0.98); }
          85% { opacity: 0.78; transform: translate(40px, -40px) scale(0.82); }
          100% { opacity: 0; transform: translate(58px, -58px) scale(0.68); }
        }
        @keyframes launchArrowReturn {
          0% { opacity: 0; transform: translate(-2.6px, 2.6px) scale(0.84); }
          62% { opacity: 1; transform: translate(0.45px, -0.45px) scale(1.03); }
          100% { opacity: 1; transform: translate(0px, 0px) scale(1); }
        }
        @keyframes launchTrayScorch {
          0% { opacity: 0.22; }
          35% { opacity: 0.16; }
          100% { opacity: 0.08; }
        }
        @keyframes launchTrayScorchFade {
          0% { opacity: 0.08; }
          100% { opacity: 0; }
        }
        @keyframes launchTrayRing {
          0% { opacity: 0.36; transform: scale(0.75); }
          100% { opacity: 0; transform: scale(2.4); }
        }
        @keyframes launchFinsPop {
          0% { opacity: 0; transform: scale(0.35); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes launchFlameBuild {
          0% { opacity: 0; transform: scale(0.25, 0.2); }
          45% { opacity: 0.85; transform: scale(0.8, 0.78); }
          70% { opacity: 0.65; transform: scale(0.95, 0.65); }
          100% { opacity: 1; transform: scale(1.05, 1.05); }
        }
        @keyframes launchFlameLiftoff {
          0% { opacity: 1; transform: scale(1.05, 1.1); }
          50% { opacity: 0.9; transform: scale(1.15, 1.55); }
          100% { opacity: 0; transform: scale(0.85, 1.75); }
        }
        @keyframes launchSmokePuff {
          0% { opacity: 0; transform: translate(0px, 0px) scale(0.45); }
          20% { opacity: var(--peak); transform: translate(calc(var(--dx) * 0.25), calc(var(--dy) * 0.25)) scale(0.9); }
          100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(1.95); }
        }
      `}</style>
    </button>
  );
};
