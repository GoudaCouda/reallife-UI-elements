import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Check, Copy, Link2} from 'lucide-react';
import {tearAudio} from '../lib/tearAudio';

export interface TearCopyButtonProps {
  /** Exact text written to clipboard on click. */
  value: string;
  /** Choose standard Copy icon or Link icon for endpoint URLs. */
  icon?: 'copy' | 'link';
  /** Accessible label. */
  ariaLabel?: string;
  /** Optional callback fired once copied. */
  onCopied?: (value: string) => void;
  /** Optional micro label printed on the torn-off stub. */
  slipKind?: 'code' | 'link';
  /** Toggle synthesized extend & tear WebAudio Foley. */
  soundEnabled?: boolean;
  className?: string;
}

type TearPhase = 'idle' | 'extend' | 'hold' | 'rip' | 'copied';

/**
 * Self-Extending Tear-Off Copy Button.
 * At rest, looks like a completely ordinary 30×30 copy or link icon button.
 * On click:
 * 1. The button's own matching surface & hairline border extend straight down
 *    into a connected lower stub separated by a crisp perforated dashed seam—
 *    zero separate cream receipt paper or external dispenser.
 * 2. After a brief beat, the lower stub tears diagonally left-to-right off that
 *    perforated seam with subtle matching teeth and dry paper-rip audio, dropping
 *    cleanly away as the button snaps back to its rounded shape with a checkmark.
 */
