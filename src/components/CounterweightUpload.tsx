import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Check, Upload, X} from 'lucide-react';
import {scaleAudio} from '../lib/scaleAudio';

export interface CounterweightFileInfo {
  name: string;
  sizeBytes: number;
  file?: File;
}

export interface CounterweightUploadProps {
  /** Maximum allowed file size in bytes (defaults to 5 MB). */
  maxSizeBytes?: number;
  /** Optional accept filter forwarded to the underlying file input. */
  accept?: string;
  /** Toggle synthesized Foley WebAudio feedback. */
  soundEnabled?: boolean;
  /** Optional externally triggered sample file for demos/testing. */
  sampleFile?: {name: string; sizeBytes: number; nonce: number} | null;
  /** Fired once the dial needle settles for a valid file. */
  onFileAccepted?: (info: CounterweightFileInfo) => void;
  /** Fired once the dial needle settles past the limit. */
  onFileRejected?: (info: CounterweightFileInfo & {reason: string}) => void;
  /** Fired when the user clears the current file. */
  onClear?: () => void;
  className?: string;
}

type ScaleState = 'idle' | 'placing' | 'weighing' | 'accepted' | 'rejected';

// Exact vertical layout geometry (pixels inside reveal container)
const REVEAL_HEIGHT = 180;
const PLATTER_REST_TOP = 10; // unloaded platter top Y (upload box lifts above this before dropping)
const PLATTER_HEIGHT = 6; // brushed-aluminum weighing pan thickness
const DIAL_SIZE = 136; // circular bezel diameter (~40% of ~336px upload box width)
const BODY_TOP_Y = 30; // top edge of the circular brushed-aluminum bezel

const START_DEG = 0; // 0 MB at dead top (12 o'clock), sweeping clockwise around the full dial
const END_DEG = 360; // full mechanical dial revolution back to 12 o'clock
const TOTAL_SWEEP_DEG = END_DEG - START_DEG; // 360°
const MAX_OVERFLOW_TURNS = 1.38; // cap runaway overflow so massive files break cleanly without spinning forever

function stepSpring(
  val: number,
  vel: number,
  target: number,
  stiffness: number,
  damping: number,
  dt: number
) {
  const safeDt = Math.min(dt, 0.032);
  const accel = (target - val) * stiffness - vel * damping;
  const nextVel = vel + accel * safeDt;
  return {val: val + nextVel * safeDt, vel: nextVel};
}

function formatMB(bytes: number): string {
  const mb = Math.max(0, bytes / (1024 * 1024));
  if (mb >= 10) return mb.toFixed(1);
  return mb.toFixed(2);
}

/** Polar coordinate helper where 0° is straight up (12 o'clock), clockwise positive. */
function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

