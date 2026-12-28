import React, {useCallback, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {comboAudio} from '../lib/comboAudio';

export type ComboCodePhase = 'idle' | 'accepted' | 'resetting' | 'unlocked';

export interface ComboCodeInputHandle {
  /** Programmatically fill a 6-digit code and trigger the combo reset. */
  fillAndVerify: (code: string) => void;
  /** Reset back to empty idle input. */
  reset: () => void;
  focus: () => void;
}

export interface ComboCodeInputProps {
  /** Number of digits. Defaults to 6. */
  length?: number;
  /** Optional required code; if omitted, any complete code is accepted. */
  expectedCode?: string;
  /** Called when a complete code is accepted (before the drums spin back to 0). */
  onAccepted?: (code: string) => void;
  /** Called right after all tumblers click back to 0 and unlock finishes. */
  onComplete?: () => void;
  /** Called when an invalid code is entered (only when expectedCode is set). */
  onError?: (code: string) => void;
  /** Toggle synthesized combination-lock WebAudio Foley. */
  soundEnabled?: boolean;
  className?: string;
}

const TUMBLE_DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const SLOT_HEIGHT_PX = 52;

/**
 * Combination-Lock 2FA Code Input.
 * At rest, looks like a clean, ordinary 6-digit OTP verification input.
 * Once the code is accepted:
 * 1. Brief quiet confirmation beat as all 6 slots tighten in alignment.
 * 2. Each digit rolls mechanically back down to 0 like a briefcase combination
 *    lock wheel, with staggered brass ratchet clicks and a solid clack on 0.
 * 3. Once all 6 drums lock on 000000, the row gives a crisp vault-latch settle
 *    and invokes `onComplete` to log the user in.
 */
export const ComboCodeInput = React.forwardRef<ComboCodeInputHandle, ComboCodeInputProps>(
  (
    {
      length = 6,
      expectedCode,
      onAccepted,
      onComplete,
      onError,
      soundEnabled = true,
      className = '',
    },
    ref
  ) => {
    const [digits, setDigits] = useState<string[]>(() => Array(length).fill(''));
    const [phase, setPhase] = useState<ComboCodePhase>('idle');
    const [reelValues, setReelValues] = useState<number[]>(() => Array(length).fill(0));
    const [lockedZeros, setLockedZeros] = useState<boolean[]>(() => Array(length).fill(false));
    const [shake, setShake] = useState(false);

    const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
    const timersRef = useRef<number[]>([]);
    const onAcceptedRef = useRef(onAccepted);
    onAcceptedRef.current = onAccepted;
    const onCompleteRef = useRef(onComplete);
    onCompleteRef.current = onComplete;
    const onErrorRef = useRef(onError);
    onErrorRef.current = onError;

    const clearTimers = useCallback(() => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    }, []);

    useEffect(() => {
      comboAudio.setEnabled(soundEnabled);
    }, [soundEnabled]);

    useEffect(() => {
      return () => clearTimers();
    }, [clearTimers]);

    const runAcceptSequence = useCallback(
      (code: string) => {
        clearTimers();
        const nums = code.split('').map((c) => Math.max(0, Math.min(9, parseInt(c, 10) || 0)));

        const prefersReduced =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        onAcceptedRef.current?.(code);

        if (prefersReduced) {
          setReelValues(Array(length).fill(0));
          setLockedZeros(Array(length).fill(true));
          setPhase('unlocked');
          comboAudio.playUnlock();
          const tDone = window.setTimeout(() => onCompleteRef.current?.(), 320);
          timersRef.current.push(tDone);
          return;
        }

        // Beat 1: hold the accepted code briefly so user sees it register
        setReelValues(nums);
        setLockedZeros(Array(length).fill(false));
        setPhase('accepted');

        // Beat 2: crisp cascading roll back to 0 (each wheel starts halfway through the previous one)
        const tStartReset = window.setTimeout(() => {
          setPhase('resetting');
          let nextStartMs = 0;
          let maxFinishMs = 0;

          nums.forEach((startVal, colIdx) => {
            const steps = startVal;
            const stepInterval = steps > 6 ? 40 : steps > 3 ? 44 : 48;
            const colStartMs = nextStartMs;

            if (steps === 0) {
              const finishMs = colStartMs + 70;
              const tLock = window.setTimeout(() => {
                comboAudio.playZeroLock(colIdx);
                setLockedZeros((prev) => {
                  const next = [...prev];
                  next[colIdx] = true;
                  return next;
                });
              }, finishMs);
              timersRef.current.push(tLock);
              nextStartMs = colStartMs + 65;
              maxFinishMs = Math.max(maxFinishMs, finishMs);
              return;
            }

            const colDuration = steps * stepInterval;
            for (let s = 1; s <= steps; s++) {
              const nextVal = startVal - s;
              const atMs = colStartMs + s * stepInterval;
              const tStep = window.setTimeout(() => {
                setReelValues((prev) => {
                  const next = [...prev];
                  next[colIdx] = nextVal;
                  return next;
                });
                if (nextVal === 0) {
                  comboAudio.playZeroLock(colIdx);
                  setLockedZeros((prev) => {
                    const next = [...prev];
                    next[colIdx] = true;
                    return next;
                  });
                } else {
                  comboAudio.playTumbleTick(nextVal);
                }
              }, atMs);
              timersRef.current.push(tStep);
            }

            // Start the next tumbler roughly halfway through this wheel's roll
            nextStartMs = colStartMs + Math.round(colDuration * 0.5);
            maxFinishMs = Math.max(maxFinishMs, colStartMs + colDuration);
          });

          // Beat 3: unified vault-latch unlock click once every wheel sits on 0
          const tUnlock = window.setTimeout(() => {
            setPhase('unlocked');
            comboAudio.playUnlock();
          }, maxFinishMs + 110);

          // Beat 4: hand off to signed-in workspace
          const tComplete = window.setTimeout(() => {
            onCompleteRef.current?.();
          }, maxFinishMs + 660);

          timersRef.current.push(tUnlock, tComplete);
        }, 240);

        timersRef.current.push(tStartReset);
      },
      [clearTimers, length]
    );

    const evaluateCode = useCallback(
      (nextDigits: string[]) => {
        if (nextDigits.some((d) => d === '')) return;
        const code = nextDigits.join('');
        if (expectedCode && code !== expectedCode) {
          onErrorRef.current?.(code);
          setShake(true);
          const t = window.setTimeout(() => setShake(false), 320);
          timersRef.current.push(t);
          return;
        }
        runAcceptSequence(code);
      },
      [expectedCode, runAcceptSequence]
    );

    const resetInternal = useCallback(() => {
      clearTimers();
      setDigits(Array(length).fill(''));
      setReelValues(Array(length).fill(0));
      setLockedZeros(Array(length).fill(false));
      setPhase('idle');
      setShake(false);
      window.setTimeout(() => inputRefs.current[0]?.focus(), 20);
    }, [clearTimers, length]);

    useImperativeHandle(
      ref,
      () => ({
        fillAndVerify: (raw: string) => {
          if (phase !== 'idle') return;
          comboAudio.unlock();
          const cleaned = raw.replace(/\D/g, '').slice(0, length);
          const filled = Array(length)
            .fill('')
            .map((_, i) => cleaned[i] ?? '');
          setDigits(filled);
          if (filled.every(Boolean)) {
            const tEval = window.setTimeout(() => evaluateCode(filled), 120);
            timersRef.current.push(tEval);
          }
        },
        reset: resetInternal,
        focus: () => inputRefs.current[0]?.focus(),
      }),
      [evaluateCode, length, phase, resetInternal]
    );

    const handleChange = (index: number, raw: string) => {
      if (phase !== 'idle') return;
      comboAudio.unlock();
      const char = raw.replace(/\D/g, '').slice(-1);
      if (!char) return;

      const next = [...digits];
      next[index] = char;
      setDigits(next);

      if (index < length - 1) {
        inputRefs.current[index + 1]?.focus();
      }
      evaluateCode(next);
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
      if (phase !== 'idle') return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        comboAudio.unlock();
        const next = [...digits];
        if (next[index]) {
          next[index] = '';
          setDigits(next);
        } else if (index > 0) {
          next[index - 1] = '';
          setDigits(next);
          inputRefs.current[index - 1]?.focus();
        }
      } else if (e.key === 'ArrowLeft' && index > 0) {
        inputRefs.current[index - 1]?.focus();
      } else if (e.key === 'ArrowRight' && index < length - 1) {
        inputRefs.current[index + 1]?.focus();
      }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
      if (phase !== 'idle') return;
      e.preventDefault();
      comboAudio.unlock();
      const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
      if (!pasted) return;
      const next = Array(length)
        .fill('')
        .map((_, i) => pasted[i] ?? '');
      setDigits(next);
      const focusIdx = Math.min(length - 1, pasted.length);
      inputRefs.current[focusIdx]?.focus();
      evaluateCode(next);
    };

    const showReels = phase !== 'idle';

    return (
      <div
        className={`relative w-full ${className}`}
        style={{
          animation: shake
            ? 'comboShake 280ms ease-in-out'
            : phase === 'unlocked'
              ? 'comboVaultSettle 240ms cubic-bezier(0.22, 1.35, 0.36, 1)'
              : 'none',
        }}
      >
        <div
          className="flex items-center justify-center gap-2 sm:gap-2.5"
          role="group"
          aria-label="Two-factor authentication code"
        >
          {Array.from({length}).map((_, idx) => {
            const isLocked = lockedZeros[idx];
            const val = reelValues[idx];

            return (
              <React.Fragment key={idx}>
                {idx === Math.floor(length / 2) && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-[1.5px] rounded-full shrink-0 opacity-40"
                    style={{backgroundColor: 'var(--ink-subtle, #8c8e96)'}}
                  />
                )}
                <div
                  className="relative w-[42px] sm:w-[46px] h-[52px] rounded-[10px] overflow-hidden transition-colors duration-200"
                  style={{
                    backgroundColor: 'var(--input-bg, #ffffff)',
                    border: `1px solid ${
                      phase === 'unlocked'
                        ? '#0f766e'
                        : isLocked
                          ? 'rgba(15, 118, 110, 0.55)'
                          : phase === 'accepted'
                            ? 'rgba(15, 118, 110, 0.4)'
                            : 'var(--line, rgba(17, 17, 19, 0.14))'
                    }`,
                    boxShadow:
                      phase === 'resetting' || phase === 'unlocked'
                        ? 'inset 0 5px 7px -5px rgba(0,0,0,0.18), inset 0 -5px 7px -5px rgba(0,0,0,0.18)'
                        : 'none',
                    transform: isLocked && phase === 'resetting' ? 'translateY(1px)' : 'translateY(0px)',
                    transition:
                      'border-color 180ms ease, box-shadow 220ms ease, transform 120ms ease-out',
                  }}
                >
                  {showReels ? (
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 w-full select-none pointer-events-none"
                      style={{
                        transform: `translateY(${-val * SLOT_HEIGHT_PX}px)`,
                        transition:
                          phase === 'accepted'
                            ? 'none'
                            : 'transform 76ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      {TUMBLE_DIGITS.map((d) => (
                        <div
                          key={d}
                          className="w-full flex items-center justify-center font-mono text-[22px] font-semibold tabular-nums"
                          style={{
                            height: `${SLOT_HEIGHT_PX}px`,
                            color:
                              isLocked && d === 0
                                ? '#0f766e'
                                : 'var(--ink, #111113)',
                          }}
                        >
                          {d}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <input
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={1}
                      value={digits[idx]}
                      aria-label={`Digit ${idx + 1} of ${length}`}
                      onChange={(e) => handleChange(idx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      onPaste={handlePaste}
                      className="focus-ring w-full h-full bg-transparent text-center font-mono text-[22px] font-semibold tabular-nums outline-none"
                      style={{
                        color: 'var(--ink, #111113)',
                      }}
                    />
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>

        <style>{`
          @keyframes comboShake {
            0%, 100% { transform: translateX(0px); }
            22% { transform: translateX(-5px); }
            50% { transform: translateX(5px); }
            78% { transform: translateX(-3px); }
          }
          @keyframes comboVaultSettle {
            0% { transform: translateY(0px) scale(1); }
            40% { transform: translateY(2px) scale(0.99); }
            100% { transform: translateY(0px) scale(1); }
          }
        `}</style>
      </div>
    );
  }
);

ComboCodeInput.displayName = 'ComboCodeInput';
