import React, {useCallback, useEffect, useRef, useState} from 'react';
import {batAudio} from '../lib/batAudio';

export type BatRevokePhase =
  | 'idle'
  | 'holding'
  | 'walkTo'
  | 'windup'
  | 'swing'
  | 'walkBack'
  | 'removed';

export interface BatRevokeRowProps {
  /** Human-readable name for this key (e.g. "Production server"). */
  label: string;
  /** Masked API key string rendered inside the slip. */
  maskedKey: string;
  /** Optional subtle metadata beside the label. */
  meta?: string;
  /** Button label. Defaults to "Revoke". */
  actionLabel?: string;
  /** Controlled removed state; resets smoothly when toggled back to false. */
  removed?: boolean;
  /** Fired once the key is knocked off-screen and the button settles back. */
  onRemove?: () => void;
  /** Toggle synthesized WebAudio Foley. */
  soundEnabled?: boolean;
  className?: string;
}

const HOLD_DURATION_MS = 760;

/**
 * Slugger Revoke Row.
 * At rest, looks like a completely ordinary API key row.
 * Hold the Revoke button:
 * 1. Inner bar fills calmly while tiny arms (+ wooden baseball bat) pop out first,
 *    then legs pop out second. Release early and it tucks right back in safely.
 * 2. At full charge, the button walks briskly right up to the API key slip,
 *    winds the bat way back, and swings with a crisp wooden CRACK — launching
 *    the key spinning straight off the top-left of the screen.
 * 3. Walks casually back into its slot, tucks away its bat, and settles as "Revoked".
 */