/** SVG annular arc path helper for the red danger zone sector. */
function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const start = polar(cx, cy, r, endDeg);
  const end = polar(cx, cy, r, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/**
 * Drop-in, Apple/Braun-polished File Uploader.
 * Completely ordinary at rest — when a file is dropped or chosen, the box lifts slightly
 * as a compact circular analog dial scale emerges beneath with an exposed weighing platter
 * and cradle base, then sets firmly down onto the platter. The sweeping mechanical pointer
 * arm rotates clockwise around the calibrated dial with dry rotary ratchet clicks. Files
 * exceeding `maxSizeBytes` (default 5 MB) sweep into the red zone, overflow right past
 * 12 o'clock (capped softly so huge files never spin endlessly), and cleanly crack the
 * domed sapphire crystal.
 */
export const CounterweightUpload: React.FC<CounterweightUploadProps> = ({
  maxSizeBytes = 5 * 1024 * 1024,
  accept,
  soundEnabled = true,
  sampleFile = null,
  onFileAccepted,
  onFileRejected,
  onClear,
  className = '',
}) => {
  const [scaleState, setScaleState] = useState<ScaleState>('idle');
  const [activeFile, setActiveFile] = useState<CounterweightFileInfo | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isCracked, setIsCracked] = useState(false);

  // Physics render state
  const [boxY, setBoxY] = useState(0); // negative = lifted above platter, >= PLATTER_REST_TOP = seated/compressing
  const [platterComp, setPlatterComp] = useState(0); // 0..12px downward plunger compression
  const [needleMB, setNeedleMB] = useState(0);
  const [scaleReveal, setScaleReveal] = useState(0);
  const [joltX, setJoltX] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stateRef = useRef<ScaleState>('idle');
  const activeFileRef = useRef<CounterweightFileInfo | null>(null);
  const lastSampleNonceRef = useRef(sampleFile?.nonce ?? 0);
  const targetMBRef = useRef(0);
  const maxBytesRef = useRef(maxSizeBytes);
  const timerRef = useRef(0);
  const phaseTimerRef = useRef(0);
  const lastTickIndexRef = useRef(0);
  const lastTickTimeRef = useRef(0);
  const crackTimerRef = useRef<number | null>(null);
  const crackedInRunRef = useRef(false);
  const onAcceptedRef = useRef(onFileAccepted);
  const onRejectedRef = useRef(onFileRejected);

  // Springs
  const boxYRef = useRef(0);
  const boxVelRef = useRef(0);
  const compRef = useRef(0);
  const compVelRef = useRef(0);
  const needleRef = useRef(0);
  const needleVelRef = useRef(0);
  const revealRef = useRef(0);
  const revealVelRef = useRef(0);
  const joltRef = useRef(0);
  const joltVelRef = useRef(0);

  maxBytesRef.current = Math.max(1024, maxSizeBytes);
  onAcceptedRef.current = onFileAccepted;
  onRejectedRef.current = onFileRejected;

  useEffect(() => {
    scaleAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      if (crackTimerRef.current !== null) window.clearTimeout(crackTimerRef.current);
    };
  }, []);

  const maxMB = Math.round((maxSizeBytes / (1024 * 1024)) * 10) / 10;
  // Classic full-circle mechanical scale: for a 5 MB limit, dial runs 0..6 around the clock
  // with the red danger wedge spanning 5 MB (10 o'clock) back up to 12 o'clock (0).
  const dialMaxMB = Math.max(6, maxMB + Math.max(1, Math.round(maxMB * 0.2)));
  const maxOverflowMB = dialMaxMB * MAX_OVERFLOW_TURNS;

  const beginWeighing = useCallback((info: CounterweightFileInfo) => {
    scaleAudio.unlock();
    if (crackTimerRef.current !== null) {
      window.clearTimeout(crackTimerRef.current);
      crackTimerRef.current = null;
    }

    const mb = info.sizeBytes / (1024 * 1024);

    activeFileRef.current = info;
    targetMBRef.current = mb;
    timerRef.current = 0;
    phaseTimerRef.current = 0;
    lastTickIndexRef.current = 0;
    lastTickTimeRef.current = 0;
    crackedInRunRef.current = false;

    needleRef.current = 0;
    needleVelRef.current = 0;
    compRef.current = 0;
    compVelRef.current = 0;
    boxVelRef.current = -145; // snappy upward lift before dropping onto the exposed platter
    joltRef.current = 0;
    joltVelRef.current = 0;

    setActiveFile(info);
    setIsCracked(false);
    setNeedleMB(0);
    setPlatterComp(0);
    stateRef.current = 'placing';
    setScaleState('placing');

    scaleAudio.playLift();
  }, []);

  useEffect(() => {
    if (!sampleFile || sampleFile.nonce === lastSampleNonceRef.current) return;
    lastSampleNonceRef.current = sampleFile.nonce;
    beginWeighing({name: sampleFile.name, sizeBytes: sampleFile.sizeBytes});
  }, [sampleFile, beginWeighing]);

  const handleClear = useCallback(() => {
    if (crackTimerRef.current !== null) {
      window.clearTimeout(crackTimerRef.current);
      crackTimerRef.current = null;
    }
    stateRef.current = 'idle';
    activeFileRef.current = null;
    targetMBRef.current = 0;
    crackedInRunRef.current = false;
    needleRef.current = 0;
    needleVelRef.current = 0;
    compVelRef.current = -40;
    boxVelRef.current = -55;
    joltRef.current = 0;
    joltVelRef.current = 0;

    setScaleState('idle');
    setActiveFile(null);
    setIsCracked(false);
    setNeedleMB(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClear?.();
  }, [onClear]);

  const handlePickedFile = (file: File | undefined) => {
    if (!file) return;
    beginWeighing({name: file.name, sizeBytes: file.size, file});
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    handlePickedFile(e.dataTransfer.files?.[0]);
  };

  // Unified 60fps damped spring physics:
  // 1) placing: box lifts above scale while circular dial emerges, then drops onto the platter
  // 2) weighing: platter + box compress plunger together while pointer arm sweeps clockwise with rotary ticks
  // 3) settled: lock detent (accepted) OR slam past red limit against peg + hairline glass crack (rejected)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      const st = stateRef.current;
      const isIdle = st === 'idle';
      const maxMBLocal = maxBytesRef.current / (1024 * 1024);
      const dialMaxLocal = Math.max(6, maxMBLocal + Math.max(1, Math.round(maxMBLocal * 0.2)));
      const maxOverflowLocal = dialMaxLocal * MAX_OVERFLOW_TURNS;
      const ratio = targetMBRef.current / maxMBLocal;

      const revRes = stepSpring(
        revealRef.current,
        revealVelRef.current,
        isIdle ? 0 : 1,
        240,
        25,
        dt
      );
      revealRef.current = Math.max(0, Math.min(1.02, revRes.val));
      revealVelRef.current = revRes.vel;

      const jRes = stepSpring(joltRef.current, joltVelRef.current, 0, 520, 18, dt);
      joltRef.current = jRes.val;
      joltVelRef.current = jRes.vel;

      if (isIdle) {
        const bRes = stepSpring(boxYRef.current, boxVelRef.current, 0, 210, 24, dt);
        boxYRef.current = bRes.val;
        boxVelRef.current = bRes.vel;

        const cRes = stepSpring(compRef.current, compVelRef.current, 0, 220, 24, dt);
        compRef.current = Math.max(0, cRes.val);
        compVelRef.current = cRes.vel;
      } else if (st === 'placing') {
        phaseTimerRef.current += dt;

        if (phaseTimerRef.current < 0.2) {
          const liftRes = stepSpring(boxYRef.current, boxVelRef.current, -11, 220, 20, dt);
          boxYRef.current = Math.max(-16, liftRes.val);
          boxVelRef.current = liftRes.vel;
        } else {
          boxVelRef.current += 920 * dt;
          boxYRef.current += boxVelRef.current * dt;

          if (boxYRef.current >= PLATTER_REST_TOP) {
            boxYRef.current = PLATTER_REST_TOP;
            compVelRef.current = Math.min(250, 115 + ratio * 110);
            needleVelRef.current = Math.min(15, 4.5 + ratio * 7.5);
            timerRef.current = 0;
            stateRef.current = 'weighing';
            setScaleState('weighing');
            scaleAudio.playFileDrop(ratio);
          }
        }
      } else {
        const targetComp = Math.min(11.5, 2.5 + ratio * 6.8);
        const cRes = stepSpring(
          compRef.current,
          compVelRef.current,
          targetComp,
          ratio > 1 ? 155 : 190,
          ratio > 1 ? 13 : 19,
          dt
        );
        compRef.current = Math.max(0, Math.min(13, cRes.val));
        compVelRef.current = cRes.vel;
        boxYRef.current = PLATTER_REST_TOP + compRef.current;

        // Allow clean real overflow past 12 o'clock (0), softly capped at 1.38 revolutions
        // using log compression so giant files break cleanly instead of spinning endlessly
        const rawTarget = targetMBRef.current;
        const needleTarget =
          rawTarget <= dialMaxLocal
            ? rawTarget
            : Math.min(maxOverflowLocal, dialMaxLocal + Math.log1p(rawTarget - dialMaxLocal) * 1.15);

        const nRes = stepSpring(
          needleRef.current,
          needleVelRef.current,
          needleTarget,
          rawTarget > dialMaxLocal ? 78 : 86,
          rawTarget > dialMaxLocal ? 10.2 : 11.0,
          dt
        );
        needleRef.current = Math.max(0, Math.min(maxOverflowLocal + 0.18, nRes.val));
        needleVelRef.current = nRes.vel;

        // If the file overflows past 12 o'clock (0), snap & hairline-crack the glass right as it breaks past!
        if (
          st === 'weighing' &&
          !crackedInRunRef.current &&
          rawTarget > dialMaxLocal &&
          needleRef.current >= dialMaxLocal
        ) {
          crackedInRunRef.current = true;
          setIsCracked(true);
          joltVelRef.current = -155;
          scaleAudio.playLimitStopClank();
          crackTimerRef.current = window.setTimeout(() => {
            joltVelRef.current = 110;
            scaleAudio.playGlassCrack();
          }, 26);
        }

        // Dry mechanical rotary-dial ratchet clicks per 0.14 MB tooth crossed
        const toothIndex = Math.floor(needleRef.current / 0.14);
        if (toothIndex !== lastTickIndexRef.current && now - lastTickTimeRef.current >= 34) {
          const forward = toothIndex > lastTickIndexRef.current;
          const speedNorm = Math.min(1, Math.abs(needleVelRef.current) / 9);
          if (speedNorm > 0.04) {
            scaleAudio.playRotaryTick(speedNorm, forward);
          }
          lastTickIndexRef.current = toothIndex;
          lastTickTimeRef.current = now;
        }

        if (st === 'weighing') {
          timerRef.current += dt;

          const settled =
            timerRef.current > 0.62 &&
            Math.abs(needleRef.current - needleTarget) < 0.025 &&
            Math.abs(needleVelRef.current) < 0.12;

          if (settled && activeFileRef.current) {
            needleRef.current = needleTarget;
            if (activeFileRef.current.sizeBytes <= maxBytesRef.current) {
              stateRef.current = 'accepted';
              setScaleState('accepted');
              scaleAudio.playBalanceLock();
              onAcceptedRef.current?.(activeFileRef.current);
            } else {
              stateRef.current = 'rejected';
              setScaleState('rejected');

              // Files slightly over limit (5.01–6.0 MB) didn't cross 0, so crack cleanly on settle
              if (!crackedInRunRef.current) {
                crackedInRunRef.current = true;
                scaleAudio.playLimitStopClank();
                joltVelRef.current = 115;
                crackTimerRef.current = window.setTimeout(() => {
                  setIsCracked(true);
                  joltVelRef.current = -140;
                  scaleAudio.playGlassCrack();
                }, 36);
              }

              onRejectedRef.current?.({
                ...activeFileRef.current,
                reason: `Exceeds ${maxMBLocal} MB limit`,
              });
            }
          }
        }
      }

      setScaleReveal((p) => (Math.abs(p - revealRef.current) > 0.004 ? revealRef.current : p));
      setBoxY((p) => (Math.abs(p - boxYRef.current) > 0.05 ? boxYRef.current : p));
      setPlatterComp((p) => (Math.abs(p - compRef.current) > 0.05 ? compRef.current : p));
      setNeedleMB((p) => (Math.abs(p - needleRef.current) > 0.004 ? needleRef.current : p));
      setJoltX((p) => (Math.abs(p - joltRef.current) > 0.05 ? joltRef.current : p));

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const isActive = scaleState !== 'idle' && activeFile !== null;
  const isPlacing = scaleState === 'placing';
  const isAccepted = scaleState === 'accepted';
  const isRejected = scaleState === 'rejected';

  const platterTopY = PLATTER_REST_TOP + platterComp;
  const plungerHeight = Math.max(4, BODY_TOP_Y - (platterTopY + PLATTER_HEIGHT) + 4);
  const airGap = Math.max(0, platterTopY - boxY);
  const isSeated = isActive && airGap < 1.2;

  // Needle angle wraps cleanly past 360° (12 o'clock / 0) up to maxOverflowMB
  const needleFrac = Math.min(maxOverflowMB + 0.18, Math.max(0, needleMB)) / dialMaxMB;
  const needleDeg = START_DEG + needleFrac * TOTAL_SWEEP_DEG;
  const limitDeg = START_DEG + (maxMB / dialMaxMB) * TOTAL_SWEEP_DEG;
  const isOverLive = needleMB > maxMB || isRejected;

  const readoutValue = isRejected
    ? formatMB(activeFile?.sizeBytes ?? 0)
    : formatMB(needleMB * 1024 * 1024);

  const needleColor = isOverLive
    ? '#dc2626'
    : isAccepted
      ? '#0f766e'
      : '#e04f16';

  return (
    <div className={`relative select-none ${className}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => handlePickedFile(e.target.files?.[0])}
      />

      {/* Full-Width Upload Box — visibly lifts up, then sets down firmly onto the smaller brushed-aluminum platter */}
      <div
        className="relative z-20 will-change-transform"
        style={{transform: `translateY(${boxY.toFixed(2)}px)`}}
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={onDrop}
          className="focus-ring relative flex items-center justify-between gap-3 rounded-[10px] px-4 py-3.5 cursor-pointer transition-[background-color,border-color,box-shadow] duration-200 dark:!bg-[#191c23] dark:!border-white/15"
          style={{
            backgroundColor: isDragOver ? '#f2f4f7' : isActive ? '#fcfcfd' : '#fafafa',
            border: isDragOver
              ? '1px solid rgba(17, 17, 19, 0.36)'
              : isActive
                ? '1px solid rgba(17, 17, 19, 0.16)'
                : '1px dashed rgba(17, 17, 19, 0.16)',
            borderBottom: isActive
              ? '2px solid rgba(17, 17, 19, 0.22)'
              : isDragOver
                ? '1px solid rgba(17, 17, 19, 0.36)'
                : '1px dashed rgba(17, 17, 19, 0.16)',
            boxShadow:
              isPlacing && airGap > 3
                ? 'inset 0 1px 0 rgba(255,255,255,0.98), 0 18px 28px -12px rgba(17,17,22,0.28)'
                : isActive
                  ? 'inset 0 1px 0 rgba(255,255,255,0.95), 0 4px 10px -4px rgba(17,17,22,0.18)'
                  : 'none',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 shrink-0 rounded-[8px] flex items-center justify-center"
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid rgba(17, 17, 19, 0.08)',
                boxShadow: '0 1px 2px rgba(17,17,19,0.04)',
              }}
            >
              {isAccepted ? (
                <Check className="w-4 h-4 text-[#0f766e]" />
              ) : (
                <Upload className="w-4 h-4 text-[#52525b]" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[13.5px] font-medium truncate dark:!text-[#f1f2f5]" style={{color: '#111113'}}>
                {activeFile ? activeFile.name : 'Choose a file or drag it here'}
              </p>
              <p className="text-[12px] dark:!text-[#9a9ea8]" style={{color: '#71717a'}}>
                Maximum {maxMB} MB
              </p>
            </div>
          </div>

          {activeFile && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleClear();
              }}
              aria-label="Remove file"
              className="focus-ring shrink-0 p-1.5 rounded-md text-[#71717a] hover:text-[#111113] hover:bg-black/5 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Compact Circular Analog Dial Scale with Weighing Platter, Plunger, Sweeping Arm & Flared Base */}
      <div
        aria-hidden={!isActive}
        className="relative z-10 overflow-hidden transition-[height] duration-300 ease-out"
        style={{
          height: isActive ? `${REVEAL_HEIGHT}px` : '0px',
        }}
      >
        <div
          className="relative w-full h-full will-change-transform"
          style={{
            opacity: Math.min(1, scaleReveal * 1.25),
            transform: `translate(${joltX.toFixed(2)}px, ${((1 - scaleReveal) * -14).toFixed(1)}px)`,
          }}
        >
          {/* 1. Exposed Brushed-Aluminum Weighing Platter */}
          <div
            className="absolute left-1/2 -translate-x-1/2 z-30 will-change-transform"
            style={{
              top: `${platterTopY.toFixed(2)}px`,
              width: '152px',
            }}
          >
            {/* Oval shadow cast onto empty platter by the hovering upload box before landing */}
            <div
              aria-hidden="true"
              className="pointer-events-none mx-auto h-[3px] -mb-[2px] rounded-full transition-opacity duration-150"
              style={{
                width: `${Math.max(84, 144 - airGap * 2.2)}px`,
                background:
                  'radial-gradient(ellipse at center, rgba(17,17,22,0.42) 0%, rgba(17,17,22,0) 78%)',
                opacity: isSeated ? 0.55 : Math.max(0.14, 0.52 - airGap * 0.015),
              }}
            />

            <div
              className="w-full rounded-t-[4px] rounded-b-[2px]"
              style={{
                height: `${PLATTER_HEIGHT}px`,
                background:
                  'linear-gradient(180deg, #f8f9fb 0%, #d9dde5 42%, #9ca3b1 100%)',
                border: '1px solid rgba(17,17,19,0.22)',
                boxShadow:
                  'inset 0 1px 0 rgba(255,255,255,0.98), 0 3px 6px -2px rgba(17,17,22,0.32)',
              }}
            />
          </div>

          {/* 2. Brushed-Steel Plunger Column entering the circular dial bezel collar */}
          <div
            aria-hidden="true"
            className="absolute left-1/2 -translate-x-1/2 z-10"
            style={{
              top: `${(platterTopY + PLATTER_HEIGHT - 1).toFixed(2)}px`,
              width: '28px',
              height: `${plungerHeight.toFixed(2)}px`,
              background:
                'linear-gradient(90deg, #4b505b 0%, #a5acb9 22%, #eef0f5 44%, #c2c8d3 64%, #5d6370 86%, #3c404a 100%)',
              boxShadow: 'inset 0 3px 4px rgba(17,17,22,0.36)',
            }}
          />

          {/* 3. Grounding Flared Cradle Base & Matte-Rubber Feet (gives the round dial rock-solid posture) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-[142px] h-[11px] rounded-full blur-[5px]"
            style={{
              top: `${BODY_TOP_Y + DIAL_SIZE - 4}px`,
              backgroundColor: 'rgba(17,17,22,0.24)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute left-1/2 -translate-x-1/2 w-[108px] h-[18px] rounded-t-[8px] rounded-b-[10px] z-10"
            style={{
              top: `${BODY_TOP_Y + DIAL_SIZE - 16}px`,
              background:
                'linear-gradient(180deg, #989fae 0%, #cbd0da 40%, #9fa6b4 100%)',
              border: '1px solid rgba(17,17,19,0.22)',
              boxShadow:
                'inset 0 1px 0 rgba(255,255,255,0.6), 0 3px 6px -2px rgba(17,17,22,0.25)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute left-1/2 -translate-x-1/2 w-[92px] flex justify-between z-10"
            style={{top: `${BODY_TOP_Y + DIAL_SIZE + 1}px`}}
          >
            <div
              className="w-[16px] h-[4px] rounded-b-[3px]"
              style={{
                background: 'linear-gradient(180deg, #1b1d22 0%, #3a3d45 100%)',
              }}
            />
            <div
              className="w-[16px] h-[4px] rounded-b-[3px]"
              style={{
                background: 'linear-gradient(180deg, #1b1d22 0%, #3a3d45 100%)',
              }}
            />
          </div>

          {/* 4. Dark Recessed Collar Cap seated on top of the circular bezel */}
          <div
            aria-hidden="true"
            className="absolute left-1/2 -translate-x-1/2 w-[40px] h-[6px] rounded-t-[4px] rounded-b-[2px] z-20"
            style={{
              top: `${BODY_TOP_Y - 2}px`,
              background:
                'linear-gradient(180deg, #272b33 0%, #525866 60%, #9aa1ae 100%)',
              boxShadow:
                'inset 0 2px 3px rgba(0,0,0,0.6), 0 1px 2px rgba(17,17,22,0.35)',
            }}
          />

          {/* 5. Circular Brushed-Aluminum Analog Dial Housing (136px diameter) */}
          <div
            className="absolute left-1/2 -translate-x-1/2 rounded-full z-20 p-[6px]"
            style={{
              top: `${BODY_TOP_Y}px`,
              width: `${DIAL_SIZE}px`,
              height: `${DIAL_SIZE}px`,
              background:
                'linear-gradient(155deg, #f3f5f8 0%, #d9dde5 38%, #bfc5d0 74%, #9da4b2 100%)',
              border: '1px solid rgba(17,17,19,0.24)',
              boxShadow:
                'inset 0 1.5px 1px rgba(255,255,255,0.92), inset 0 -3px 6px rgba(17,17,22,0.18), 0 8px 18px -6px rgba(17,17,22,0.28)',
            }}
          >
            {/* Inner recessed bezel lip & vintage porcelain dial face */}
            <div
              className="relative w-full h-full rounded-full overflow-hidden"
              style={{
                background:
                  'radial-gradient(circle at 46% 36%, #ffffff 0%, #f6f5f0 68%, #ebe8df 100%)',
                border: isCracked
                  ? '1px solid rgba(185,28,28,0.45)'
                  : '1px solid rgba(17,17,19,0.22)',
                boxShadow:
                  'inset 0 3px 8px rgba(17,17,22,0.24), inset 0 0 0 1px rgba(255,255,255,0.5)',
              }}
            >
              {/* Calibrated Dial SVG: ticks, red danger sector, numerals, stop peg, sweeping arm & center cap */}
              <svg viewBox="0 0 120 120" className="w-full h-full block">
                <defs>
                  <filter id="needleShadow" x="-25%" y="-25%" width="150%" height="150%">
                    <feDropShadow dx="0.8" dy="1.4" stdDeviation="1.1" floodColor="#111116" floodOpacity="0.28" />
                  </filter>
                  <radialGradient id="hubGrad" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#626875" />
                    <stop offset="55%" stopColor="#262930" />
                    <stop offset="100%" stopColor="#0e0f12" />
                  </radialGradient>
                </defs>

                {/* Subtle hairline concentric instrument ring */}
                <circle
                  cx="60"
                  cy="60"
                  r="49.5"
                  fill="none"
                  stroke="rgba(17,17,19,0.08)"
                  strokeWidth="0.7"
                />

                {/* Danger red arc wedge from maxMB (10 o'clock) wrapping cleanly up to 12 o'clock (0) */}
                <path
                  d={describeArc(60, 60, 44.5, limitDeg, 359.5)}
                  fill="none"
                  stroke="rgba(220,38,38,0.22)"
                  strokeWidth="5.5"
                  strokeLinecap="butt"
                />
                <path
                  d={describeArc(60, 60, 47.2, limitDeg, 359.5)}
                  fill="none"
                  stroke="rgba(220,38,38,0.75)"
                  strokeWidth="1.2"
                  strokeLinecap="butt"
                />

                {/* Radial tick marks every 0.2 MB around the full 360° clock face */}
                {Array.from({length: dialMaxMB * 5}, (_, i) => {
                  const val = i * 0.2;
                  const deg = START_DEG + (val / dialMaxMB) * TOTAL_SWEEP_DEG;
                  const isZero = i === 0;
                  const isMajor = i % 5 === 0;
                  const isHalf = !isMajor && Math.abs((val % 1) - 0.5) < 0.11;
                  const isOver = val > maxMB + 0.001;
                  const isLimit = Math.abs(val - maxMB) < 0.05;

                  const outerR = 47.5;
                  const innerR = isMajor ? 40.5 : isHalf ? 42.8 : 44.6;
                  const p1 = polar(60, 60, outerR, deg);
                  const p2 = polar(60, 60, innerR, deg);
                  const numPos = polar(60, 60, 32.5, deg);

                  return (
                    <g key={i}>
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke={
                          isLimit
                            ? '#dc2626'
                            : isOver
                              ? 'rgba(220,38,38,0.68)'
                              : isZero
                                ? '#111113'
                                : isMajor
                                  ? '#18181b'
                                  : 'rgba(17,17,19,0.34)'
                        }
                        strokeWidth={isLimit || isZero ? '1.8' : isMajor ? '1.3' : '0.65'}
                        strokeLinecap="round"
                      />
                      {isMajor && (
                        <text
                          x={numPos.x}
                          y={numPos.y + 2.8}
                          textAnchor="middle"
                          fontFamily="IBM Plex Mono, monospace"
                          fontSize={isLimit || isZero ? '8.6' : '7.6'}
                          fontWeight={isLimit || isZero ? '700' : '600'}
                          fill={
                            isLimit
                              ? '#dc2626'
                              : isOver
                                ? 'rgba(220,38,38,0.82)'
                                : '#18181b'
                          }
                        >
                          {Math.round(val)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* No end-stop peg — needle sweeps freely past 0 (12 o'clock) on overload */}

                {/* Quiet etched limit label above center hub */}
                <text
                  x="60"
                  y="44"
                  textAnchor="middle"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="5.2"
                  fontWeight="500"
                  letterSpacing="0.06em"
                  fill="rgba(17,17,19,0.42)"
                >
                  MAX {maxMB} MB
                </text>

                {/* Whisper-quiet live readout tucked neatly below center hub, clear of 3 o'clock/6 o'clock */}
                <text
                  x="60"
                  y="78.5"
                  textAnchor="middle"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="8.3"
                  fontWeight="700"
                  fill={isRejected ? '#dc2626' : isAccepted ? '#0f766e' : '#18181b'}
                >
                  {readoutValue} MB
                </text>
                {isRejected && (
                  <text
                    x="60"
                    y="85.8"
                    textAnchor="middle"
                    fontFamily="IBM Plex Mono, monospace"
                    fontSize="5.2"
                    fontWeight="700"
                    letterSpacing="0.12em"
                    fill="#dc2626"
                  >
                    OVER
                  </text>
                )}

                {/* Sweeping Tapered Mechanical Pointer Arm */}
                <g
                  transform={`rotate(${needleDeg.toFixed(2)} 60 60)`}
                  filter="url(#needleShadow)"
                >
                  {/* Counterweight tail */}
                  <polygon
                    points="57.7,60 62.3,60 61.1,75 58.9,75"
                    fill="#1e2026"
                  />
                  {/* Tapered painted indicator arm */}
                  <polygon
                    points="57.9,60 62.1,60 60.6,15.5 59.4,15.5"
                    fill={needleColor}
                  />
                </g>

                {/* Machined Center Pivot Hub Cap */}
                <circle cx="60" cy="60" r="6.2" fill="url(#hubGrad)" stroke="rgba(255,255,255,0.22)" strokeWidth="0.6" />
                <circle cx="60" cy="60" r="2.1" fill="#c9ced8" />
              </svg>

              {/* Hairline Sapphire Glass Crack radiating cleanly from 12 o'clock where the arm blows past 0 */}
              {isCracked && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 120"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                >
                  <g stroke="rgba(17,17,22,0.58)" strokeWidth="0.85" fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M60 25 L48 11 L39 0" />
                    <path d="M60 25 L73 11 L82 0" />
                    <path d="M60 25 L36 33 L16 42 L2 48" />
                    <path d="M60 25 L83 34 L104 45 L118 54" />
                    <path d="M60 25 L55 48 L48 72 L40 102" />
                    <path d="M60 25 L68 46 L78 70 L90 98" />
                    <path d="M36 33 L30 49" />
                    <path d="M83 34 L91 20" />
                    <path d="M55 48 L67 55" />
                  </g>
                  <g
                    stroke="rgba(255,255,255,0.9)"
                    strokeWidth="0.7"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    transform="translate(0.65, 0.65)"
                  >
                    <path d="M60 25 L48 11 L39 0" />
                    <path d="M60 25 L73 11 L82 0" />
                    <path d="M60 25 L36 33 L16 42 L2 48" />
                    <path d="M60 25 L83 34 L104 45 L118 54" />
                    <path d="M60 25 L55 48 L48 72 L40 102" />
                    <path d="M60 25 L68 46 L78 70 L90 98" />
                    <path d="M36 33 L30 49" />
                    <path d="M83 34 L91 20" />
                  </g>
                  <circle cx="60" cy="25" r="1.6" fill="rgba(255,255,255,0.85)" stroke="rgba(17,17,22,0.55)" strokeWidth="0.5" />
                </svg>
              )}

              {/* Curved Domed Sapphire Glass Specular Sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{
                  background:
                    'linear-gradient(155deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.12) 28%, rgba(255,255,255,0) 48%, rgba(17,17,22,0.06) 100%)',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
