import React, {useCallback, useEffect, useRef, useState} from 'react';
import {batAudio} from '../lib/batAudio';
import {strutAudio} from '../lib/strutAudio';

export interface DominoKeyItem {
  id: string;
  label: string;
  maskedKey: string;
  meta?: string;
}

export interface DominoDeleteAllProps {
  /** Stack of API keys to knock down like dominoes. */
  items: DominoKeyItem[];
  /** Label on the header button. Defaults to "Delete all". */
  buttonLabel?: string;
  /** Called once all keys have been smashed and deleted. */
  onDeleteAll?: () => void;
  /** Optional callback to restore demo keys. */
  onRestore?: () => void;
  /** Toggle synthesized WebAudio Foley. */
  soundEnabled?: boolean;
  className?: string;
}

type DominoPhase =
  | 'idle'
  | 'sprout'
  | 'walkX'
  | 'hopDown'
  | 'readyToHold'
  | 'charging'
  | 'smash'
  | 'done';

const HOLD_MS = 780;

/**
 * Domino Smash "Delete all" Living Button.
 * 1. Click once: sprouts arms (+ wooden bat) and legs, walks over to stand ON TOP of the first key.
 * 2. Shows a subtle breathing "Hold" cue right on the perched button.
 * 3. Hold: deeply bends knees into a coiled crouch and raises the bat straight overhead.
 * 4. Full charge: slams the bat DOWN — smashing the top key straight down into every key below it
 *    in a rapid domino cascade, then hops back and settles cleanly as "All keys deleted".
 */