export const TearCopyButton: React.FC<TearCopyButtonProps> = ({
  value,
  icon = 'copy',
  ariaLabel = 'Copy to clipboard',
  onCopied,
  slipKind = 'code',
  soundEnabled = true,
  className = '',
}) => {
  const [phase, setPhase] = useState<TearPhase>('idle');
  const [step, setStep] = useState(0);
  const [nonce, setNonce] = useState(0);
  const timersRef = useRef<number[]>([]);
  const onCopiedRef = useRef(onCopied);
  onCopiedRef.current = onCopied;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    tearAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const copyToClipboard = useCallback(async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
      }
    } catch {
      // Fallback below for restricted iframe contexts
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch {
      // Ignore silently if clipboard is blocked
    }
  }, []);

  const handleClick = () => {
    clearTimers();
    tearAudio.unlock();
    setNonce((n) => n + 1);
    setStep(0);
    setPhase('extend');
    tearAudio.playSlotOpen();
    void copyToClipboard(value);
    onCopiedRef.current?.(value);

    // 3 quick tactile steps extending directly out of the button's own body
    const feedTimes = [55, 118, 180];
    feedTimes.forEach((ms, i) => {
      const tid = window.setTimeout(() => {
        setStep(i + 1);
        tearAudio.playFeedStep(i);
      }, ms);
      timersRef.current.push(tid);
    });

    // Brief beat so the connected perforated button+stub clearly reads as one piece
    const tHold = window.setTimeout(() => {
      setPhase('hold');
    }, 240);

    // Deliberate diagonal tear right along the button's bottom perforation seam
    const tRip = window.setTimeout(() => {
      setPhase('rip');
      tearAudio.playRip();
    }, 325);

    // Settle back into the calm checked button
    const tCopied = window.setTimeout(() => {
      setPhase('copied');
      setStep(0);
    }, 760);

    // Return to standard copy icon
    const tReset = window.setTimeout(() => {
      setPhase('idle');
    }, 2050);

    timersRef.current.push(tHold, tRip, tCopied, tReset);
  };

  const isConnected = phase === 'extend' || phase === 'hold';
  const showStub = phase === 'extend' || phase === 'hold' || phase === 'rip';
  const showCheck = phase === 'rip' || phase === 'copied';
  const stubHeight = phase === 'hold' || phase === 'rip' ? 24 : step * 8;

  const stubBorder = 'color-mix(in srgb, var(--ink) 18%, transparent)';
  const stubBg = 'var(--card-bg)';

  return (
    <div className={`relative inline-flex items-center justify-center overflow-visible ${className}`}>
      {/* Upper copy button itself — stays crisp, matching its own surface & border */}
      <button
        type="button"
        onClick={handleClick}
        aria-label={showCheck ? 'Copied' : ariaLabel}
        className="focus-ring relative z-30 w-[30px] h-[30px] inline-flex items-center justify-center cursor-pointer transition-colors hover:bg-black/[0.06] dark:hover:bg-white/[0.08] select-none"
        style={{
          color: showCheck ? 'var(--ink)' : 'var(--ink-muted)',
          backgroundColor: isConnected || phase === 'rip' ? stubBg : 'transparent',
          borderTop: `1px solid ${isConnected || phase === 'rip' ? stubBorder : 'transparent'}`,
          borderLeft: `1px solid ${isConnected || phase === 'rip' ? stubBorder : 'transparent'}`,
          borderRight: `1px solid ${isConnected || phase === 'rip' ? stubBorder : 'transparent'}`,
          borderBottom: isConnected
            ? `1px dashed ${stubBorder}`
            : `1px solid ${phase === 'rip' ? stubBorder : 'transparent'}`,
          borderTopLeftRadius: '7px',
          borderTopRightRadius: '7px',
          borderBottomLeftRadius: isConnected ? '0px' : '7px',
          borderBottomRightRadius: isConnected ? '0px' : '7px',
          transition:
            'border-color 140ms ease, background-color 140ms ease, color 160ms ease, border-radius 110ms ease',
        }}
      >
        <span
          className="absolute inset-0 inline-flex items-center justify-center transition-all duration-150"
          style={{
            opacity: showCheck ? 0 : 1,
            transform: showCheck ? 'scale(0.65) rotate(-10deg)' : 'scale(1) rotate(0deg)',
          }}
        >
          {icon === 'link' ? (
            <Link2 className="w-[14px] h-[14px]" strokeWidth={1.85} />
          ) : (
            <Copy className="w-[13.5px] h-[13.5px]" strokeWidth={1.8} />
          )}
        </span>

        <span
          className="absolute inset-0 inline-flex items-center justify-center transition-all duration-180"
          style={{
            opacity: showCheck ? 1 : 0,
            transform: showCheck ? 'scale(1) rotate(0deg)' : 'scale(0.6) rotate(10deg)',
          }}
        >
          <Check className="w-[14px] h-[14px]" strokeWidth={2.2} />
        </span>
      </button>

      {/* Matching lower stub grown straight off the button's exact bottom edge */}
      {showStub && (
        <span
          key={`stub-${nonce}`}
          aria-hidden="true"
          className="pointer-events-none absolute top-[29px] left-1/2 w-[30px] z-20 flex items-end overflow-hidden rounded-b-[7px] will-change-transform"
          style={{
            height: `${stubHeight}px`,
            backgroundColor: stubBg,
            borderLeft: `1px solid ${stubBorder}`,
            borderRight: `1px solid ${stubBorder}`,
            borderBottom: `1px solid ${stubBorder}`,
            borderTop:
              phase === 'rip'
                ? `1px dashed ${stubBorder}`
                : '0px solid transparent',
            boxShadow:
              phase === 'rip'
                ? '0 6px 14px -4px rgba(0, 0, 0, 0.22)'
                : '0 4px 10px -6px rgba(0, 0, 0, 0.14)',
            transformOrigin: '92% 0%',
            transform: phase === 'rip' ? undefined : 'translateX(-50%)',
            transition: phase === 'extend' ? 'height 58ms steps(2, end)' : 'none',
            clipPath:
              phase === 'rip'
                ? 'polygon(0% 14%, 10% 0%, 20% 14%, 30% 0%, 40% 14%, 50% 0%, 60% 14%, 70% 0%, 80% 14%, 90% 0%, 100% 14%, 100% 100%, 0% 100%)'
                : 'none',
            animation:
              phase === 'rip'
                ? 'stubTearAway 420ms cubic-bezier(0.32, 0.04, 0.68, 0.88) forwards'
                : 'none',
          }}
        >
          {/* Minimal monochrome stub bars matching the button's exact ink palette */}
          <span className="w-full h-[24px] shrink-0 flex flex-col justify-center items-center gap-[2.5px] px-[5px]">
            {slipKind === 'link' ? (
              <>
                <span
                  className="block w-full h-[1.5px] rounded-full"
                  style={{backgroundColor: 'color-mix(in srgb, var(--ink) 32%, transparent)'}}
                />
                <span
                  className="block w-[66%] h-[1.5px] rounded-full self-start"
                  style={{backgroundColor: 'color-mix(in srgb, var(--ink) 20%, transparent)'}}
                />
              </>
            ) : (
              <>
                <span
                  className="block w-full h-[1.5px] rounded-full"
                  style={{backgroundColor: 'color-mix(in srgb, var(--ink) 32%, transparent)'}}
                />
                <span
                  className="block w-[70%] h-[1.5px] rounded-full self-start"
                  style={{backgroundColor: 'color-mix(in srgb, var(--ink) 20%, transparent)'}}
                />
                <span
                  className="block w-[82%] h-[1.5px] rounded-full self-start"
                  style={{backgroundColor: 'color-mix(in srgb, var(--ink) 26%, transparent)'}}
                />
              </>
            )}
          </span>
        </span>
      )}

      {/* Three tiny matching specks snapping free from the perforation seam */}
      {phase === 'rip' && (
        <span
          key={`specks-${nonce}`}
          aria-hidden="true"
          className="pointer-events-none absolute top-[29px] left-1/2 -translate-x-1/2 w-[30px] h-[10px] z-30"
        >
          <span
            className="absolute left-[4px] top-0 w-[2px] h-[2px] rounded-[0.5px]"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ink) 40%, var(--card-bg))',
              animation: 'stubSpeckLeft 260ms ease-out 25ms forwards',
            }}
          />
          <span
            className="absolute left-[14px] top-0 w-[1.8px] h-[1.8px] rounded-[0.5px]"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ink) 35%, var(--card-bg))',
              animation: 'stubSpeckMid 240ms ease-out 55ms forwards',
            }}
          />
          <span
            className="absolute right-[4px] top-0 w-[2px] h-[2px] rounded-[0.5px]"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ink) 40%, var(--card-bg))',
              animation: 'stubSpeckRight 280ms ease-out 85ms forwards',
            }}
          />
        </span>
      )}

      <style>{`
        @keyframes stubTearAway {
          0% {
            transform: translate(-50%, 0px) rotate(0deg) scale(1);
            opacity: 1;
          }
          26% {
            transform: translate(-52%, 3px) rotate(-11deg) scale(1.01);
            opacity: 1;
          }
          42% {
            transform: translate(-51%, 6px) rotate(-7deg) scale(1);
            opacity: 1;
          }
          100% {
            transform: translate(-46%, 28px) rotate(12deg) scale(0.82);
            opacity: 0;
          }
        }
        @keyframes stubSpeckLeft {
          0% { opacity: 0.85; transform: translate(0px, 0px) rotate(0deg); }
          100% { opacity: 0; transform: translate(-7px, 10px) rotate(-65deg); }
        }
        @keyframes stubSpeckMid {
          0% { opacity: 0.8; transform: translate(0px, 0px) rotate(0deg); }
          100% { opacity: 0; transform: translate(1px, 12px) rotate(45deg); }
        }
        @keyframes stubSpeckRight {
          0% { opacity: 0.85; transform: translate(0px, 0px) rotate(0deg); }
          100% { opacity: 0; transform: translate(8px, 9px) rotate(78deg); }
        }
      `}</style>
    </div>
  );
};
