import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Bell} from 'lucide-react';
import {headphoneAudio} from '../lib/headphoneAudio';

export interface HeadphoneMuteButtonProps {
  /** Whether notifications are currently muted (wearing headphones). */
  muted: boolean;
  /** Toggle callback. */
  onChange: (nextMuted: boolean) => void;
  /** Incrementing signal for incoming notification pings. */
  pingNonce?: number;
  /** Toggle WebAudio Foley feedback. */
  soundEnabled?: boolean;
  className?: string;
}

type HpPhase = 'unmuted' | 'reaching' | 'clamping' | 'sigh' | 'muted' | 'removing';

/**
 * Grumpy Headphone Mute Button ("Living Button").
 * At rest, looks like an ordinary 36×36 notification bell button.
 * On click (mute):
 * 1. Little arms quietly slide out (no dramatic pop!) lifting a pair of headphones overhead.
 * 2. Firmly clamps the headphones down onto both sides with an annoyed little huff dip.
 * 3. Lets out a tiny tired sigh wisp, then tucks the arms back away leaving the headphones on.
 * Incoming pings while muted are strictly silent with just a tiny irritated rattle.
 */
export const HeadphoneMuteButton: React.FC<HeadphoneMuteButtonProps> = ({
  muted,
  onChange,
  pingNonce = 0,
  soundEnabled = true,
  className = '',
}) => {
  const [phase, setPhase] = useState<HpPhase>(muted ? 'muted' : 'unmuted');
  const [rattle, setRattle] = useState(false);
  const [ring, setRing] = useState(false);
  const prevPingRef = useRef(pingNonce);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    headphoneAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  // Sync external muted changes gently if idle
  useEffect(() => {
    if (muted && phase === 'unmuted') setPhase('muted');
    if (!muted && phase === 'muted') setPhase('unmuted');
  }, [muted, phase]);

  // React to incoming notifications: audible bell when unmuted, strictly silent annoyed rattle when muted
  useEffect(() => {
    if (pingNonce === prevPingRef.current) return;
    prevPingRef.current = pingNonce;

    if (muted) {
      setRattle(true);
      const t = window.setTimeout(() => setRattle(false), 380);
      timersRef.current.push(t);
    } else {
      headphoneAudio.playPing();
      setRing(true);
      const t = window.setTimeout(() => setRing(false), 420);
      timersRef.current.push(t);
    }
  }, [pingNonce, muted]);

  const handleClick = () => {
    if (phase === 'reaching' || phase === 'clamping' || phase === 'sigh' || phase === 'removing') {
      return;
    }
    headphoneAudio.unlock();
    clearTimers();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!muted) {
      onChange(true);
      if (prefersReduced) {
        headphoneAudio.playHeadphonesOn();
        setPhase('muted');
        return;
      }

      // 1. Quiet arms slide up holding headphones (no pop sound!)
      setPhase('reaching');

      // 2. Clamp headphones down firmly
      const tClamp = window.setTimeout(() => {
        setPhase('clamping');
        headphoneAudio.playHeadphonesOn();
      }, 280);

      // 3. Little tired sigh wisp
      const tSigh = window.setTimeout(() => {
        setPhase('sigh');
        headphoneAudio.playSigh();
      }, 480);

      // 4. Tuck arms away, keep headphones on
      const tDone = window.setTimeout(() => {
        setPhase('muted');
      }, 980);

      timersRef.current.push(tClamp, tSigh, tDone);
    } else {
      onChange(false);
      headphoneAudio.playHeadphonesOff();
      if (prefersReduced) {
        setPhase('unmuted');
        return;
      }
      setPhase('removing');
      const tDone = window.setTimeout(() => {
        setPhase('unmuted');
      }, 320);
      timersRef.current.push(tDone);
    }
  };

  const showArms =
    phase === 'reaching' || phase === 'clamping' || phase === 'sigh' || phase === 'removing';
  const showHeadphones =
    phase === 'reaching' ||
    phase === 'clamping' ||
    phase === 'sigh' ||
    phase === 'muted' ||
    phase === 'removing';

  const hpTransform =
    phase === 'reaching'
      ? 'translateY(-16px) scale(1.06)'
      : phase === 'removing'
        ? 'translateY(-18px) scale(0.92)'
        : 'translateY(0px) scale(1)';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={muted}
      aria-label={muted ? 'Unmute notifications' : 'Mute notifications'}
      className={`focus-ring relative w-[36px] h-[36px] rounded-[9px] inline-flex items-center justify-center cursor-pointer select-none overflow-visible transition-colors ${className}`}
      style={{
        backgroundColor: 'var(--card-bg, #ffffff)',
        border: '1px solid var(--card-border, rgba(17, 17, 19, 0.08))',
        color: muted ? 'var(--ink-subtle, #8c8e96)' : 'var(--ink, #111113)',
        animation:
          phase === 'clamping'
            ? 'hpClampDip 200ms cubic-bezier(0.22, 1.35, 0.36, 1) forwards'
            : rattle
              ? 'hpAnnoyedRattle 340ms ease-in-out'
              : ring
                ? 'hpBellRing 380ms ease-out'
                : 'none',
      }}
    >
      {/* Bell icon inside */}
      <Bell className="w-4 h-4 relative z-10" strokeWidth={1.8} />

      {/* Quiet little arms sliding out smoothly (zero pop noise!) */}
      {showArms && (
        <>
          <svg
            aria-hidden="true"
            viewBox="0 0 22 30"
            className="pointer-events-none absolute -left-[12px] top-[0px] w-[18px] h-[26px] overflow-visible z-20"
            style={{
              color: 'var(--ink, #111113)',
              transformOrigin: '16px 22px',
              transform:
                phase === 'reaching' || phase === 'removing'
                  ? 'rotate(12deg) translateY(-4px)'
                  : 'rotate(28deg) translateY(2px)',
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
              animation:
                phase === 'sigh'
                  ? 'hpArmDrop 420ms ease-in-out forwards'
                  : 'hpArmSlide 200ms ease-out forwards',
            }}
          >
            <path
              d="M16 22 Q6 14 10 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="10" cy="4" r="1.8" fill="currentColor" />
          </svg>

          <svg
            aria-hidden="true"
            viewBox="0 0 22 30"
            className="pointer-events-none absolute -right-[12px] top-[0px] w-[18px] h-[26px] overflow-visible z-20"
            style={{
              color: 'var(--ink, #111113)',
              transformOrigin: '6px 22px',
              transform:
                phase === 'reaching' || phase === 'removing'
                  ? 'rotate(-12deg) translateY(-4px)'
                  : 'rotate(-28deg) translateY(2px)',
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
              animation:
                phase === 'sigh'
                  ? 'hpArmDrop 420ms ease-in-out forwards'
                  : 'hpArmSlide 200ms ease-out forwards',
            }}
          >
            <path
              d="M6 22 Q16 14 12 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="12" cy="4" r="1.8" fill="currentColor" />
          </svg>
        </>
      )}

      {/* Minimalist monochrome over-ear headphones clamped squarely over the button */}
      {showHeadphones && (
        <svg
          aria-hidden="true"
          viewBox="0 0 48 34"
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-[8px] w-[48px] h-[34px] overflow-visible z-30"
          style={{
            transform: `translateX(-50%) ${hpTransform}`,
            opacity: phase === 'removing' ? 0 : 1,
            transition:
              phase === 'clamping'
                ? 'transform 160ms cubic-bezier(0.2, 0.9, 0.25, 1.15)'
                : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease',
          }}
        >
          {/* Headband arch */}
          <path
            d="M7 22 C7 5, 41 5, 41 22"
            fill="none"
            stroke="var(--ink, #111113)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Left ear cup */}
          <rect
            x="2.5"
            y="18"
            width="6.5"
            height="13"
            rx="3"
            fill="var(--ink, #111113)"
          />
          {/* Right ear cup */}
          <rect
            x="39"
            y="18"
            width="6.5"
            height="13"
            rx="3"
            fill="var(--ink, #111113)"
          />
        </svg>
      )}

      {/* Subtle tiny sigh puff drifting out right after clamping */}
      {phase === 'sigh' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-[8px] bottom-[5px] w-[7px] h-[4px] rounded-full z-30"
          style={{
            backgroundColor: 'var(--ink-subtle, #8c8e96)',
            animation: 'hpSighPuff 480ms ease-out forwards',
          }}
        />
      )}

      <style>{`
        @keyframes hpArmSlide {
          0% { opacity: 0; transform: scale(0.75); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes hpArmDrop {
          0% { opacity: 1; }
          60% { opacity: 0.7; }
          100% { opacity: 0; }
        }
        @keyframes hpClampDip {
          0% { transform: translateY(0px) scale(1, 1); }
          45% { transform: translateY(2.5px) scale(1.04, 0.94); }
          100% { transform: translateY(0px) scale(1, 1); }
        }
        @keyframes hpSighPuff {
          0% { opacity: 0; transform: translate(0px, 0px) scale(0.6); }
          25% { opacity: 0.5; }
          100% { opacity: 0; transform: translate(16px, 5px) scale(2.1); }
        }
        @keyframes hpAnnoyedRattle {
          0%, 100% { transform: translateX(0px); }
          25% { transform: translateX(-2px); }
          55% { transform: translateX(2px); }
          80% { transform: translateX(-1px); }
        }
        @keyframes hpBellRing {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(10deg); }
          55% { transform: rotate(-9deg); }
          80% { transform: rotate(4deg); }
        }
      `}</style>
    </button>
  );
};
