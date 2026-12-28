import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Check} from 'lucide-react';
import {strutAudio} from '../lib/strutAudio';

export type StrutLoginPhase = 'idle' | 'confirmed' | 'arms' | 'legs' | 'strut' | 'done';

export interface StrutLoginButtonProps {
  /** Idle button label. Defaults to "Log in". */
  label?: string;
  /** Label shown briefly before strutting off. Defaults to "Signed in". */
  successLabel?: string;
  /** Optional hook fired right when the jump lands (great for a tiny card bump). */
  onJumpLand?: () => void;
  /** Fired right as the strutting button clears the right edge (navigate to next page). */
  onComplete?: () => void;
  /** Toggle synthesized WebAudio Foley. */
  soundEnabled?: boolean;
  /** Disable clicking before animation starts. */
  disabled?: boolean;
  className?: string;
}

/**
 * Strutting Login Button.
 * At rest, looks like a completely ordinary primary "Log in" button.
 * On click (successful login):
 * 1. Brief warm checkmark confirmation ("Signed in").
 * 2. Minimalist monochrome arms & legs pop cleanly out of the button pill.
 * 3. Tilts back with a confident bounce and struts briskly off the right edge
 *    with alternating shoe tap-tock footsteps, handing off to the next page.
 */
export const StrutLoginButton: React.FC<StrutLoginButtonProps> = ({
  label = 'Log in',
  successLabel = 'Signed in',
  onJumpLand,
  onComplete,
  soundEnabled = true,
  disabled = false,
  className = '',
}) => {
  const [phase, setPhase] = useState<StrutLoginPhase>('idle');
  const timersRef = useRef<number[]>([]);
  const onJumpLandRef = useRef(onJumpLand);
  onJumpLandRef.current = onJumpLand;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    strutAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const handleClick = () => {
    if (disabled || phase !== 'idle') return;
    strutAudio.unlock();
    clearTimers();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPhase('done');
      onCompleteRef.current?.();
      return;
    }

    // Beat 1: silent confirmation nod (lets the arms pop hit cleanly first)
    setPhase('confirmed');

    // Beat 2: arms POP out first (quick anticipation wiggle in place)
    const tArms = window.setTimeout(() => {
      strutAudio.playSprout('arms');
      setPhase('arms');
    }, 240);

    // Beat 3: legs POP out second + launch higher into the air then land distinctly
    const tLegs = window.setTimeout(() => {
      strutAudio.playSprout('legs');
      setPhase('legs');
    }, 520);

    const tLand = window.setTimeout(() => {
      onJumpLandRef.current?.();
    }, 840);

    // Beat 4: confident strut off the right edge with synced footsteps
    const tStrut = window.setTimeout(() => {
      setPhase('strut');
      [0, 190, 380, 570, 760].forEach((offset, idx) => {
        const tStep = window.setTimeout(() => {
          strutAudio.playStep(idx);
        }, offset);
        timersRef.current.push(tStep);
      });
    }, 960);

    // Soft exit whoosh right as it clears the frame
    const tExit = window.setTimeout(() => {
      strutAudio.playExit();
    }, 1820);

    // Beat 5: complete & hand off to next page
    const tDone = window.setTimeout(() => {
      setPhase('done');
      onCompleteRef.current?.();
    }, 2020);

    timersRef.current.push(tArms, tLegs, tLand, tStrut, tExit, tDone);
  };

  const showArms = phase === 'arms' || phase === 'legs' || phase === 'strut';
  const showLegs = phase === 'legs' || phase === 'strut';
  const showSuccess = phase === 'legs' || phase === 'strut' || phase === 'done';
  const isStrutting = phase === 'strut';
  const isConfirmed = phase !== 'idle';

  return (
    <div className={`relative w-full h-[42px] overflow-visible ${className}`}>
      <div
        className="relative w-full h-full overflow-visible"
        style={{
          opacity: phase === 'done' ? 0 : 1,
          animation: isStrutting
            ? 'strutMarchOff 1060ms cubic-bezier(0.32, 0, 0.72, 0.35) forwards'
            : 'none',
        }}
      >
        <div
          className="relative w-full h-full overflow-visible"
          style={{
            animation: isStrutting
              ? 'strutBodyBob 380ms ease-in-out infinite'
              : phase === 'arms'
                ? 'strutArmsWiggle 240ms cubic-bezier(0.22, 1.4, 0.36, 1) forwards'
                : phase === 'legs'
                  ? 'strutLegsLaunch 480ms cubic-bezier(0.33, 1, 0.68, 1) forwards'
                  : 'none',
            transformOrigin: '50% 80%',
          }}
        >
          {/* Left & Right swinging minimalist arms (pop out FIRST) */}
          {showArms && (
            <svg
              aria-hidden="true"
              viewBox="0 0 40 36"
              className="pointer-events-none absolute -left-[22px] top-[10px] w-[28px] h-[28px] overflow-visible"
              style={{
                color: 'var(--primary-btn-bg, #111113)',
                transformOrigin: '26px 8px',
                animation: isStrutting
                  ? 'strutArmLeft 380ms ease-in-out infinite'
                  : 'strutLimbPop 220ms cubic-bezier(0.22, 1.5, 0.36, 1) forwards',
              }}
            >
              <path
                d="M26 8 L14 15 L8 22"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="7.5" cy="22.8" r="2.2" fill="currentColor" />
            </svg>
          )}

          {showArms && (
            <svg
              aria-hidden="true"
              viewBox="0 0 40 36"
              className="pointer-events-none absolute -right-[22px] top-[10px] w-[28px] h-[28px] overflow-visible"
              style={{
                color: 'var(--primary-btn-bg, #111113)',
                transformOrigin: '14px 8px',
                animation: isStrutting
                  ? 'strutArmRight 380ms ease-in-out infinite'
                  : 'strutLimbPop 220ms cubic-bezier(0.22, 1.5, 0.36, 1) forwards',
              }}
            >
              <path
                d="M14 8 L26 15 L32 22"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="32.5" cy="22.8" r="2.2" fill="currentColor" />
            </svg>
          )}

          {/* Left & Right strutting minimalist legs with tiny shoes (pop out SECOND) */}
          {showLegs && (
            <svg
              aria-hidden="true"
              viewBox="0 0 120 32"
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 -bottom-[22px] w-[120px] h-[28px] overflow-visible"
              style={{
                color: 'var(--primary-btn-bg, #111113)',
              }}
            >
              {/* Back/left leg */}
              <g
                style={{
                  transformOrigin: '42px 0px',
                  animation: isStrutting
                    ? 'strutLegLeft 380ms ease-in-out infinite'
                    : 'strutLimbPop 220ms cubic-bezier(0.22, 1.5, 0.36, 1) forwards',
                }}
              >
                <path
                  d="M42 0 L42 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                />
                <path
                  d="M40.5 21.5 L50 21.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              </g>

              {/* Front/right leg */}
              <g
                style={{
                  transformOrigin: '78px 0px',
                  animation: isStrutting
                    ? 'strutLegRight 380ms ease-in-out infinite'
                    : 'strutLimbPop 220ms cubic-bezier(0.22, 1.5, 0.36, 1) 45ms forwards',
                }}
              >
                <path
                  d="M78 0 L78 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                />
                <path
                  d="M76.5 21.5 L86 21.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              </g>
            </svg>
          )}

          {/* Main primary Log in button */}
          <button
            type="button"
            onClick={handleClick}
            disabled={disabled || isConfirmed}
            className="focus-ring relative z-10 w-full h-full rounded-[9px] text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer select-none transition-transform active:scale-[0.985] disabled:cursor-default"
            style={{
              backgroundColor: 'var(--primary-btn-bg, #111113)',
              color: 'var(--primary-btn-ink, #ffffff)',
            }}
          >
            {showSuccess ? (
              <>
                <Check className="w-4 h-4 stroke-[2.2]" />
                <span>{successLabel}</span>
              </>
            ) : (
              <span>{label}</span>
            )}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes strutLimbPop {
          0% { opacity: 0; transform: scale(0.35); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes strutArmsWiggle {
          0% { transform: translateY(0px) scale(1, 1); }
          45% { transform: translateY(-2px) scale(1.015, 0.985); }
          100% { transform: translateY(0px) scale(1, 1); }
        }
        @keyframes strutLegsLaunch {
          0% { transform: translateY(0px) scale(1, 1); }
          35% { transform: translateY(-22px) scale(0.99, 1.02); }
          56% { transform: translateY(-21px) scale(0.995, 1.015); }
          84% { transform: translateY(-5px) scale(1.008, 0.992); }
          100% { transform: translateY(-6px) scale(1, 1); }
        }
        @keyframes strutBodyBob {
          0%, 100% { transform: translateY(-6px) rotate(-2.8deg); }
          50% { transform: translateY(-11px) rotate(-1.2deg); }
        }
        @keyframes strutMarchOff {
          0% { transform: translateX(0px); opacity: 1; }
          78% { transform: translateX(390px); opacity: 1; }
          100% { transform: translateX(520px); opacity: 0; }
        }
        @keyframes strutLegLeft {
          0%, 100% { transform: rotate(-28deg); }
          50% { transform: rotate(28deg); }
        }
        @keyframes strutLegRight {
          0%, 100% { transform: rotate(28deg); }
          50% { transform: rotate(-28deg); }
        }
        @keyframes strutArmLeft {
          0%, 100% { transform: rotate(26deg); }
          50% { transform: rotate(-30deg); }
        }
        @keyframes strutArmRight {
          0%, 100% { transform: rotate(-30deg); }
          50% { transform: rotate(26deg); }
        }
      `}</style>
    </div>
  );
};
