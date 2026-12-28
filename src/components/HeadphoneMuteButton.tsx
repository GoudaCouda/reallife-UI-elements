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

type HpPhase = 'unmuted' | 'puttingOn' | 'clamped' | 'hmm' | 'muted' | 'takingOff';

/**
 * Compact, Snug Headphone Mute Button ("Living Button").
 * At rest, looks like an ordinary 36×36 notification bell button.
 * On click (mute):
 * 1. Two tiny minimal hands reach up just hugging the sides of the button and
 *    lower a snug pair of over-ear headphones flush onto the button's edges.
 * 2. Lets out a soft, pitched closed-mouth "hmm" hum with a tiny irritated dip.
 * 3. Hands tuck cleanly back away, leaving the snug headphones clamped on.
 * Incoming pings while muted are strictly silent with a tiny subtle rattle.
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

  useEffect(() => {
    if (muted && phase === 'unmuted') setPhase('muted');
    if (!muted && phase === 'muted') setPhase('unmuted');
  }, [muted, phase]);

  useEffect(() => {
    if (pingNonce === prevPingRef.current) return;
    prevPingRef.current = pingNonce;

    if (muted) {
      setRattle(true);
      const t = window.setTimeout(() => setRattle(false), 320);
      timersRef.current.push(t);
    } else {
      headphoneAudio.playPing();
      setRing(true);
      const t = window.setTimeout(() => setRing(false), 380);
      timersRef.current.push(t);
    }
  }, [pingNonce, muted]);

  const handleClick = () => {
    if (phase === 'puttingOn' || phase === 'clamped' || phase === 'hmm' || phase === 'takingOff') {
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

      setPhase('puttingOn');

      const tClamp = window.setTimeout(() => {
        setPhase('clamped');
        headphoneAudio.playHeadphonesOn();
      }, 190);

      const tHmm = window.setTimeout(() => {
        setPhase('hmm');
        headphoneAudio.playSigh();
      }, 310);

      const tDone = window.setTimeout(() => {
        setPhase('muted');
      }, 640);

      timersRef.current.push(tClamp, tHmm, tDone);
    } else {
      onChange(false);
      headphoneAudio.playHeadphonesOff();
      if (prefersReduced) {
        setPhase('unmuted');
        return;
      }
      setPhase('takingOff');
      const tDone = window.setTimeout(() => setPhase('unmuted'), 240);
      timersRef.current.push(tDone);
    }
  };

  const showHands = phase === 'puttingOn' || phase === 'clamped' || phase === 'takingOff';
  const showHeadphones = phase !== 'unmuted';

  const hpY =
    phase === 'puttingOn'
      ? -11
      : phase === 'takingOff'
        ? -13
        : 0;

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
          phase === 'clamped'
            ? 'hpSnugDip 180ms cubic-bezier(0.22, 1.35, 0.36, 1) forwards'
            : rattle
              ? 'hpSmallRattle 280ms ease-in-out'
              : ring
                ? 'hpBellRing 360ms ease-out'
                : 'none',
      }}
    >
      {/* Bell icon with tiny headphones fitted RIGHT ON THE BELL */}
      <span className="relative inline-flex items-center justify-center w-[20px] h-[20px] overflow-visible">
        <Bell
          className="w-[15px] h-[15px] relative z-10 transition-opacity duration-200"
          strokeWidth={1.8}
          style={{opacity: muted ? 0.6 : 1}}
        />

        {/* Miniature fitted headphones hugging the actual 15px bell icon */}
        {showHeadphones && (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 20"
            className="pointer-events-none absolute left-1/2 top-1/2 w-[22px] h-[18px] overflow-visible z-20"
            style={{
              transform: `translate(-50%, calc(-50% + ${hpY}px))`,
              opacity: phase === 'takingOff' ? 0 : 1,
              transition:
                phase === 'clamped'
                  ? 'transform 140ms cubic-bezier(0.2, 0.9, 0.25, 1.15)'
                  : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
            }}
          >
            {/* Thin headband curving tightly over the bell crown */}
            <path
              d="M3.2 12 C3.2 2.2, 20.8 2.2, 20.8 12"
              fill="none"
              stroke="var(--ink, #111113)"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            {/* Tiny ear cups clamped directly against both sides of the bell */}
            <rect x="1.1" y="9.5" width="3.4" height="6.2" rx="1.6" fill="var(--ink, #111113)" />
            <rect x="19.5" y="9.5" width="3.4" height="6.2" rx="1.6" fill="var(--ink, #111113)" />

            {/* Tiny hands gripping the ear cups briefly as they slide onto the bell */}
            {showHands && (
              <>
                <circle cx="-0.6" cy="12.6" r="1.5" fill="var(--ink, #111113)" />
                <circle cx="24.6" cy="12.6" r="1.5" fill="var(--ink, #111113)" />
              </>
            )}
          </svg>
        )}
      </span>

      <style>{`
        @keyframes hpSnugDip {
          0% { transform: translateY(0px); }
          45% { transform: translateY(2px) scale(1.03, 0.96); }
          100% { transform: translateY(0px); }
        }
        @keyframes hpSmallRattle {
          0%, 100% { transform: translateX(0px); }
          25% { transform: translateX(-1.5px); }
          55% { transform: translateX(1.5px); }
          80% { transform: translateX(-1px); }
        }
        @keyframes hpBellRing {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(9deg); }
          55% { transform: rotate(-8deg); }
          80% { transform: rotate(3deg); }
        }
      `}</style>
    </button>
  );
};