export const DominoDeleteAll: React.FC<DominoDeleteAllProps> = ({
  items,
  buttonLabel = 'Delete all',
  onDeleteAll,
  onRestore,
  soundEnabled = true,
  className = '',
}) => {
  const [phase, setPhase] = useState<DominoPhase>('idle');
  const [charge, setCharge] = useState(0); // 0..1 hold crouch progress
  const [dropCount, setDropCount] = useState(0); // how many keys have been knocked down
  const [walkStep, setWalkStep] = useState<'origin' | 'walkedX' | 'landed'>('origin');
  const [showArmsFlag, setShowArmsFlag] = useState(false);
  const [showLegsFlag, setShowLegsFlag] = useState(false);
  const [cardBump, setCardBump] = useState(false);
  const [perchOffset, setPerchOffset] = useState<{dx: number; dy: number}>({dx: -240, dy: 72});

  const cardRef = useRef<HTMLDivElement | null>(null);
  const btnSlotRef = useRef<HTMLDivElement | null>(null);
  const firstKeySlipRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const onDeleteAllRef = useRef(onDeleteAll);
  onDeleteAllRef.current = onDeleteAll;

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
    strutAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => clearAll();
  }, [clearAll]);

  const handleFirstClick = () => {
    if (phase !== 'idle') return;
    // Unlock BOTH AudioContexts synchronously inside the user gesture!
    batAudio.unlock();
    strutAudio.unlock();
    clearAll();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      batAudio.playCrack();
      setDropCount(items.length);
      setPhase('done');
      onDeleteAllRef.current?.();
      return;
    }

    // Measure exact vector so the button's FEET rest flush on top of the first key slip
    const slotRect = btnSlotRef.current?.getBoundingClientRect();
    const keyRect = firstKeySlipRef.current?.getBoundingClientRect();
    if (slotRect && keyRect) {
      setPerchOffset({
        dx: Math.round(keyRect.left + keyRect.width * 0.5 - (slotRect.left + slotRect.width * 0.5)),
        dy: Math.round(keyRect.top - slotRect.bottom - 10),
      });
    }

    // Staggered sprout matching StrutLoginButton's crisp bubble pops!
    setPhase('sprout');
    setWalkStep('origin');
    setShowArmsFlag(true);
    setShowLegsFlag(false);
    strutAudio.playSprout('arms');

    const tLeg = window.setTimeout(() => {
      setShowLegsFlag(true);
      strutAudio.playSprout('legs');
    }, 220);

    // Clean, balanced walk over to the key slip with 1 bounce per footstep (280ms)
    const walkDurationMs = 1400;
    const tWalkX = window.setTimeout(() => {
      setPhase('walkX');
      requestAnimationFrame(() => setWalkStep('landed'));
      for (let i = 0; i < 5; i++) {
        const ts = window.setTimeout(() => strutAudio.playStep(i), i * 280);
        timersRef.current.push(ts);
      }
    }, 460);

    const tReady = window.setTimeout(() => {
      setPhase('readyToHold');
    }, 460 + walkDurationMs + 40);

    timersRef.current.push(tLeg, tWalkX, tReady);
  };

  const triggerOverheadSmash = useCallback(() => {
    setCharge(0);
    setPhase('smash');
    // Domino cascade synced right as the mid-air slam lands (~190ms into smash jump)
    const tCrack = window.setTimeout(() => {
      batAudio.playCrack();
      setCardBump(true);
      const tUnbump = window.setTimeout(() => setCardBump(false), 180);
      timersRef.current.push(tUnbump);
    }, 180);
    timersRef.current.push(tCrack);

    items.forEach((_, idx) => {
      const td = window.setTimeout(() => {
        setDropCount(idx + 1);
        if (idx > 0) {
          batAudio.playDominoHit(idx);
        }
      }, 210 + idx * 125);
      timersRef.current.push(td);
    });

    const totalCascadeMs = 260 + items.length * 125;
    const tDone = window.setTimeout(() => {
      batAudio.playSettle();
      setPhase('done');
      onDeleteAllRef.current?.();
    }, totalCascadeMs + 420);

    timersRef.current.push(tDone);
  }, [items]);

  const handleHoldStart = () => {
    if (phase !== 'readyToHold') return;
    batAudio.unlock();
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    setCharge(0);
    setPhase('charging');
    batAudio.playWindup();

    const startTime = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / HOLD_MS);
      setCharge(p);
      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        triggerOverheadSmash();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const handleHoldCancel = () => {
    if (phase !== 'charging') return;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setCharge(0);
    setPhase('readyToHold');
  };

  const handleCancelPerched = () => {
    if (phase !== 'readyToHold') return;
    clearAll();
    setCharge(0);
    setWalkStep('origin');
    setShowArmsFlag(false);
    setShowLegsFlag(false);
    setPhase('idle');
  };

  const handleReset = () => {
    clearAll();
    setCharge(0);
    setDropCount(0);
    setWalkStep('origin');
    setShowArmsFlag(false);
    setShowLegsFlag(false);
    setCardBump(false);
    setPhase('idle');
    onRestore?.();
  };

  const showArms =
    showArmsFlag ||
    phase === 'walkX' ||
    phase === 'hopDown' ||
    phase === 'readyToHold' ||
    phase === 'charging' ||
    phase === 'smash';
  const showLegs =
    showLegsFlag ||
    phase === 'walkX' ||
    phase === 'hopDown' ||
    phase === 'readyToHold' ||
    phase === 'charging' ||
    phase === 'smash';
  const isHolding = phase === 'charging';
  const isPerched =
    phase === 'hopDown' ||
    phase === 'readyToHold' ||
    phase === 'charging' ||
    phase === 'smash';

  const posX = walkStep === 'origin' ? 0 : perchOffset.dx;
  const posY = walkStep === 'landed' ? perchOffset.dy : 0;

  // Deep knee-bend crouch while holding -> explosive jump & slam on smash
  const crouchPx = isHolding ? charge * 9 : 0;
  const kneeAngle = isHolding ? charge * 36 : 0;
  const twoHandMode = isHolding || phase === 'smash';

  return (
    <div
      ref={cardRef}
      className={`studio-card power-early rounded-[14px] overflow-visible ${className}`}
      style={{
        backgroundColor: 'var(--card-bg, #ffffff)',
        border: '1px solid var(--card-border, rgba(17, 17, 19, 0.08))',
        boxShadow: 'var(--card-shadow, 0 1px 2px rgba(17,17,19,0.04), 0 12px 32px -12px rgba(17,17,19,0.07))',
        transform: cardBump ? 'translateY(3.5px)' : 'translateY(0px)',
        transition: 'transform 160ms cubic-bezier(0.22, 1.4, 0.36, 1)',
      }}
    >
      {/* Header */}
      <header
        className="relative z-20 flex items-center justify-between gap-4 px-5 sm:px-7 h-[58px] overflow-visible"
        style={{borderBottom: '1px solid var(--row-border, rgba(17, 17, 19, 0.07))'}}
      >
        <div
          className="inline-flex items-center gap-2 font-semibold text-[15px] tracking-[-0.02em]"
          style={{color: 'var(--ink, #111113)'}}
        >
          <span
            aria-hidden="true"
            className="w-[18px] h-[18px] rounded-[5px] inline-flex items-center justify-center"
            style={{
              backgroundColor: 'var(--primary-btn-bg, #111113)',
              color: 'var(--primary-btn-ink, #ffffff)',
            }}
          >
            <svg viewBox="0 0 12 12" className="w-[10px] h-[10px]" fill="none">
              <circle cx="4.3" cy="6" r="2.1" stroke="currentColor" strokeWidth="1.3" />
              <path d="M6.4 6H10M8.6 6v1.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
          </span>
          <span>API Keys</span>
        </div>

        {/* Header button slot */}
        <div ref={btnSlotRef} className="relative overflow-visible min-w-[82px] h-[30px] flex justify-end">
          {phase === 'done' ? (
            <button
              type="button"
              onClick={handleReset}
              className="focus-ring text-[12px] font-medium cursor-pointer transition-opacity opacity-70 hover:opacity-100"
              style={{color: 'var(--ink-muted, #666870)'}}
            >
              Restore keys
            </button>
          ) : (
            <div className="relative overflow-visible">
              {/* Quiet cancel link when perched if user changes their mind */}
              {phase === 'readyToHold' && (
                <button
                  type="button"
                  onClick={handleCancelPerched}
                  className="focus-ring absolute right-0 top-0 h-[30px] px-2 text-[12px] font-medium cursor-pointer opacity-60 hover:opacity-100 transition-opacity"
                  style={{color: 'var(--ink-subtle, #8c8e96)'}}
                >
                  Cancel
                </button>
              )}

              {/* The Living Button character walking cleanly from header to perch on row 1 */}
              <div
                className="relative z-30 overflow-visible"
                style={{
                  transform: `translate(${posX}px, ${posY}px)`,
                  transition:
                    phase === 'walkX'
                      ? 'transform 1400ms cubic-bezier(0.32, 0.02, 0.25, 1)'
                      : 'transform 220ms ease-out',
                }}
              >
                {/* Vertical bounce kept purely vertical (280ms = 1 bounce per footstep!) */}
                <div
                  className="relative overflow-visible"
                  style={{
                    transform: isHolding ? `translateY(${crouchPx.toFixed(1)}px)` : undefined,
                    transformOrigin: '50% 80%',
                    transition: isHolding
                      ? 'none'
                      : 'transform 140ms cubic-bezier(0.22, 1.3, 0.36, 1)',
                    animation:
                      phase === 'walkX'
                        ? 'dominoStepBob 280ms ease-in-out infinite'
                        : phase === 'smash'
                          ? 'dominoJumpSlam 340ms cubic-bezier(0.22, 1, 0.36, 1) forwards'
                          : 'none',
                  }}
                >
                  {/* Subtle confident Strut-like torso sway (small ±2.4°, NOT -16.7° limp!) */}
                  <div
                    className="relative overflow-visible"
                    style={{
                      transformOrigin: '50% 80%',
                      animation:
                        phase === 'walkX'
                          ? 'dominoStrutSway 560ms ease-in-out infinite'
                          : 'none',
                    }}
                  >
                  {/* Subtle pulsing ring cue while perched & waiting for Hold */}
                  {phase === 'readyToHold' && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-[4px] rounded-[10px]"
                      style={{
                        border: '1.5px solid rgba(224, 60, 20, 0.45)',
                        animation: 'dominoHoldPulse 1400ms ease-in-out infinite',
                      }}
                    />
                  )}

                  {/* Two-handed overhead bat centered symmetrically straight above the head */}
                  {twoHandMode && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 40 44"
                      className="pointer-events-none absolute left-1/2 -top-[34px] w-[40px] h-[44px] overflow-visible z-30"
                      style={{
                        transformOrigin: '20px 36px',
                        transform: isHolding
                          ? `translateX(-50%) translateY(${(2 - charge * 2).toFixed(1)}px) rotate(${(charge * -4).toFixed(1)}deg)`
                          : 'translateX(-50%)',
                        animation:
                          phase === 'smash'
                            ? 'dominoOverheadBatSlam 340ms cubic-bezier(0.2, 0.9, 0.3, 1) forwards'
                            : 'none',
                      }}
                    >
                      {/* Symmetrical left arm reaching cleanly to center of head */}
                      <path
                        d="M12 36 L17 24 L19.4 18.5"
                        fill="none"
                        stroke="var(--ink, #111113)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* Symmetrical right arm reaching cleanly to center of head */}
                      <path
                        d="M28 36 L23 24 L20.6 18.5"
                        fill="none"
                        stroke="var(--ink, #111113)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* Wooden bat centered straight overhead */}
                      <path
                        d="M20 22 L20 2"
                        stroke="#c89b62"
                        strokeWidth="4.6"
                        strokeLinecap="round"
                      />
                      <path
                        d="M18.9 19 L18.9 4"
                        stroke="#dfbe8f"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        opacity="0.7"
                      />
                      <path
                        d="M20 26 L20 20"
                        stroke="#1e2026"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                      {/* Both hands gripping together centered on the handle */}
                      <circle cx="19.3" cy="19.8" r="2.0" fill="var(--ink, #111113)" />
                      <circle cx="20.7" cy="17.8" r="2.0" fill="var(--ink, #111113)" />
                    </svg>
                  )}

                  {/* Normal walking / ready side arms with bat (left arm swings subtly too!) */}
                  {showArms && !twoHandMode && (
                    <>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 42 42"
                        className="pointer-events-none absolute -left-[22px] -top-[8px] w-[30px] h-[34px] overflow-visible z-30"
                        style={{
                          transformOrigin: '30px 20px',
                          animation:
                            phase === 'walkX'
                              ? 'dominoBatArmSwing 560ms ease-in-out infinite'
                              : 'dominoLimbPop 200ms cubic-bezier(0.22, 1.5, 0.36, 1) forwards',
                        }}
                      >
                        <path
                          d="M32 20 L21 19"
                          stroke="var(--ink, #111113)"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                        />
                        <path
                          d="M21 21 L14 3"
                          stroke="#c89b62"
                          strokeWidth="4.6"
                          strokeLinecap="round"
                        />
                        <path
                          d="M20.5 19.5 L15 4.8"
                          stroke="#dfbe8f"
                          strokeWidth="1.2"
                          strokeLinecap="round"
                          opacity="0.7"
                        />
                        <path
                          d="M22.2 24 L20.2 19"
                          stroke="#1e2026"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                        <circle cx="20.6" cy="19.5" r="2.1" fill="var(--ink, #111113)" />
                      </svg>

                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="pointer-events-none absolute -right-[14px] top-[9px] w-[18px] h-[18px] overflow-visible"
                        style={{
                          color: 'var(--ink, #111113)',
                          transformOrigin: '3px 6px',
                          animation:
                            phase === 'walkX'
                              ? 'dominoArmSwing 560ms ease-in-out infinite'
                              : 'none',
                        }}
                      >
                        <path
                          d="M3 6 L11 10 L14 14.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="14.2" cy="15" r="1.7" fill="currentColor" />
                      </svg>
                    </>
                  )}

                  {/* Centered symmetrical legs (1:1 aspect ratio, both shoes pointing LEFT toward target!) */}
                  {showLegs && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 48 22"
                      className="pointer-events-none absolute left-1/2 -bottom-[16px] w-[48px] h-[22px] overflow-visible"
                      style={{
                        color: 'var(--ink, #111113)',
                        transform: `translate(-50%, ${(-crouchPx * 0.45).toFixed(1)}px)`,
                      }}
                    >
                      {/* Left leg */}
                      <g
                        style={{
                          transformOrigin: '18px 0px',
                          transform: phase === 'smash' ? 'rotate(24deg)' : undefined,
                          transition:
                            phase === 'walkX'
                              ? 'none'
                              : phase === 'smash'
                                ? 'transform 95ms cubic-bezier(0.15, 0.95, 0.25, 1)'
                                : 'transform 160ms ease-out',
                          animation:
                            phase === 'walkX'
                              ? 'dominoRunL 560ms ease-in-out infinite'
                              : phase === 'sprout'
                                ? 'dominoLimbPop 200ms cubic-bezier(0.22, 1.5, 0.36, 1) forwards'
                                : 'none',
                        }}
                      >
                        {phase === 'walkX' ? (
                          <path
                            d="M18 0 L18 13"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.8"
                            strokeLinecap="round"
                          />
                        ) : (
                          <path
                            d={`M18 0 L${(18 - kneeAngle * 0.14).toFixed(1)} ${(6.5 - crouchPx * 0.16).toFixed(1)} L18 ${(13 - crouchPx * 0.35).toFixed(1)}`}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}
                        {/* Shoe pointing LEFT (walk direction) */}
                        <line
                          x1="12.5"
                          y1={13.8 - (phase === 'walkX' ? 0 : crouchPx * 0.35)}
                          x2="19"
                          y2={13.8 - (phase === 'walkX' ? 0 : crouchPx * 0.35)}
                          stroke="currentColor"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                      </g>
                      {/* Right leg */}
                      <g
                        style={{
                          transformOrigin: '30px 0px',
                          transform: phase === 'smash' ? 'rotate(-24deg)' : undefined,
                          transition:
                            phase === 'walkX'
                              ? 'none'
                              : phase === 'smash'
                                ? 'transform 95ms cubic-bezier(0.15, 0.95, 0.25, 1)'
                                : 'transform 160ms ease-out',
                          animation:
                            phase === 'walkX'
                              ? 'dominoRunR 560ms ease-in-out infinite'
                              : phase === 'sprout'
                                ? 'dominoLimbPop 200ms cubic-bezier(0.22, 1.5, 0.36, 1) forwards'
                                : 'none',
                        }}
                      >
                        {phase === 'walkX' ? (
                          <path
                            d="M30 0 L30 13"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.8"
                            strokeLinecap="round"
                          />
                        ) : (
                          <path
                            d={`M30 0 L${(30 + kneeAngle * 0.14).toFixed(1)} ${(6.5 - crouchPx * 0.16).toFixed(1)} L30 ${(13 - crouchPx * 0.35).toFixed(1)}`}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}
                        {/* Shoe pointing LEFT (matching walk direction!) */}
                        <line
                          x1="24.5"
                          y1={13.8 - (phase === 'walkX' ? 0 : crouchPx * 0.35)}
                          x2="31"
                          y2={13.8 - (phase === 'walkX' ? 0 : crouchPx * 0.35)}
                          stroke="currentColor"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                      </g>
                    </svg>
                  )}

                  {/* Interactive button face */}
                  <button
                    type="button"
                    onClick={phase === 'idle' ? handleFirstClick : undefined}
                    onPointerDown={phase === 'readyToHold' ? handleHoldStart : undefined}
                    onPointerUp={handleHoldCancel}
                    onPointerLeave={handleHoldCancel}
                    onPointerCancel={handleHoldCancel}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                        if (phase === 'idle') {
                          e.preventDefault();
                          handleFirstClick();
                        } else if (phase === 'readyToHold') {
                          e.preventDefault();
                          handleHoldStart();
                        }
                      }
                    }}
                    onKeyUp={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') handleHoldCancel();
                    }}
                    disabled={phase === 'sprout' || phase === 'walkX' || phase === 'hopDown' || phase === 'smash'}
                    className="focus-ring relative overflow-hidden inline-flex items-center justify-center px-3 h-[30px] rounded-[7px] text-[12.5px] font-medium cursor-pointer select-none touch-none whitespace-nowrap disabled:cursor-default"
                    style={{
                      minWidth: '86px',
                      backgroundColor: 'var(--card-bg, #ffffff)',
                      border: `1px solid ${
                        isPerched || isHolding || phase === 'sprout'
                          ? 'rgba(224,60,20,0.55)'
                          : 'var(--card-border, rgba(17, 17, 19, 0.08))'
                      }`,
                      color:
                        isPerched || isHolding || phase === 'sprout'
                          ? '#e03c14'
                          : 'var(--ink-muted, #666870)',
                    }}
                  >
                    {isHolding && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background: 'rgba(224, 60, 20, 0.16)',
                          transform: `scaleX(${charge.toFixed(3)})`,
                          transformOrigin: 'left center',
                        }}
                      />
                    )}
                    <span className="relative z-10 transition-opacity duration-150">
                      {phase === 'readyToHold' || isHolding ? 'Hold' : buttonLabel}
                    </span>
                  </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Key Stack Body */}
      <div className="p-5 sm:p-7 overflow-visible">
        <div className="mb-5">
          <h1
            className="text-[20px] font-semibold tracking-[-0.025em]"
            style={{color: 'var(--ink, #111113)'}}
          >
            Active keys
          </h1>
          <p className="mt-1 text-[13.5px]" style={{color: 'var(--ink-muted, #666870)'}}>
            {phase === 'done'
              ? 'All keys knocked down and cleared.'
              : 'Click Delete all, then hold to slam the top key through the rest.'}
          </p>
        </div>

        <div className="relative min-h-[210px] overflow-visible">
          {phase === 'done' && (
            <div
              className="absolute inset-0 flex items-center justify-center rounded-[10px] text-[13px] font-mono select-none"
              style={{
                border: '1px dashed var(--row-border, rgba(17, 17, 19, 0.1))',
                color: 'var(--ink-subtle, #8c8e96)',
                animation: 'dominoFadeIn 260ms ease-out forwards',
              }}
            >
              All keys deleted
            </div>
          )}

          <div className="space-y-3 overflow-visible">
            {items.map((item, idx) => {
              const fallen = idx < dropCount;
              return (
                <div
                  key={item.id}
                  className="rounded-[10px] px-4 py-3.5"
                  style={{
                    backgroundColor: 'var(--row-bg, #f8f8fa)',
                    border: '1px solid var(--row-border, rgba(17, 17, 19, 0.07))',
                    transformOrigin: idx % 2 === 0 ? 'left center' : 'right center',
                    animation: fallen
                      ? `dominoDrop${idx % 2 === 0 ? 'L' : 'R'} 420ms cubic-bezier(0.32, 0, 0.65, 0.25) forwards`
                      : 'none',
                  }}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="text-[13.5px] font-semibold tracking-[-0.015em]"
                          style={{color: 'var(--ink, #111113)'}}
                        >
                          {item.label}
                        </span>
                        {item.meta && (
                          <span
                            className="text-[11.5px] truncate"
                            style={{color: 'var(--ink-subtle, #8c8e96)'}}
                          >
                            {item.meta}
                          </span>
                        )}
                      </div>
                      <div
                        ref={idx === 0 ? firstKeySlipRef : undefined}
                        className="mt-1.5 inline-flex items-center h-[26px] px-2.5 rounded-[6px] font-mono text-[12px] tracking-[0.02em] select-none"
                        style={{
                          backgroundColor: 'var(--card-bg, #ffffff)',
                          border: '1px solid var(--card-border, rgba(17, 17, 19, 0.08))',
                          color: 'var(--ink, #111113)',
                        }}
                      >
                        {item.maskedKey}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes dominoLimbPop {
          0% { opacity: 0; transform: scale(0.35); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes dominoStepBob {
          0%, 100% { transform: translateY(-2px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes dominoStrutSway {
          0%, 100% { transform: rotate(2.4deg); }
          50% { transform: rotate(-1.6deg); }
        }
        @keyframes dominoBatArmSwing {
          0%, 100% { transform: rotate(24deg); }
          50% { transform: rotate(6deg); }
        }
        @keyframes dominoRunL {
          0%, 100% { transform: rotate(-28deg); }
          50% { transform: rotate(28deg); }
        }
        @keyframes dominoRunR {
          0%, 100% { transform: rotate(28deg); }
          50% { transform: rotate(-28deg); }
        }
        @keyframes dominoArmSwing {
          0%, 100% { transform: rotate(-28deg); }
          50% { transform: rotate(28deg); }
        }
        @keyframes dominoJumpSlam {
          0% { transform: translateY(9px); }
          38% { transform: translateY(-30px); }
          62% { transform: translateY(4px); }
          100% { transform: translateY(0px); }
        }
        @keyframes dominoOverheadBatSlam {
          0% { transform: translateX(-50%) translateY(-4px) rotate(-6deg); }
          38% { transform: translateX(-50%) translateY(-8px) rotate(12deg); }
          65% { transform: translateX(-50%) translateY(14px) rotate(-132deg); }
          100% { transform: translateX(-50%) translateY(10px) rotate(-118deg); }
        }
        @keyframes dominoHoldPulse {
          0%, 100% { opacity: 0.35; transform: scale(1); }
          50% { opacity: 0.9; transform: scale(1.05); }
        }
        @keyframes dominoDropL {
          0% { opacity: 1; transform: translateY(0px) rotate(0deg); }
          30% { opacity: 1; transform: translateY(16px) rotate(4deg); }
          100% { opacity: 0; transform: translateY(115px) rotate(14deg); }
        }
        @keyframes dominoDropR {
          0% { opacity: 1; transform: translateY(0px) rotate(0deg); }
          30% { opacity: 1; transform: translateY(16px) rotate(-4deg); }
          100% { opacity: 0; transform: translateY(115px) rotate(-14deg); }
        }
        @keyframes dominoFadeIn {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
      `}</style>
    </div>
  );
};
