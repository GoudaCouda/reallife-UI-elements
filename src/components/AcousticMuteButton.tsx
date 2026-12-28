import React, {useEffect, useRef, useState} from 'react';
import {muteAudio} from '../lib/muteAudio';

export interface AcousticMuteButtonProps {
  /** Whether notifications are currently muted (acoustic dome sealed down). */
  muted: boolean;
  /** Toggle muted state. */
  onChange: (nextMuted: boolean) => void;
  /** Incrementing signal representing an incoming notification ping. */
  pingNonce?: number;
  /** Optional subtle unread badge dot count (shown only when unmuted or softly dimmed under dome). */
  unreadCount?: number;
  /** Toggle WebAudio Foley feedback. */
  soundEnabled?: boolean;
  className?: string;
}

/**
 * Minimalist Acoustic Dome / Cloche Notification Mute Control.
 * At rest (unmuted), looks like a completely ordinary 32×32 navbar bell button.
 * Clicking drops a tiny snug sound-isolation dome straight down over the bell with
 * a damped air-seal bounce and soft fwump. Incoming notifications while muted are
 * strictly silent and visually rattle a delicate hairline ring around the dome.
 */
export const AcousticMuteButton: React.FC<AcousticMuteButtonProps> = ({
  muted,
  onChange,
  pingNonce = 0,
  unreadCount = 0,
  soundEnabled = true,
  className = '',
}) => {
  const [pulsePhase, setPulsePhase] = useState<'idle' | 'ring' | 'blocked'>('idle');
  const [pulseKey, setPulseKey] = useState(0);
  const [settling, setSettling] = useState(false);
  const [hovered, setHovered] = useState(false);

  const prevPingRef = useRef(pingNonce);
  const prevMutedRef = useRef(muted);
  const timerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    muteAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    };
  }, []);

  // Trigger brief settle bounce animation when muted state changes externally
  useEffect(() => {
    if (muted !== prevMutedRef.current) {
      prevMutedRef.current = muted;
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      setSettling(true);
      settleTimerRef.current = window.setTimeout(() => setSettling(false), 680);
    }
  }, [muted]);

  // React to incoming notifications: crisp bell chime when open, strictly silent dome rattle when muted
  useEffect(() => {
    if (pingNonce === prevPingRef.current) return;
    prevPingRef.current = pingNonce;

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setPulseKey((k) => k + 1);

    if (muted) {
      // Strictly silent — NO notification sound while muted!
      setPulsePhase('blocked');
      timerRef.current = window.setTimeout(() => setPulsePhase('idle'), 520);
    } else {
      muteAudio.playPing();
      setPulsePhase('ring');
      timerRef.current = window.setTimeout(() => setPulsePhase('idle'), 620);
    }
  }, [pingNonce, muted]);

  const handleToggle = () => {
    muteAudio.unlock();
    const next = !muted;
    if (next) {
      muteAudio.playDomeSeal();
    } else {
      muteAudio.playDomeLift();
    }
    onChange(next);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={muted ? 'Unmute notifications' : 'Mute notifications'}
      aria-pressed={muted}
      className={`focus-ring relative w-[34px] h-[34px] rounded-[8px] inline-flex items-center justify-center cursor-pointer transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06] overflow-visible select-none ${className}`}
      style={{color: 'var(--ink)'}}
    >
      {/* Subtle left & right side arcs (replaces full circular ring for calmer visual feedback) */}
      {pulsePhase !== 'idle' && (
        <svg
          key={`pulse-${pulseKey}`}
          viewBox="0 0 34 34"
          className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
          fill="none"
          aria-hidden="true"
        >
          <path
            d={pulsePhase === 'blocked' ? 'M 5.6 13.5 A 7 7 0 0 0 5.6 20.5' : 'M 6.2 12.6 A 8.5 8.5 0 0 0 6.2 21.4'}
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            style={{
              transformOrigin: '17px 17px',
              animation:
                pulsePhase === 'blocked'
                  ? 'sideArcBlockedL 420ms ease-out forwards'
                  : 'sideArcOpenL 480ms ease-out forwards',
            }}
          />
          <path
            d={pulsePhase === 'blocked' ? 'M 28.4 13.5 A 7 7 0 0 1 28.4 20.5' : 'M 27.8 12.6 A 8.5 8.5 0 0 1 27.8 21.4'}
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            style={{
              transformOrigin: '17px 17px',
              animation:
                pulsePhase === 'blocked'
                  ? 'sideArcBlockedR 420ms ease-out forwards'
                  : 'sideArcOpenR 480ms ease-out forwards',
            }}
          />
        </svg>
      )}

      {/* Ordinary minimalist bell icon underneath (swings lightly on live ping, barely twitches under dome) */}
      <svg
        viewBox="0 0 24 24"
        className="w-[17px] h-[17px] overflow-visible transition-opacity duration-250"
        fill="none"
        aria-hidden="true"
        style={{
          opacity: muted ? 0.36 : 0.88,
          transformOrigin: '12px 4px',
          animation:
            pulsePhase === 'ring'
              ? 'bellSwing 520ms cubic-bezier(0.22, 1, 0.36, 1)'
              : pulsePhase === 'blocked'
                ? 'bellMuffledTwitch 320ms ease-in-out'
                : 'none',
        }}
      >
        <path
          d="M18 16H6l1.3-1.8c.45-.62.7-1.36.7-2.12V10a4 4 0 0 1 8 0v2.08c0 .76.25 1.5.7 2.12L18 16Z"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M10.2 18.6a2 2 0 0 0 3.6 0"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
      </svg>

      {/* Quiet tiny unread dot on bell corner when unmuted & has unread items */}
      {unreadCount > 0 && !muted && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-[6px] right-[6px] w-[6px] h-[6px] rounded-full bg-[#e03c14]"
        />
      )}

      {/* Tiny Snug Acoustic Dome / Cloche — full crispness on seal/hover/blocked ping, softens quietly at rest so it never distracts 24/7 */}
      <svg
        viewBox="0 0 34 34"
        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
        fill="none"
        aria-hidden="true"
        style={{
          opacity: !muted
            ? 0
            : settling || hovered || pulsePhase === 'blocked'
              ? 0.92
              : 0.38,
          transform: muted ? 'translateY(0px) scaleY(1)' : 'translateY(-13px) scaleY(0.96)',
          transition: muted
            ? 'transform 260ms cubic-bezier(0.18, 1.24, 0.34, 1), opacity 380ms ease-out'
            : 'transform 200ms cubic-bezier(0.4, 0, 1, 1), opacity 140ms ease-in',
          animation:
            pulsePhase === 'blocked'
              ? 'domeRattle 300ms ease-in-out'
              : settling && muted
                ? 'domeAirSettle 320ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'none',
        }}
      >
        <defs>
          <linearGradient id="clocheGlass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.1" />
            <stop offset="55%" stopColor="currentColor" stopOpacity="0.03" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.08" />
          </linearGradient>
        </defs>

        {/* Small top finial handle knob */}
        <circle cx="17" cy="4.6" r="1.15" fill="currentColor" opacity="0.65" />

        {/* Rounded lightweight acoustic bell-jar dome shell */}
        <path
          d="M 6.8 25 V 16.4 A 10.2 10.2 0 0 1 27.2 16.4 V 25 Z"
          fill="url(#clocheGlass)"
          stroke="currentColor"
          strokeWidth="1.0"
          strokeLinejoin="round"
          opacity="0.72"
        />

        {/* Delicate vertical curved specular highlight on dome glass */}
        <path
          d="M 10.4 21.6 V 16.7 A 6.6 6.6 0 0 1 14.3 10.4"
          stroke="currentColor"
          strokeWidth="0.85"
          strokeLinecap="round"
          opacity="0.2"
        />

        {/* Slim base gasket seal bar beneath bell */}
        <rect
          x="5.6"
          y="25"
          width="22.8"
          height="1.4"
          rx="0.7"
          fill="currentColor"
          opacity="0.7"
        />
      </svg>

      <style>{`
        @keyframes bellSwing {
          0% { transform: rotate(0deg); }
          20% { transform: rotate(8.5deg); }
          42% { transform: rotate(-7deg); }
          64% { transform: rotate(4deg); }
          82% { transform: rotate(-2deg); }
          100% { transform: rotate(0deg); }
        }
        @keyframes bellMuffledTwitch {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-0.9px); }
          55% { transform: translateX(0.9px); }
          80% { transform: translateX(-0.4px); }
        }
        @keyframes domeRattle {
          0%, 100% { transform: translate(0, 0); }
          22% { transform: translate(-1px, -0.3px); }
          48% { transform: translate(1px, 0px); }
          74% { transform: translate(-0.5px, -0.1px); }
        }
        @keyframes domeAirSettle {
          0% { transform: translateY(0) scaleY(1); }
          35% { transform: translateY(1px) scaleY(0.95); }
          70% { transform: translateY(-0.5px) scaleY(1.015); }
          100% { transform: translateY(0) scaleY(1); }
        }
        @keyframes sideArcOpenL {
          0% { opacity: 0.55; transform: translateX(1.5px) scaleY(0.88); }
          100% { opacity: 0; transform: translateX(-4.5px) scaleY(1.1); }
        }
        @keyframes sideArcOpenR {
          0% { opacity: 0.55; transform: translateX(-1.5px) scaleY(0.88); }
          100% { opacity: 0; transform: translateX(4.5px) scaleY(1.1); }
        }
        @keyframes sideArcBlockedL {
          0% { opacity: 0.5; transform: translateX(0.5px); }
          45% { opacity: 0.25; transform: translateX(-1.2px); }
          100% { opacity: 0; transform: translateX(-1.2px); }
        }
        @keyframes sideArcBlockedR {
          0% { opacity: 0.5; transform: translateX(-0.5px); }
          45% { opacity: 0.25; transform: translateX(1.2px); }
          100% { opacity: 0; transform: translateX(1.2px); }
        }
      `}</style>
    </button>
  );
};
