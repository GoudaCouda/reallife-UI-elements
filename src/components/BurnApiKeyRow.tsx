import React, {useCallback, useEffect, useRef, useState} from 'react';
import {burnAudio} from '../lib/burnAudio';

export type BurnKeyPhase = 'idle' | 'charging' | 'firing' | 'burning' | 'revoked';

export interface BurnApiKeyRowProps {
  /** Human-readable name for this key (e.g. "Production server"). */
  label: string;
  /** Masked API key string rendered inside the burnable slip. */
  maskedKey: string;
  /** Optional subtle metadata shown beside the label (e.g. "Last used 2m ago"). */
  meta?: string;
  /** Controlled revoked flag; resets smoothly when toggled back to false. */
  revoked?: boolean;
  /** Fired right after the key finishes burning to ash. */
  onRevoke?: () => void;
  /** Button label; the first character dynamically heats up & fires at the key. Defaults to "Revoke". */
  actionLabel?: string;
  /** Toggle synthesized burn WebAudio Foley. */
  soundEnabled?: boolean;
  className?: string;
}

interface AshFlake {
  id: number;
  xPx: number;
  yPx: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
  rot: number;
  opacity: number;
  durationMs: number;
  tone: string;
}

const CHARGE_DURATION_MS = 720;
const BURN_DURATION_MS = 1850;
const ASH_TONES = ['#2a2422', '#4a4340', '#706965', '#968f8b'];

/**
 * Natural steady paper burn curve:
 * - Brief gentle ramp as the corner catches (no jarring jump)
 * - Smooth, constant creeping spread across the rest of the slip
 */
function easePaperBurn(t: number): number {
  return Math.pow(t, 1.32);
}

/**
 * Apple-Polished Organic Corner-Burn API Key Revoke Row.
 * At rest, looks like a completely ordinary, quiet key management row.
 * On clicking "Revoke":
 * 1. Ignition catches naturally at the bottom-right corner nearest the Revoke button.
 * 2. A real procedurally warped (feTurbulence + feDisplacementMap) burn front expands
 *    organically across the slip with a toasted heat halo, dark char rim, and whisper-thin
 *    glowing ember arc—no straight laser wipe.
 * 3. Delicate curling ash wisps lift and drift away as the slip dissolves smoothly into void.
 */
