import React, {useCallback, useEffect, useRef, useState} from 'react';
import {getawayAudio} from '../lib/getawayAudio';

export type DoorLogoutPhase =
  | 'idle'
  | 'sprout'
  | 'rev'
  | 'windup'
  | 'cruise'
  | 'exit';

export interface DoorLogoutButtonProps {
  /** Fired right after the button drives off the right edge of the page. */
  onLogout?: () => void;
  /** Optional phase callback so the host page can pan & stream road lines as you drive with it. */
  onPhaseChange?: (phase: DoorLogoutPhase) => void;
  /** Button text at rest. */
  label?: string;
  /** Toggle synthesized wheel, rev, gear-shift, and Doppler WebAudio Foley. */
  soundEnabled?: boolean;
  className?: string;
}

/** Crisp 5-spoke machined alloy wheel SVG with rubber tire, sidewall highlight, and brake cavity */
const AlloyWheel: React.FC<{
  spinState: 'still' | 'rev' | 'cruise' | 'exit';
  gradId: string;
}> = ({spinState, gradId}) => {
  const spinAnim =
    spinState === 'exit'
      ? 'getawayWheelSpin 95ms linear infinite'
      : spinState === 'cruise'
        ? 'getawayWheelSpin 190ms linear infinite'
        : spinState === 'rev'
          ? 'getawayWheelSpin 460ms ease-in-out infinite'
          : 'none';

  return (
    <svg
      viewBox="0 0 24 24"
      className="w-[16px] h-[16px] block"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${gradId}-rim`} cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#f5f6f8" />
          <stop offset="65%" stopColor="#b4b9c4" />
          <stop offset="100%" stopColor="#727885" />
        </radialGradient>
        <radialGradient id={`${gradId}-tire`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#353944" />
          <stop offset="55%" stopColor="#1b1d23" />
          <stop offset="100%" stopColor="#0e1014" />
        </radialGradient>
      </defs>

      {/* Outer rubber tire */}
      <circle cx="12" cy="12" r="11.2" fill={`url(#${gradId}-tire)`} />
      {/* Subtle tire sidewall highlight groove */}
      <circle
        cx="12"
        cy="12"
        r="9.3"
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="0.65"
      />
      {/* Dark wheel barrel / brake cavity */}
      <circle cx="12" cy="12" r="7.2" fill="#181a20" />

      {/* Rotating 5-spoke machined alloy face */}
      <g
        style={{
          transformOrigin: '12px 12px',
          animation: spinAnim,
        }}
      >
        {/* Outer machined lip ring */}
        <circle
          cx="12"
          cy="12"
          r="6.7"
          fill="none"
          stroke={`url(#${gradId}-rim)`}
          strokeWidth="1.2"
        />
        {/* Five sculpted alloy spokes */}
        {[0, 72, 144, 216, 288].map((deg) => (
          <path
            key={deg}
            d="M11.1 12 L10.7 5.8 L13.3 5.8 L12.9 12 Z"
            fill={`url(#${gradId}-rim)`}
            transform={`rotate(${deg} 12 12)`}
          />
        ))}
        {/* Tiny center hub cap + lug accent */}
        <circle cx="12" cy="12" r="2.2" fill={`url(#${gradId}-rim)`} />
        <circle cx="12" cy="12" r="0.9" fill="#373c46" />
      </g>
    </svg>
  );
};

/**
 * Playful Getaway Logout Button with tucked 5-spoke alloy wheels & chase-cam ride-along motion.
 * At rest, renders as a completely plain, standard "Log out" button.
 * On click:
 * 1. Wheel wells open subtly along the underside and two sculpted 5-spoke alloy wheels
 *    pop cleanly down onto the road hairline below it.
 * 2. Flush micro headlight & taillight lenses turn on while the button does a cheeky
 *    double-rev with soft exhaust puffs.
 * 3. Quick pull-back anticipation flares the brake lights and chirps the tires.
 * 4. Cruise phase mimics riding alongside it (road-bump suspension bounce, spinning rims,
 *    streaming speed lines & exhaust trail while the host header scrolls its road markings).
 * 5. Second-gear surge blasts it cleanly off the right edge of the page.
 */
export const DoorLogoutButton: React.FC<DoorLogoutButtonProps> = ({
  onLogout,
  onPhaseChange,
  label = 'Log out',
  soundEnabled = true,
  className = '',
}) => {
  const [phase, setPhase] = useState<DoorLogoutPhase>('idle');
  const [puffTick, setPuffTick] = useState(0);
  const timersRef = useRef<number[]>([]);
  const onLogoutRef = useRef(onLogout);
  const onPhaseRef = useRef(onPhaseChange);
  onLogoutRef.current = onLogout;
  onPhaseRef.current = onPhaseChange;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    getawayAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const updatePhase = useCallback((next: DoorLogoutPhase) => {
    setPhase(next);
    onPhaseRef.current?.(next);
  }, []);

  const handleClick = () => {
    if (phase !== 'idle') return;
    clearTimers();
    getawayAudio.unlock();

    // 1. Wheels deploy into tucked wheel arches and settle onto the road line
    updatePhase('sprout');
    setPuffTick(0);
    getawayAudio.playWheelPop(0);
    getawayAudio.playWheelPop(0.065);

    // 2. Cheeky double-rev with soft exhaust puffs
    const tRev = window.setTimeout(() => {
      updatePhase('rev');
      getawayAudio.playEngineRev();
      setPuffTick(1);
    }, 240);

    const tPuff2 = window.setTimeout(() => {
      setPuffTick(2);
    }, 430);

    // 3. Brake-squat anticipation + tire chirp begins
    const tWindup = window.setTimeout(() => {
      updatePhase('windup');
      getawayAudio.playPeelOut();
    }, 620);

    // 4. Window-view cruise phase: car stays locked sharp in frame as background rushes left
    const tCruise = window.setTimeout(() => {
      updatePhase('cruise');
      setPuffTick(3);
    }, 710);

    const tPuff4 = window.setTimeout(() => {
      setPuffTick(4);
    }, 930);

    const tPuff5 = window.setTimeout(() => {
      setPuffTick(5);
    }, 1150);

    const tPuff6 = window.setTimeout(() => {
      setPuffTick(6);
    }, 1320);

    // 5. Final surge: pull cleanly off the right edge of the page
    const tExit = window.setTimeout(() => {
      updatePhase('exit');
      setPuffTick(7);
    }, 1420);

    // 6. Cleanly off-screen -> finish logout
    const tDone = window.setTimeout(() => {
      updatePhase('idle');
      setPuffTick(0);
      onLogoutRef.current?.();
    }, 1900);

    timersRef.current.push(
      tRev,
      tPuff2,
      tWindup,
      tCruise,
      tPuff4,
      tPuff5,
      tPuff6,
      tExit,
      tDone,
    );
  };

  const isActive = phase !== 'idle';
  const showWheels = phase !== 'idle';
  const isRevving = phase === 'rev';
  const isWindup = phase === 'windup';
  const isCruising = phase === 'cruise';
  const isExiting = phase === 'exit';
  const isRolling = isCruising || isExiting;

  const wheelSpinState: 'still' | 'rev' | 'cruise' | 'exit' = isExiting
    ? 'exit'
    : isCruising
      ? 'cruise'
      : isRevving
        ? 'rev'
        : 'still';

  // Car stays locked & sharp in camera frame during cruise; blasts off right on exit
  const vehicleTransform = isExiting
    ? 'translateX(100vw) translateY(2px) rotate(-1.6deg)'
    : isCruising
      ? 'translateX(0px) translateY(2px) rotate(-0.8deg)'
      : isWindup
        ? 'translateX(-11px) translateY(2px) rotate(-3.8deg)'
        : showWheels
          ? 'translateX(0px) translateY(2px)'
          : 'translateX(0px) translateY(0px)';

  const vehicleTransition = isExiting
    ? 'transform 460ms cubic-bezier(0.55, 0.02, 0.88, 0.28)'
    : isCruising
      ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
      : isWindup
        ? 'transform 85ms cubic-bezier(0.22, 1, 0.36, 1)'
        : 'transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1)';

  return (
    <div className={`relative inline-flex h-[34px] items-center overflow-visible ${className}`}>
      {/* Inline directional horizontal motion-blur filter applied strictly on turbo exit */}
      <svg aria-hidden="true" className="absolute w-0 h-0 pointer-events-none">
        <defs>
          <filter id="getawayCarBlur" x="-25%" y="-15%" width="150%" height="130%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.6 0" />
          </filter>
        </defs>
      </svg>

      {/* Invisible spacer keeps header layout rock steady */}
      <span
        aria-hidden="true"
        className="invisible px-3.5 text-[13px] font-medium whitespace-nowrap"
      >
        {label}
      </span>

      {/* Moving wheeled button vehicle */}
      <button
        type="button"
        onClick={handleClick}
        disabled={isActive}
        aria-label={label}
        className="focus-ring absolute inset-0 rounded-[8px] px-3.5 inline-flex items-center justify-center text-[13px] font-medium cursor-pointer disabled:cursor-default select-none overflow-visible hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
        style={{
          color: 'var(--ink)',
          border: '1px solid color-mix(in srgb, var(--ink) 14%, transparent)',
          backgroundColor: 'var(--card-bg)',
          boxShadow: showWheels
            ? '0 3px 8px -3px rgba(0, 0, 0, 0.16)'
            : '0 1px 1px rgba(17, 17, 19, 0.04)',
          borderBottomLeftRadius: showWheels ? '5px' : '8px',
          borderBottomRightRadius: showWheels ? '6px' : '8px',
          transform: vehicleTransform,
          transition: vehicleTransition,
          filter: isExiting ? 'url(#getawayCarBlur)' : 'none',
          zIndex: isActive ? 40 : 1,
        }}
      >
        {/* Subtle suspension body animation (idle rev rumble -> cruising road bump bounce) */}
        <span
          className="relative w-full h-full inline-flex items-center justify-center"
          style={{
            animation: isRolling
              ? 'getawayRoadBounce 165ms ease-in-out infinite'
              : isRevving
                ? 'getawayRevRumble 360ms ease-in-out both'
                : 'none',
          }}
        >

          {/* Grounded contact shadow directly beneath both tires */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[4px] right-[4px] -bottom-[11px] h-[3px] rounded-full transition-opacity duration-200"
            style={{
              opacity: showWheels ? 0.28 : 0,
              background:
                'radial-gradient(ellipse at center, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0) 76%)',
            }}
          />

          <span className="relative z-10 whitespace-nowrap">{label}</span>

          {/* Flush micro headlight lens tucked on right bumper + soft forward beam */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[15px] bottom-[7px] flex items-center transition-opacity duration-150"
            style={{opacity: showWheels ? 1 : 0}}
          >
            <span
              className="w-[3px] h-[6px] rounded-r-full"
              style={{
                backgroundColor: '#fef08a',
                boxShadow: '0 0 6px rgba(250, 204, 21, 0.95)',
              }}
            />
            <span
              className="w-[34px] h-[20px] -ml-[1px]"
              style={{
                opacity: isRolling || isRevving || isWindup ? 0.56 : 0.28,
                background:
                  'linear-gradient(90deg, rgba(254, 240, 138, 0.65) 0%, rgba(254, 240, 138, 0) 100%)',
                clipPath: 'polygon(0% 34%, 100% 0%, 100% 100%, 0% 66%)',
              }}
            />
          </span>

          {/* Flush micro taillight lens on left bumper (flares bright red on launch windup) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[15px] bottom-[7px] w-[2.8px] h-[6.5px] rounded-l-full transition-all duration-150"
            style={{
              opacity: showWheels ? 0.95 : 0,
              backgroundColor: isWindup ? '#ff4d4d' : '#dc2626',
              boxShadow: isWindup
                ? '0 0 9px rgba(239, 68, 68, 0.95)'
                : '0 0 4px rgba(220, 38, 38, 0.55)',
            }}
          />

          {/* Tiny soft drifting exhaust puffs behind the rear wheel */}
          {puffTick > 0 && (
            <span
              key={`puff-${puffTick}`}
              aria-hidden="true"
              className="pointer-events-none absolute -left-[22px] -bottom-[2px] w-[9px] h-[9px] rounded-full"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--ink) 20%, transparent)',
                animation: isRolling
                  ? 'getawayExhaustFast 290ms ease-out forwards'
                  : 'getawayExhaust 360ms ease-out forwards',
              }}
            />
          )}

          {/* Rear wheel well arch + tucked 5-spoke alloy wheel */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[6px] -bottom-[11px] flex flex-col items-center justify-end"
            style={{
              width: '20px',
              height: '18px',
            }}
          >
            {/* Dark curved wheel-arch recess cut into the lower bumper */}
            <span
              className="absolute top-[1px] left-0 right-0 h-[10px] rounded-t-full transition-opacity duration-150"
              style={{
                opacity: showWheels ? 1 : 0,
                backgroundColor: 'color-mix(in srgb, var(--ink) 16%, var(--card-bg))',
                boxShadow: 'inset 0 2px 3px rgba(0,0,0,0.22)',
              }}
            />
            <span
              className="relative z-10"
              style={{
                transform: showWheels ? 'scale(1)' : 'scale(0) translateY(-6px)',
                opacity: showWheels ? 1 : 0,
                transition:
                  'transform 190ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 120ms ease',
              }}
            >
              <AlloyWheel spinState={wheelSpinState} gradId="gwRear" />
            </span>
          </span>

          {/* Front wheel well arch + tucked 5-spoke alloy wheel */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[6px] -bottom-[11px] flex flex-col items-center justify-end"
            style={{
              width: '20px',
              height: '18px',
            }}
          >
            <span
              className="absolute top-[1px] left-0 right-0 h-[10px] rounded-t-full transition-opacity duration-150"
              style={{
                opacity: showWheels ? 1 : 0,
                backgroundColor: 'color-mix(in srgb, var(--ink) 16%, var(--card-bg))',
                boxShadow: 'inset 0 2px 3px rgba(0,0,0,0.22)',
              }}
            />
            <span
              className="relative z-10"
              style={{
                transform: showWheels ? 'scale(1)' : 'scale(0) translateY(-6px)',
                opacity: showWheels ? 1 : 0,
                transition:
                  'transform 190ms cubic-bezier(0.34, 1.56, 0.64, 1) 60ms, opacity 120ms ease 60ms',
              }}
            >
              <AlloyWheel spinState={wheelSpinState} gradId="gwFront" />
            </span>
          </span>
        </span>
      </button>

      <style>{`
        @keyframes getawayWheelSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes getawayRevRumble {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          20% { transform: translateY(-1px) rotate(-2.5deg); }
          38% { transform: translateY(0.4px) rotate(-0.6deg); }
          58% { transform: translateY(-1.3px) rotate(-3.4deg); }
          78% { transform: translateY(0.4px) rotate(-0.5deg); }
        }
        @keyframes getawayRoadBounce {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-0.9px); }
        }
        @keyframes getawayExhaust {
          0% { opacity: 0.72; transform: translate(0px, 0px) scale(0.7); }
          100% { opacity: 0; transform: translate(-18px, -9px) scale(1.9); }
        }
        @keyframes getawayExhaustFast {
          0% { opacity: 0.68; transform: translate(0px, 0px) scale(0.75); }
          100% { opacity: 0; transform: translate(-36px, -6px) scale(2.1); }
        }
      `}</style>
    </div>
  );
};