export const BatRevokeRow: React.FC<BatRevokeRowProps> = ({
  label,
  maskedKey,
  meta,
  actionLabel = 'Revoke',
  removed = false,
  onRemove,
  soundEnabled = true,
  className = '',
}) => {
  const [phase, setPhase] = useState<BatRevokePhase>(removed ? 'removed' : 'idle');
  const [charge, setCharge] = useState(0); // 0..1 hold progress
  const [walkDistPx, setWalkDistPx] = useState(140);
  const [keyLaunched, setKeyLaunched] = useState(false);
  const [rowBump, setRowBump] = useState(false);

  const rowRef = useRef<HTMLDivElement | null>(null);
  const slipRef = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const leftArmRef = useRef(false);
  const rightArmRef = useRef(false);
  const leftLegRef = useRef(false);
  const rightLegRef = useRef(false);
  const onRemoveRef = useRef(onRemove);
  onRemoveRef.current = onRemove;

  const clearAll = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    batAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    if (!removed && phase === 'removed') {
      clearAll();
      setPhase('idle');
      setCharge(0);
      setKeyLaunched(false);
      setRowBump(false);
    } else if (removed && phase === 'idle') {
      setPhase('removed');
      setKeyLaunched(true);
    }
  }, [removed, phase, clearAll]);

  useEffect(() => {
    return () => clearAll();
  }, [clearAll]);

  const startSwingSequence = useCallback(() => {
    const slipRect = slipRef.current?.getBoundingClientRect();
    const btnRect = btnRef.current?.getBoundingClientRect();
    // Walk distance so the button's left edge stops ~24px right of the key slip
    const measuredGap =
      slipRect && btnRect ? Math.max(24, Math.round(btnRect.left - slipRect.right - 22)) : 140;
    setWalkDistPx(measuredGap);

    const walkMs = Math.round(Math.min(620, Math.max(360, 240 + measuredGap * 1.15)));
    setCharge(0);
    setPhase('walkTo');

    const stepCount = Math.max(2, Math.round(walkMs / 155));
    for (let i = 0; i < stepCount; i++) {
      const tStep = window.setTimeout(() => batAudio.playStep(i), i * Math.round(walkMs / stepCount));
      timersRef.current.push(tStep);
    }

    // Wind up dramatically once standing next to the key
    const tWind = window.setTimeout(() => {
      batAudio.playWindup();
      setPhase('windup');
    }, walkMs);

    // SWING + CRACK (with a slight dramatic pause right at peak coil before firing!)
    const tSwing = window.setTimeout(() => {
      setPhase('swing');
      batAudio.playCrack();
      setKeyLaunched(true);
      setRowBump(true);
      const tUnbump = window.setTimeout(() => setRowBump(false), 180);
      timersRef.current.push(tUnbump);
    }, walkMs + 430);

    // Casually walk back to home slot
    const tBack = window.setTimeout(() => {
      setPhase('walkBack');
      for (let i = 0; i < stepCount; i++) {
        const tStep = window.setTimeout(
          () => batAudio.playStep(i + 1),
          i * Math.round(walkMs / stepCount)
        );
        timersRef.current.push(tStep);
      }
    }, walkMs + 810);

    // Tuck away limbs & finish
    const tDone = window.setTimeout(() => {
      batAudio.playSettle();
      setPhase('removed');
      onRemoveRef.current?.();
    }, walkMs + 810 + walkMs);

    timersRef.current.push(tWind, tSwing, tBack, tDone);
  }, []);

  const handleHoldStart = () => {
    if (phase !== 'idle') return;
    batAudio.unlock();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      batAudio.playCrack();
      setKeyLaunched(true);
      setPhase('removed');
      onRemoveRef.current?.();
      return;
    }

    clearAll();
    leftArmRef.current = false;
    rightArmRef.current = false;
    leftLegRef.current = false;
    rightLegRef.current = false;
    setCharge(0);
    setPhase('holding');

    const startTime = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / HOLD_DURATION_MS);
      setCharge(p);

      // Grow one limb at a time smoothly across the hold
      if (p >= 0.16 && !leftArmRef.current) {
        leftArmRef.current = true;
        batAudio.playSprout('arms');
      }
      if (p >= 0.36 && !rightArmRef.current) {
        rightArmRef.current = true;
        batAudio.playSprout('arms');
      }
      if (p >= 0.56 && !leftLegRef.current) {
        leftLegRef.current = true;
        batAudio.playSprout('legs');
      }
      if (p >= 0.74 && !rightLegRef.current) {
        rightLegRef.current = true;
        batAudio.playSprout('legs');
      }

      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        startSwingSequence();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const handleHoldCancel = () => {
    if (phase !== 'holding') return;
    clearAll();
    setCharge(0);
    setPhase('idle');
  };

  const isHolding = phase === 'holding';
  const isWalking = phase === 'walkTo' || phase === 'walkBack';
  const isRemoved = phase === 'removed';
  const isBusy = phase === 'walkTo' || phase === 'windup' || phase === 'swing' || phase === 'walkBack';

  const showLeftArm = (isHolding && charge >= 0.16) || isBusy;
  const showRightArm = (isHolding && charge >= 0.36) || isBusy;
  const showLeftLeg = (isHolding && charge >= 0.56) || isBusy;
  const showRightLeg = (isHolding && charge >= 0.74) || isBusy;

  const translateX =
    phase === 'walkTo' || phase === 'windup' || phase === 'swing'
      ? -walkDistPx
      : 0;

  const walkDurationMs = Math.round(Math.min(620, Math.max(360, 240 + walkDistPx * 1.15)));

  // Flattened horizontal bat plane with scaleX depth whip through the camera
  const batTransform =
    phase === 'windup'
      ? 'rotate(48deg) translate(5px, -3px) scaleX(0.85)'
      : phase === 'swing'
        ? 'rotate(-108deg) translate(-6px, 4px) scaleX(1.18)'
        : isHolding
          ? `rotate(${(charge * 22).toFixed(1)}deg)`
          : 'rotate(12deg)';

  // Drop rotateX completely; use skewX for athletic hip-to-shoulder coil & drive
  const torsoTwist =
    phase === 'windup'
      ? 'perspective(420px) rotateY(-34deg) skewX(-12deg) translateX(4px)'
      : phase === 'swing'
        ? 'perspective(420px) rotateY(46deg) skewX(14deg) translateX(-7px)'
        : 'perspective(420px) rotateY(0deg) skewX(0deg)';

  // Front (left) leg: lifts and coils on windup, plants firmly forward on swing
  const leftLegTransform =
    phase === 'windup'
      ? 'translate(2px, -4px) rotate(-18deg)'
      : phase === 'swing'
        ? 'translate(-3px, 0px) rotate(12deg)'
        : 'none';

  // Back (right) leg: stays planted on windup, pivots ("squishes the bug") on swing
  const rightLegTransform =
    phase === 'windup'
      ? 'rotate(4deg)'
      : phase === 'swing'
        ? 'translate(-1px, 0px) rotate(-14deg)'
        : 'none';

  return (
    <div
      ref={rowRef}
      className={`relative rounded-[10px] px-4 py-3.5 overflow-visible ${className}`}
      style={{
        backgroundColor: 'var(--row-bg, #f8f8fa)',
        border: '1px solid var(--row-border, rgba(17, 17, 19, 0.07))',
        transform: rowBump ? 'translateX(-4px)' : 'translateX(0px)',
        transition: 'transform 160ms cubic-bezier(0.22, 1.4, 0.36, 1)',
      }}
    >
      <div className="flex items-center justify-between gap-4 overflow-visible">
        <div className="min-w-0 flex-1 overflow-visible">
          <div className="flex items-center gap-2.5">
            <span
              className={`text-[13.5px] font-semibold tracking-[-0.015em] transition-colors duration-300 ${
                isRemoved ? 'line-through' : ''
              }`}
              style={{
                color: isRemoved ? 'var(--ink-subtle, #8c8e96)' : 'var(--ink, #111113)',
              }}
            >
              {label}
            </span>
            {meta && !isRemoved && (
              <span
                className="text-[11.5px] truncate"
                style={{color: 'var(--ink-subtle, #8c8e96)'}}
              >
                {meta}
              </span>
            )}
          </div>

          <div className="relative mt-1.5 h-[28px] overflow-visible">
            {/* Deadpan revoked status fading in after the key flies off-screen */}
            <div
              className={`absolute inset-0 flex items-center text-[12px] font-mono tracking-[0.01em] transition-opacity duration-500 select-none ${
                isRemoved ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
              style={{color: 'var(--ink-subtle, #8c8e96)'}}
              aria-hidden={!isRemoved}
            >
              Deleted
            </div>

            {/* Key slip that gets whacked spinning off the top-left of the screen */}
            {!isRemoved && (
              <div
                ref={slipRef}
                className="relative z-10 inline-flex items-center h-full px-2.5 rounded-[6px] font-mono text-[12px] tracking-[0.02em] select-none max-w-full"
                style={{
                  backgroundColor: 'var(--card-bg, #ffffff)',
                  border: '1px solid var(--card-border, rgba(17, 17, 19, 0.08))',
                  color: 'var(--ink, #111113)',
                  transformOrigin: 'center center',
                  animation: keyLaunched
                    ? 'batKeyHomeRun 680ms cubic-bezier(0.22, 0.05, 0.45, 0.95) forwards'
                    : 'none',
                }}
              >
                <span className="truncate">{maskedKey}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right static button hit box; inner character walks over & swings */}
        <div className="relative shrink-0 overflow-visible">
          {isRemoved ? (
            <span
              className="inline-flex items-center px-2.5 h-[30px] rounded-[7px] text-[12px] font-medium select-none"
              style={{
                color: 'var(--ink-subtle, #8c8e96)',
                border: '1px solid transparent',
              }}
            >
              Revoked
            </span>
          ) : (
            <button
              ref={btnRef}
              type="button"
              onPointerDown={handleHoldStart}
              onPointerUp={handleHoldCancel}
              onPointerLeave={handleHoldCancel}
              onPointerCancel={handleHoldCancel}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                  e.preventDefault();
                  handleHoldStart();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  handleHoldCancel();
                }
              }}
              disabled={isBusy}
              aria-label={`Hold to ${actionLabel.toLowerCase()} ${label} API key`}
              className="focus-ring relative z-20 inline-flex items-center justify-center h-[30px] rounded-[7px] cursor-pointer select-none disabled:cursor-default touch-none bg-transparent border-0 p-0 overflow-visible"
            >
              {/* Walking translation container */}
              <span
                className="relative inline-flex items-center justify-center h-full overflow-visible pointer-events-none"
                style={{
                  transform: `translateX(${translateX}px)`,
                  transition: isWalking
                    ? `transform ${walkDurationMs}ms cubic-bezier(0.32, 0, 0.25, 1)`
                    : 'none',
                }}
              >
                {/* LEGS MOVED OUTSIDE torsoTwist: planted underneath while torso twists independently */}
                {(showLeftLeg || showRightLeg) && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 48 22"
                    className="pointer-events-none absolute left-1/2 -translate-x-1/2 -bottom-[14px] w-[48px] h-[18px] overflow-visible"
                    style={{color: 'var(--ink, #111113)'}}
                  >
                    {showLeftLeg && (
                      <g
                        style={{
                          transformOrigin: '16px 0px',
                          transform: isWalking || isHolding ? undefined : leftLegTransform,
                          transition:
                            phase === 'windup'
                              ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                              : phase === 'swing'
                                ? 'transform 75ms cubic-bezier(0.12, 0.95, 0.22, 1)'
                                : 'transform 180ms ease-out',
                          animation: isWalking
                            ? 'batLegLeft 310ms ease-in-out infinite'
                            : isHolding
                              ? 'batLegStretch 230ms cubic-bezier(0.22, 1.32, 0.36, 1) forwards'
                              : 'none',
                        }}
                      >
                        <line x1="16" y1="0" x2="16" y2="12" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" />
                        <line x1="11.5" y1="13" x2="17" y2="13" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" />
                      </g>
                    )}
                    {showRightLeg && (
                      <g
                        style={{
                          transformOrigin: '32px 0px',
                          transform: isWalking || isHolding ? undefined : rightLegTransform,
                          transition:
                            phase === 'windup'
                              ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                              : phase === 'swing'
                                ? 'transform 85ms cubic-bezier(0.12, 0.95, 0.22, 1)'
                                : 'transform 180ms ease-out',
                          animation: isWalking
                            ? 'batLegRight 310ms ease-in-out infinite'
                            : isHolding
                              ? 'batLegStretch 230ms cubic-bezier(0.22, 1.32, 0.36, 1) forwards'
                              : 'none',
                        }}
                      >
                        <line x1="32" y1="0" x2="32" y2="12" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" />
                        <line x1="27.5" y1="13" x2="33" y2="13" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" />
                      </g>
                    )}
                  </svg>
                )}

                {/* Upper body / torso wrapper twists at the hips while legs stay planted */}
                <span
                  className="relative inline-flex items-center justify-center h-full overflow-visible"
                  style={{
                    transformStyle: 'preserve-3d',
                    transformOrigin: '55% 85%',
                    transform: torsoTwist,
                    transition:
                      phase === 'windup'
                        ? 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)'
                        : phase === 'swing'
                          ? 'transform 85ms cubic-bezier(0.12, 0.95, 0.22, 1)'
                          : 'transform 220ms ease-out',
                    animation: isWalking ? 'batWalkBob 310ms ease-in-out infinite' : 'none',
                  }}
                >
                  {/* Horizontal swing smear arc to sell the baseball bat plane */}
                  {phase === 'swing' && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 60 36"
                      className="pointer-events-none absolute -left-[38px] -top-[4px] w-[54px] h-[34px] overflow-visible z-40"
                      style={{animation: 'batSwingSmear 160ms ease-out forwards'}}
                    >
                      <path
                        d="M46 6 C22 2, 6 12, 4 28 C14 18, 28 14, 48 15 Z"
                        fill="rgba(224, 60, 20, 0.22)"
                      />
                    </svg>
                  )}

                  {/* Left arm + wooden baseball bat (grows/stretches out 1st) */}
                  {showLeftArm && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -left-[22px] -top-[4px] w-[30px] h-[34px] overflow-visible z-30"
                      style={{
                        transformOrigin: '100% 50%',
                        animation: isHolding
                          ? 'batArmStretchLeft 240ms cubic-bezier(0.22, 1.32, 0.36, 1) forwards'
                          : 'none',
                      }}
                    >
                      <svg
                        viewBox="0 0 42 42"
                        className="w-full h-full overflow-visible"
                        style={{
                          transformOrigin: '30px 18px',
                          transform: batTransform,
                          transition:
                            phase === 'windup'
                              ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                              : phase === 'swing'
                                ? 'transform 95ms cubic-bezier(0.12, 0.95, 0.22, 1)'
                                : 'transform 160ms ease-out',
                        }}
                      >
                        {/* Little arm reaching out from button edge */}
                        <path
                          d="M32 18 L21 19"
                          stroke="var(--ink, #111113)"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                        />
                        {/* Tapered wooden baseball bat */}
                        <path
                          d="M21 21 L14 3.5"
                          stroke="#c89b62"
                          strokeWidth="4.6"
                          strokeLinecap="round"
                        />
                        <path
                          d="M20.5 19.5 L15 5"
                          stroke="#dfbe8f"
                          strokeWidth="1.2"
                          strokeLinecap="round"
                          opacity="0.7"
                        />
                        {/* Handle grip */}
                        <path
                          d="M22.2 24 L20.2 19"
                          stroke="#1e2026"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                        {/* Tiny hand gripping the bat */}
                        <circle cx="20.6" cy="19.5" r="2.2" fill="var(--ink, #111113)" />
                      </svg>
                    </span>
                  )}

                  {/* Right balancing arm (grows/stretches out 2nd) */}
                  {showRightArm && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="pointer-events-none absolute -right-[14px] top-[9px] w-[18px] h-[18px] overflow-visible"
                      style={{
                        transformOrigin: '4px 6px',
                        animation: isWalking
                          ? 'batArmSwing 310ms ease-in-out infinite'
                          : isHolding
                            ? 'batArmStretchRight 230ms cubic-bezier(0.22, 1.32, 0.36, 1) forwards'
                            : 'none',
                      }}
                    >
                      <path
                        d="M3 6 L12 10 L15 15"
                        fill="none"
                        stroke="var(--ink, #111113)"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="15.3" cy="15.6" r="1.9" fill="var(--ink, #111113)" />
                    </svg>
                  )}

                  {/* Visual button face */}
                  <span
                    className="relative z-10 overflow-hidden inline-flex items-center justify-center px-3 h-full rounded-[7px] text-[12.5px] font-medium"
                    style={{
                      backgroundColor: 'var(--card-bg, #ffffff)',
                      border: `1px solid ${isHolding || isBusy ? 'rgba(224,60,20,0.45)' : 'var(--card-border, rgba(17, 17, 19, 0.08))'}`,
                      color: isHolding || isBusy ? '#e03c14' : 'var(--ink-muted, #666870)',
                    }}
                  >
                    {/* Inner progress bar filling cleanly across while held */}
                    {isHolding && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background: 'rgba(224, 60, 20, 0.14)',
                          transform: `scaleX(${charge.toFixed(3)})`,
                          transformOrigin: 'left center',
                        }}
                      />
                    )}
                    <span className="relative z-10">{actionLabel}</span>
                  </span>
                </span>
              </span>
            </button>
          )}
        </div>
      </div>

      <style>{`
        @keyframes batSwingSmear {
          0% { opacity: 0.95; transform: scale(0.85) rotate(8deg); }
          100% { opacity: 0; transform: scale(1.12) rotate(-14deg); }
        }
        @keyframes batArmStretchLeft {
          0% { opacity: 0; transform: scaleX(0.08) scaleY(0.75); }
          68% { opacity: 1; transform: scaleX(1.14) scaleY(0.95); }
          100% { opacity: 1; transform: scaleX(1) scaleY(1); }
        }
        @keyframes batArmStretchRight {
          0% { opacity: 0; transform: scaleX(0.08) scaleY(0.75); }
          68% { opacity: 1; transform: scaleX(1.14) scaleY(0.95); }
          100% { opacity: 1; transform: scaleX(1) scaleY(1); }
        }
        @keyframes batLegStretch {
          0% { opacity: 0; transform: scaleY(0.06) scaleX(0.82); }
          68% { opacity: 1; transform: scaleY(1.18) scaleX(0.94); }
          100% { opacity: 1; transform: scaleY(1) scaleX(1); }
        }
        @keyframes batWalkBob {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        @keyframes batLegLeft {
          0%, 100% { transform: rotate(-28deg); }
          50% { transform: rotate(28deg); }
        }
        @keyframes batLegRight {
          0%, 100% { transform: rotate(28deg); }
          50% { transform: rotate(-28deg); }
        }
        @keyframes batArmSwing {
          0%, 100% { transform: rotate(-22deg); }
          50% { transform: rotate(24deg); }
        }
        @keyframes batKeyHomeRun {
          /* Spins clockwise when viewed from above (negative rotateY) while flying toward the camera */
          0% {
            opacity: 1;
            transform: perspective(520px) translate3d(0px, 0px, 0px) rotateY(0deg) rotateX(0deg) rotateZ(0deg) scale(1);
          }
          20% {
            opacity: 1;
            transform: perspective(520px) translate3d(-24px, -18px, 65px) rotateY(-120deg) rotateX(10deg) rotateZ(-8deg) scale(1.16);
          }
          62% {
            opacity: 0.92;
            transform: perspective(520px) translate3d(-155px, -85px, 210px) rotateY(-390deg) rotateX(18deg) rotateZ(-20deg) scale(1.48);
          }
          100% {
            opacity: 0;
            transform: perspective(520px) translate3d(-290px, -140px, 340px) rotateY(-640deg) rotateX(24deg) rotateZ(-30deg) scale(1.75);
          }
        }
      `}</style>
    </div>
  );
};