export const BurnApiKeyRow: React.FC<BurnApiKeyRowProps> = ({
  label,
  maskedKey,
  meta,
  revoked = false,
  onRevoke,
  actionLabel = 'Revoke',
  soundEnabled = true,
  className = '',
}) => {
  const firstChar = actionLabel.charAt(0) || 'R';
  const restLabel = actionLabel.slice(1);
  const [phase, setPhase] = useState<BurnKeyPhase>(revoked ? 'revoked' : 'idle');
  const [charge, setCharge] = useState(0); // 0..1 hold-to-squeeze progress
  const [flight, setFlight] = useState(0); // 0..1 ember projectile flight across gap
  const [shotWillHit, setShotWillHit] = useState(true);
  const [stuckFlare, setStuckFlare] = useState(false); // brief beat when spark sticks to key corner
  const [fallingChar, setFallingChar] = useState(false); // R falls off burned corner & cools like ash
  const [progress, setProgress] = useState(0); // 0 = intact, 1 = completely burned
  const [flakes, setFlakes] = useState<AshFlake[]>([]);
  const [slipSize, setSlipSize] = useState<{w: number; h: number}>({w: 210, h: 28});
  const [sparkPath, setSparkPath] = useState<{sx: number; sy: number; ex: number; ey: number}>({
    sx: 400,
    sy: 28,
    ex: 200,
    ey: 42,
  });
  const rowRef = useRef<HTMLDivElement | null>(null);
  const slipRef = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const filterIdRef = useRef(`burn-${Math.random().toString(36).slice(2, 9)}`);
  const rafRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const charFallTimerRef = useRef<number | null>(null);
  const nextFlakeIdRef = useRef(0);
  const lastSpawnRef = useRef(0);
  const lastTickStepRef = useRef(-1);
  const onRevokeRef = useRef(onRevoke);
  onRevokeRef.current = onRevoke;

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    if (charFallTimerRef.current !== null) {
      window.clearTimeout(charFallTimerRef.current);
      charFallTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    burnAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    if (!revoked && phase === 'revoked') {
      stopAnimation();
      setPhase('idle');
      setCharge(0);
      setFlight(0);
      setProgress(0);
      setFlakes([]);
      setStuckFlare(false);
      setFallingChar(false);
    } else if (revoked && phase === 'idle') {
      setPhase('revoked');
      setCharge(0);
      setFlight(0);
      setProgress(1);
      setStuckFlare(false);
      setFallingChar(false);
    }
  }, [revoked, phase, stopAnimation]);

  useEffect(() => {
    return () => stopAnimation();
  }, [stopAnimation]);

  const startCornerBurn = useCallback(() => {
    const rect = slipRef.current?.getBoundingClientRect();
    const w = Math.max(80, Math.round(rect?.width ?? 210));
    const h = Math.max(24, Math.round(rect?.height ?? 28));
    setSlipSize({w, h});

    setFlakes([]);
    lastSpawnRef.current = 0;
    setProgress(0);
    setPhase('burning');
    burnAudio.playBurn(BURN_DURATION_MS);

    const startTime = performance.now();
    const maxR = Math.hypot(w + 14, h + 14);

    const tick = (now: number) => {
      const raw = Math.min(1, (now - startTime) / BURN_DURATION_MS);
      const eased = easePaperBurn(raw);
      setProgress(eased);

      // Spawn organic ash flakes right along the advancing corner burn rim
      if (raw - lastSpawnRef.current >= 0.048 && raw > 0.05 && raw < 0.94) {
        lastSpawnRef.current = raw;
        const r = eased * maxR;
        const angle = Math.PI + Math.random() * (Math.PI * 0.44);
        const rawX = w - 2 + Math.cos(angle) * r;
        const rawY = h - 2 + Math.sin(angle) * r;
        const xPx = Math.max(4, Math.min(w - 2, rawX));
        const yPx = Math.max(0, Math.min(h - 2, rawY));
        const id = ++nextFlakeIdRef.current;
        const rises = Math.random() > 0.62;

        setFlakes((prev) => [
          ...prev.slice(-28),
          {
            id,
            xPx,
            yPx,
            w: rises ? 3 + Math.random() * 3.4 : 4 + Math.random() * 4.4,
            h: rises ? 1.5 + Math.random() * 1.6 : 1.9 + Math.random() * 2.0,
            dx: rises ? 8 + Math.random() * 18 : (Math.random() - 0.4) * 14,
            // Falling flakes travel down to land right along the bottom floor of the row (h + 8px)
            dy: rises ? -(10 + Math.random() * 14) : Math.max(6, h + 8 - yPx + Math.random() * 3),
            rot: (Math.random() - 0.5) * 140,
            opacity: 0.42 + Math.random() * 0.3,
            durationMs: rises ? 980 + Math.random() * 440 : 1550 + Math.random() * 650,
            tone: ASH_TONES[Math.floor(Math.random() * ASH_TONES.length)],
          },
        ]);
      }

      if (raw < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        setPhase('revoked');
        setProgress(1);
        onRevokeRef.current?.();
        clearTimerRef.current = window.setTimeout(() => {
          setFlakes([]);
          clearTimerRef.current = null;
        }, 3200);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const launchEmberAtKey = useCallback(
    (power = 1) => {
      const rowRect = rowRef.current?.getBoundingClientRect();
      const slipRect = slipRef.current?.getBoundingClientRect();
      const btnRect = btnRef.current?.getBoundingClientRect();
      const willHit = power >= 0.99;

      let distPx = 140;
      if (rowRect && slipRect && btnRect) {
        const w = Math.max(80, Math.round(slipRect.width));
        const h = Math.max(24, Math.round(slipRect.height));
        setSlipSize({w, h});

        const sx = btnRect.left - rowRect.left + 4;
        const sy = btnRect.top - rowRect.top + btnRect.height / 2;
        const targetX = slipRect.right - rowRect.left - 3;
        const targetY = slipRect.bottom - rowRect.top - 3;
        distPx = Math.hypot(targetX - sx, targetY - sy);

        if (willHit) {
          setSparkPath({sx, sy, ex: targetX, ey: targetY});
        } else {
          // Falls short proportionally to how long the user held Revoke
          const reach = 0.18 + power * 0.66;
          setSparkPath({
            sx,
            sy,
            ex: sx + (targetX - sx) * reach,
            ey: Math.max(sy, targetY) + 12,
          });
        }
      }

      setShotWillHit(willHit);
      setCharge(0);
      setFlight(0);
      setPhase('firing');
      if (willHit) {
        burnAudio.playSparkLaunch();
      } else {
        burnAudio.playShortFizzle(power);
      }

      // Distance-scaled flight duration so wide & narrow layouts both feel natural
      const flightMs = willHit
        ? Math.round(Math.min(380, Math.max(180, 145 + distPx * 0.34)))
        : Math.round(190 + power * 140);
      const startTime = performance.now();
      const flyTick = (now: number) => {
        const u = Math.min(1, (now - startTime) / flightMs);
        setFlight(u);
        if (u < 1) {
          rafRef.current = requestAnimationFrame(flyTick);
        } else {
          rafRef.current = null;
          setFlight(0);
          if (willHit) {
            // Arrow-like thunk + stick sideways into the corner with a tiny wobble, then drop & fade like ash
            burnAudio.playArrowThwip();
            setStuckFlare(true);
            setFallingChar(false);
            clearTimerRef.current = window.setTimeout(() => {
              setStuckFlare(false);
              setFallingChar(true);
              clearTimerRef.current = null;
              startCornerBurn();
              charFallTimerRef.current = window.setTimeout(() => {
                setFallingChar(false);
                charFallTimerRef.current = null;
              }, 2600);
            }, 240);
          } else {
            setPhase('idle');
          }
        }
      };
      rafRef.current = requestAnimationFrame(flyTick);
    },
    [startCornerBurn]
  );

  const handleChargeStart = () => {
    if (phase !== 'idle') return;
    burnAudio.unlock();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPhase('revoked');
      setProgress(1);
      onRevokeRef.current?.();
      return;
    }

    stopAnimation();
    lastTickStepRef.current = -1;
    setCharge(0);
    setPhase('charging');

    const startTime = performance.now();
    const chargeTick = (now: number) => {
      const p = Math.min(1, (now - startTime) / CHARGE_DURATION_MS);
      setCharge(p);

      const step = Math.floor(p * 6);
      if (step > lastTickStepRef.current && step <= 5) {
        lastTickStepRef.current = step;
        burnAudio.playChargeTick(p);
      }

      if (p < 1) {
        rafRef.current = requestAnimationFrame(chargeTick);
      } else {
        rafRef.current = null;
        launchEmberAtKey();
      }
    };
    rafRef.current = requestAnimationFrame(chargeTick);
  };

  const handleChargeCancel = () => {
    if (phase !== 'charging') return;
    stopAnimation();
    const releasedPower = charge;
    if (releasedPower >= 0.12) {
      launchEmberAtKey(releasedPower);
    } else {
      setCharge(0);
      setPhase('idle');
    }
  };

  const isCharging = phase === 'charging';
  const isFiring = phase === 'firing';
  const isBurning = phase === 'burning';
  const isRevoked = phase === 'revoked';
  const isBusy = isFiring || isBurning;
  const maxR = Math.hypot(slipSize.w + 18, slipSize.h + 18);
  const burnR = progress * maxR;
  const cx = slipSize.w - 2;
  const cy = slipSize.h - 2;
  const uid = filterIdRef.current;

  // Compute arched ember projectile coordinates with distance-scaled arc lift
  const midX = (sparkPath.sx + sparkPath.ex) / 2;
  const arcLift = Math.min(22, Math.max(8, Math.abs(sparkPath.sx - sparkPath.ex) * 0.14));
  const midY = Math.min(sparkPath.sy, sparkPath.ey) - arcLift;
  const inv = 1 - flight;
  const sparkX = inv * inv * sparkPath.sx + 2 * inv * flight * midX + flight * flight * sparkPath.ex;
  const sparkY = inv * inv * sparkPath.sy + 2 * inv * flight * midY + flight * flight * sparkPath.ey;

  // Squeeze compression transform while holding the Revoke button
  const btnScaleX = isCharging ? 1 - charge * 0.16 : isFiring ? 1.07 : 1;
  const btnScaleY = isCharging ? 1 + charge * 0.08 : isFiring ? 0.94 : 1;

  return (
    <div
      ref={rowRef}
      className={`relative rounded-[10px] px-4 py-3.5 transition-colors duration-300 overflow-visible ${className}`}
      style={{
        backgroundColor: 'var(--row-bg, #f8f8fa)',
        border: '1px solid var(--row-border, rgba(17, 17, 19, 0.07))',
      }}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <span
              className={`text-[13.5px] font-semibold tracking-[-0.015em] transition-colors duration-500 ${
                isRevoked ? 'line-through' : ''
              }`}
              style={{
                color: isRevoked ? 'var(--ink-subtle, #8c8e96)' : 'var(--ink, #111113)',
              }}
            >
              {label}
            </span>
            {meta && !isRevoked && (
              <span
                className="text-[11.5px] truncate"
                style={{color: 'var(--ink-subtle, #8c8e96)'}}
              >
                {meta}
              </span>
            )}
          </div>

          {/* Fixed-height key slot so burning & revoked states never shift layout */}
          <div className="relative mt-1.5 h-[28px] overflow-visible">
            {/* Revoked quiet placeholder smoothly cross-fading in as burn finishes */}
            <div
              className={`absolute inset-0 flex items-center text-[12px] font-mono tracking-[0.01em] transition-opacity duration-700 select-none ${
                isRevoked ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
              style={{color: 'var(--ink-subtle, #8c8e96)'}}
              aria-hidden={!isRevoked}
            >
              Key permanently revoked
            </div>

            {/* Burnable key slip with true-transparency organic corner-burn mask */}
            {!isRevoked && (
              <div className="relative inline-flex items-center h-full max-w-full overflow-visible">
                <div
                  ref={slipRef}
                  className="inline-flex items-center h-full px-2.5 rounded-[6px] font-mono text-[12px] tracking-[0.02em] select-none max-w-full"
                  style={{
                    backgroundColor: 'var(--card-bg, #ffffff)',
                    border: '1px solid var(--card-border, rgba(17, 17, 19, 0.08))',
                    color: 'var(--ink, #111113)',
                    WebkitMaskImage: isBurning ? `url(#${uid}-cut)` : undefined,
                    maskImage: isBurning ? `url(#${uid}-cut)` : undefined,
                  }}
                >
                  <span className="truncate">{maskedKey}</span>
                </div>

                {/* Subtle warm target glint on the key's corner past 55% charge */}
                {isCharging && charge > 0.55 && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-[1px] -right-[1px] w-[14px] h-[14px] rounded-br-[6px]"
                    style={{
                      background:
                        'radial-gradient(circle at 100% 100%, rgba(224,60,20,0.42) 0%, rgba(255,140,66,0.14) 55%, rgba(224,60,20,0) 100%)',
                      opacity: Math.min(1, (charge - 0.55) / 0.45),
                    }}
                  />
                )}

                {/* Procedural organic SVG burn overlay synced pixel-for-pixel to the slip */}
                {isBurning && (
                  <svg
                    aria-hidden="true"
                    viewBox={`0 0 ${slipSize.w} ${slipSize.h}`}
                    className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
                  >
                    <defs>
                      {/* Smooth low-frequency organic turbulence for natural paper scallop */}
                      <filter id={`${uid}-warp`} x="-30%" y="-30%" width="160%" height="160%">
                        <feTurbulence
                          type="fractalNoise"
                          baseFrequency="0.065 0.095"
                          numOctaves="2"
                          seed="7"
                          result="noise"
                        />
                        <feDisplacementMap
                          in="SourceGraphic"
                          in2="noise"
                          scale="11"
                          xChannelSelector="R"
                          yChannelSelector="G"
                        />
                      </filter>

                      {/* Soft ember glow bloom */}
                      <filter id={`${uid}-glow`} x="-25%" y="-25%" width="150%" height="150%">
                        <feGaussianBlur stdDeviation="1.8" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>

                      {/* Mask that paints over consumed paper with row background so it dissolves cleanly */}
                      <clipPath id={`${uid}-slip-clip`}>
                        <rect x="0" y="0" width={slipSize.w} height={slipSize.h} rx="6" ry="6" />
                      </clipPath>

                      {/* True-transparency cutout mask applied directly to the slip element */}
                      <mask id={`${uid}-cut`} maskUnits="userSpaceOnUse" x="0" y="0" width={slipSize.w} height={slipSize.h}>
                        <rect x="0" y="0" width={slipSize.w} height={slipSize.h} fill="white" />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={Math.max(0, burnR - 0.5)}
                          fill="black"
                          filter={`url(#${uid}-warp)`}
                        />
                      </mask>

                      {/* Ring mask: keeps only the char + ember right along the organic burn rim */}
                      <mask id={`${uid}-rim`}>
                        <rect x="-12" y="-12" width={slipSize.w + 24} height={slipSize.h + 24} fill="white" />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={Math.max(0, burnR - 1.5)}
                          fill="black"
                          filter={`url(#${uid}-warp)`}
                        />
                      </mask>
                    </defs>

                    <g clipPath={`url(#${uid}-slip-clip)`}>
                      {/* Toasted warm heat halo ahead of the ember */}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={burnR + 9}
                        fill="none"
                        stroke="rgba(164, 92, 42, 0.22)"
                        strokeWidth="12"
                        filter={`url(#${uid}-warp)`}
                        mask={`url(#${uid}-rim)`}
                      />

                      {/* Subtle dark charred paper edge */}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={burnR + 2.4}
                        fill="none"
                        stroke="rgba(34, 24, 20, 0.78)"
                        strokeWidth="5.2"
                        filter={`url(#${uid}-warp)`}
                        mask={`url(#${uid}-rim)`}
                      />

                      {/* Razor-thin glowing organic ember rim */}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={burnR}
                        fill="none"
                        stroke="#e03c14"
                        strokeWidth="2.1"
                        filter={`url(#${uid}-warp) url(#${uid}-glow)`}
                        style={{opacity: Math.max(0, 1 - Math.max(0, progress - 0.85) * 6.5)}}
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={burnR}
                        fill="none"
                        stroke="#ffe09e"
                        strokeWidth="0.85"
                        filter={`url(#${uid}-warp)`}
                        style={{opacity: Math.max(0, 0.92 - Math.max(0, progress - 0.85) * 6.5)}}
                      />
                    </g>
                  </svg>
                )}

                {/* Ember glow rim ends inside !isRevoked */}
              </div>
            )}

            {/* Stuck & falling flaming first letter lives OUTSIDE !isRevoked so it drops & cools like ash */}
            {(stuckFlare || fallingChar) && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-20 inline-flex items-center justify-center font-semibold text-[12.5px] leading-none select-none"
                style={{
                  left: `${Math.max(24, slipSize.w - 4)}px`,
                  bottom: '-3px',
                  transformOrigin: '15% 85%',
                  animation: stuckFlare
                    ? 'burnArrowStick 240ms cubic-bezier(0.22, 1, 0.36, 1) forwards'
                    : 'burnCharFallAsAsh 2500ms cubic-bezier(0.22, 0.61, 0.36, 1) forwards',
                }}
              >
                {firstChar}
              </span>
            )}

            {/* Drifting & settling ash flakes live OUTSIDE !isRevoked so they NEVER pop out when burn finishes */}
            {flakes.length > 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-visible"
              >
                {flakes.map((f) => (
                  <span
                    key={f.id}
                    className="absolute block"
                    style={{
                      left: `${f.xPx.toFixed(1)}px`,
                      top: `${f.yPx.toFixed(1)}px`,
                      width: `${f.w.toFixed(1)}px`,
                      height: `${f.h.toFixed(1)}px`,
                      borderRadius: '1.5px',
                      backgroundColor: f.tone,
                      ['--ash-dx' as string]: `${f.dx.toFixed(1)}px`,
                      ['--ash-dy' as string]: `${f.dy.toFixed(1)}px`,
                      ['--ash-rot' as string]: `${f.rot.toFixed(1)}deg`,
                      ['--ash-op' as string]: `${f.opacity.toFixed(2)}`,
                      animation: `burnAshDrift ${f.durationMs.toFixed(0)}ms cubic-bezier(0.22, 0.61, 0.36, 1) forwards`,
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right hold-to-charge Revoke button / settled revoked pill */}
        <div className="shrink-0">
          {isRevoked ? (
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
            <div className="relative overflow-visible">
              {/* Outer button keeps a 100% static hit box; only the inner visual surface squeezes */}
              <button
                ref={btnRef}
                type="button"
                onPointerDown={handleChargeStart}
                onPointerUp={handleChargeCancel}
                onPointerLeave={handleChargeCancel}
                onPointerCancel={handleChargeCancel}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                    e.preventDefault();
                    handleChargeStart();
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    handleChargeCancel();
                  }
                }}
                disabled={isBusy}
                aria-label={`Hold to ${actionLabel.toLowerCase()} ${label} API key`}
                className="focus-ring relative overflow-visible inline-flex items-center justify-center h-[30px] rounded-[7px] cursor-pointer select-none disabled:cursor-default disabled:opacity-55 touch-none bg-transparent border-0 p-0"
              >
                <span
                  className="relative overflow-visible inline-flex items-center justify-center px-3 h-full rounded-[7px] text-[12.5px] font-medium pointer-events-none"
                  style={{
                    backgroundColor: 'var(--card-bg, #ffffff)',
                    border: `1px solid ${isCharging || isBusy ? 'rgba(224,60,20,0.45)' : 'var(--card-border, rgba(17, 17, 19, 0.08))'}`,
                    color: 'var(--ink-muted, #666870)',
                    transform: `scale(${btnScaleX.toFixed(3)}, ${btnScaleY.toFixed(3)})`,
                    transformOrigin: 'left center',
                    transition: isCharging
                      ? 'border-color 120ms ease'
                      : 'transform 220ms cubic-bezier(0.22, 1.35, 0.36, 1), border-color 180ms ease',
                    boxShadow: isCharging
                      ? `${(-2 - charge * 4).toFixed(1)}px 0 ${(6 + charge * 8).toFixed(1)}px rgba(224,60,20,${(0.1 + charge * 0.2).toFixed(2)})`
                      : 'none',
                  }}
                >
                  {/* Inner clipped hold progress bar filling cleanly across the button */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[6px] overflow-hidden"
                  >
                    {isCharging && (
                      <span
                        className="block h-full w-full"
                        style={{
                          background:
                            'linear-gradient(to left, rgba(224,60,20,0.08) 0%, rgba(224,60,20,0.22) 100%)',
                          transform: `scaleX(${charge.toFixed(3)})`,
                          transformOrigin: 'left center',
                        }}
                      />
                    )}
                  </span>

                  {/* First character dynamically heats up, smokes, and launches; rest stays put */}
                  <span className="relative z-10 inline-flex items-center">
                    <span
                      className="relative inline-block font-semibold transition-opacity duration-100"
                      style={{
                        opacity: isFiring ? 0 : 1,
                        color: isCharging
                          ? charge > 0.72
                            ? '#ff9b4a'
                            : '#e03c14'
                          : undefined,
                        textShadow: isCharging
                          ? `0 0 ${(3 + charge * 9).toFixed(1)}px rgba(224,60,20,${(0.25 + charge * 0.65).toFixed(2)})`
                          : 'none',
                        transform:
                          isCharging && charge > 0.5
                            ? `translate(${((Math.sin(charge * 65) * 0.8) * charge).toFixed(2)}px, ${((Math.cos(charge * 52) * 0.5) * charge).toFixed(2)}px)`
                            : 'none',
                      }}
                    >
                      {/* Tiny rising smoke wisp straight off the hot first letter */}
                      {isCharging && charge > 0.2 && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-[2px] left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full"
                          style={{
                            backgroundColor: 'rgba(110, 102, 98, 0.36)',
                            animation: 'burnMuzzleSmoke 620ms ease-out infinite',
                          }}
                        />
                      )}
                      {/* Tiny flickering micro-flame hugging the top of the letter */}
                      {isCharging && charge > 0.45 && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-[6px] left-1/2 -translate-x-1/2 rounded-full"
                          style={{
                            width: `${(5 + charge * 3).toFixed(1)}px`,
                            height: `${(6 + charge * 4).toFixed(1)}px`,
                            background:
                              'radial-gradient(circle at 50% 65%, #fff3cf 0%, #ff8c42 52%, rgba(224,60,20,0) 82%)',
                            animation: 'burnMicroFlame 110ms ease-in-out infinite alternate',
                          }}
                        />
                      )}
                      {firstChar}
                    </span>
                    <span>{restLabel}</span>
                  </span>
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Launched flaming first letter arcing from the button to the key's corner (falls short & fizzles if released early) */}
      {isFiring && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-20 inline-flex items-center justify-center font-semibold text-[12.5px] leading-none select-none"
          style={{
            left: `${sparkX.toFixed(1)}px`,
            top: `${sparkY.toFixed(1)}px`,
            transform: `translate(-50%, -50%) rotate(${(shotWillHit ? -flight * 340 : -flight * 140).toFixed(0)}deg) scale(${shotWillHit ? 1.12 : 0.92})`,
            color: '#fff3cf',
            textShadow: shotWillHit
              ? '0 0 6px #ff8c42, 0 0 12px #e03c14, 0 0 18px rgba(224,60,20,0.65)'
              : '0 0 4px #ff7b29, 0 0 8px rgba(224,60,20,0.5)',
            opacity: shotWillHit ? 1 : Math.max(0, 1 - Math.max(0, flight - 0.55) / 0.45),
          }}
        >
          {firstChar}
        </span>
      )}

      <style>{`
        @keyframes burnMuzzleSmoke {
          0% { opacity: 0; transform: translate(0px, 2px) scale(0.7); }
          30% { opacity: 0.45; }
          100% { opacity: 0; transform: translate(-7px, -16px) scale(2.1); }
        }
        @keyframes burnMicroFlame {
          0% { transform: translateY(-50%) scale(0.9, 0.85); opacity: 0.82; }
          100% { transform: translateY(-56%) scale(1.12, 1.2); opacity: 1; }
        }
        @keyframes burnArrowStick {
          0% {
            transform: rotate(-42deg) scale(1.18);
            color: #fff5d6;
            text-shadow: 0 0 6px #ff8c42, 0 0 12px #e03c14, 0 0 18px rgba(224,60,20,0.75);
            opacity: 1;
          }
          28% { transform: rotate(-20deg) scale(1.06); opacity: 1; }
          56% { transform: rotate(-32deg) scale(1.02); opacity: 1; }
          80% { transform: rotate(-26deg) scale(1); opacity: 0.96; }
          100% {
            transform: rotate(-28deg) scale(0.96);
            color: #fff5d6;
            text-shadow: 0 0 6px #ff8c42, 0 0 12px #e03c14;
            opacity: 0.95;
          }
        }
        @keyframes burnCharFallAsAsh {
          0% {
            transform: translate(0px, 0px) rotate(-28deg) scale(0.96);
            color: #ff9b4a;
            text-shadow: 0 0 5px #e03c14;
            opacity: 0.95;
          }
          24% {
            transform: translate(4px, 14px) rotate(-62deg) scale(0.9);
            color: #5b524e;
            text-shadow: none;
            opacity: 0.78;
          }
          68% {
            transform: translate(6px, 14px) rotate(-74deg) scale(0.86);
            color: #4a4340;
            text-shadow: none;
            opacity: 0.52;
          }
          100% {
            transform: translate(6px, 14px) rotate(-74deg) scale(0.82);
            color: #4a4340;
            text-shadow: none;
            opacity: 0;
          }
        }
        @keyframes burnAshDrift {
          0% {
            opacity: var(--ash-op);
            transform: translate(0px, 0px) rotate(0deg) scale(1);
          }
          32% {
            opacity: var(--ash-op);
            transform: translate(var(--ash-dx), var(--ash-dy)) rotate(var(--ash-rot)) scale(0.95);
          }
          72% {
            opacity: calc(var(--ash-op) * 0.68);
            transform: translate(var(--ash-dx), var(--ash-dy)) rotate(var(--ash-rot)) scale(0.88);
          }
          100% {
            opacity: 0;
            transform: translate(var(--ash-dx), var(--ash-dy)) rotate(var(--ash-rot)) scale(0.75);
          }
        }
      `}</style>
    </div>
  );
};
