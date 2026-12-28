import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Check, RotateCcw} from 'lucide-react';
import {deleteAudio} from '../lib/deleteAudio';

export type GuardedDeleteStage = 'locked' | 'unlocked' | 'open' | 'deleted';

export interface GuardedDeleteControlProps {
  /** File name shown inside the file row. */
  fileName?: string;
  /** Quiet metadata string (e.g. "4.2 MB"). */
  fileMeta?: string;
  /** Label shown on the guarded crimson action button. */
  buttonLabel?: string;
  /** Number of hammer strikes required to break the padlock. */
  hitsToBreak?: number;
  /** Continuous press-and-hold shred duration in milliseconds. */
  shredDurationMs?: number;
  /** Toggle synthesized Foley audio feedback. */
  soundEnabled?: boolean;
  /** Callback fired once the document finishes shredding. */
  onDelete?: () => void;
  /** Callback fired when the user restores the file. */
  onRestore?: () => void;
  className?: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface PaperStrip {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  swayPhase: number;
  swaySpeed: number;
  accent: 'red' | 'ink' | 'blank';
  life: number;
  maxLife: number;
}

interface FlyingLock {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  opacity: number;
}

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

/**
 * Drop-in, single-unit guarded Delete File control.
 * - Sleek modern crimson Delete button
 * - Molded polycarbonate flip-up cover with machined aluminum top hinge & 3D edge thickness
 * - Real bolted brushed-steel hasp & staple with a brass padlock physically threaded through it
 * - Compact machined breaker hammer resting directly on the glass cover (one self-contained component)
 * - Hidden precision cross-cut paper shredder slit between the file row and button
 */
export const GuardedDeleteControl: React.FC<GuardedDeleteControlProps> = ({
  fileName = 'Q4_Board_Deck.pdf',
  fileMeta = '4.2 MB',
  buttonLabel = 'Delete',
  hitsToBreak = 4,
  shredDurationMs = 2200,
  soundEnabled = true,
  onDelete,
  onRestore,
  className = '',
}) => {
  const [stage, setStage] = useState<GuardedDeleteStage>('locked');
  const [hammerEquipped, setHammerEquipped] = useState(false);
  const [hammerOpacity, setHammerOpacity] = useState(1);
  const [hits, setHits] = useState(0);
  const [glassAngle, setGlassAngle] = useState(0);
  const [isHoveringGlass, setIsHoveringGlass] = useState(false);
  const [shredProgress, setShredProgress] = useState(0);
  const [isPressingDelete, setIsPressingDelete] = useState(false);
  const [isDraggingGlass, setIsDraggingGlass] = useState(false);

  const [lockTilt, setLockTilt] = useState(0);
  const [lockJoltX, setLockJoltX] = useState(0);
  const [lockJoltY, setLockJoltY] = useState(0);
  const [hitRing, setHitRing] = useState(0);
  const [buttonDepth, setButtonDepth] = useState(0);
  const [hammerPose, setHammerPose] = useState({x: 274, y: 118, angle: -78, lift: 0});
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [strips, setStrips] = useState<PaperStrip[]>([]);
  const [flyingLock, setFlyingLock] = useState<FlyingLock>({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    vrot: 0,
    opacity: 0,
  });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonBoxRef = useRef<HTMLDivElement | null>(null);
  const padlockRef = useRef<HTMLButtonElement | null>(null);

  const stageRef = useRef<GuardedDeleteStage>('locked');
  const equippedRef = useRef(false);
  const hitsRef = useRef(0);
  const lastHitAtRef = useRef(0);
  const pressingRef = useRef(false);
  const shredRef = useRef(0);
  const shredAudioTimerRef = useRef(0);
  const stripSpawnTimerRef = useRef(0);
  const stripIdRef = useRef(1);
  const hitsToBreakRef = useRef(Math.max(1, hitsToBreak));
  const shredRateRef = useRef(1000 / Math.max(600, shredDurationMs));
  const onDeleteRef = useRef(onDelete);

  const pointerLocalRef = useRef({x: 274, y: 118, vx: 0, vy: 0});
  const prevPointerRef = useRef({x: 0, y: 0, t: 0});
  const hammerGrabMetaRef = useRef<{downAt: number; x: number; y: number; active: boolean}>({
    downAt: 0,
    x: 0,
    y: 0,
    active: false,
  });
  const hammerPosRef = useRef({x: 274, y: 118});
  const hammerAngleRef = useRef(-78);
  const hammerAngleVelRef = useRef(0);
  const hammerLiftRef = useRef(0);
  const hammerLiftVelRef = useRef(0);
  const hammerOpacityRef = useRef(1);

  const lockTiltRef = useRef(0);
  const lockTiltVelRef = useRef(0);
  const lockXRef = useRef(0);
  const lockXVelRef = useRef(0);
  const lockYRef = useRef(0);
  const lockYVelRef = useRef(0);
  const hitRingRef = useRef(0);
  const glassRef = useRef(0);
  const glassVelRef = useRef(0);
  const glassTargetRef = useRef(0);
  const glassDragStartYRef = useRef<number | null>(null);
  const glassDragStartAngleRef = useRef(0);
  const btnDepthRef = useRef(0);
  const btnDepthVelRef = useRef(0);

  const sparksRef = useRef<Spark[]>([]);
  const stripsRef = useRef<PaperStrip[]>([]);
  const flyingLockRef = useRef<FlyingLock>({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    vrot: 0,
    opacity: 0,
  });

  stageRef.current = stage;
  equippedRef.current = hammerEquipped;
  pressingRef.current = isPressingDelete;
  hitsToBreakRef.current = Math.max(1, hitsToBreak);
  shredRateRef.current = 1000 / Math.max(600, shredDurationMs);
  onDeleteRef.current = onDelete;

  const getRestSpot = useCallback(() => {
    const w = rootRef.current?.clientWidth ?? 336;
    // Rests cleanly on the right side of the glass cover face (pivot near right edge of lid)
    return {x: w - 22, y: 115, angle: -86};
  }, []);

  useEffect(() => {
    const spot = getRestSpot();
    hammerPosRef.current = {x: spot.x, y: spot.y};
    hammerAngleRef.current = spot.angle;
    setHammerPose({x: spot.x, y: spot.y, angle: spot.angle, lift: 0});
  }, [getRestSpot]);

  useEffect(() => {
    deleteAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    if (stage === 'unlocked' && !isDraggingGlass) {
      glassTargetRef.current = isHoveringGlass ? 15 : 0;
    }
  }, [stage, isHoveringGlass, isDraggingGlass]);

  const spawnBrassSparks = useCallback((cx: number, cy: number, count: number, breaking: boolean) => {
    const batch: Spark[] = [];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.9 + Math.random() * Math.PI * 1.5;
      const spd = breaking ? 95 + Math.random() * 170 : 50 + Math.random() * 110;
      batch.push({
        x: cx + (Math.random() - 0.5) * 10,
        y: cy + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (breaking ? 65 : 28),
        life: 0,
        maxLife: breaking ? 0.5 + Math.random() * 0.25 : 0.28 + Math.random() * 0.18,
        size: breaking ? 1.8 + Math.random() * 1.8 : 1.15 + Math.random() * 1.15,
        color: i % 3 === 0 ? '#fff5d1' : i % 3 === 1 ? '#deb055' : '#9c6e1f',
      });
    }
    sparksRef.current = [...sparksRef.current, ...batch];
  }, []);

  const triggerPadlockHit = useCallback(
    (forceRatio: number, hitFromRight: boolean) => {
      if (stageRef.current !== 'locked') return;
      const now = performance.now();
      if (now - lastHitAtRef.current < 185) return;
      lastHitAtRef.current = now;

      const clampedForce = Math.max(0.55, Math.min(1.15, forceRatio));
      const nextHits = Math.min(hitsToBreakRef.current, hitsRef.current + 1);
      hitsRef.current = nextHits;
      setHits(nextHits);

      const dmgRatio = nextHits / hitsToBreakRef.current;
      const dir = hitFromRight ? -1 : 1;
      hitRingRef.current = 1;

      const rootRect = rootRef.current?.getBoundingClientRect();
      const lockRect = padlockRef.current?.getBoundingClientRect();
      const localX =
        rootRect && lockRect
          ? lockRect.left - rootRect.left + lockRect.width / 2
          : 168;
      const localY =
        rootRect && lockRect
          ? lockRect.top - rootRect.top + lockRect.height / 2
          : 122;

      if (nextHits >= hitsToBreakRef.current) {
        deleteAudio.playPadlockBreak();
        spawnBrassSparks(localX, localY, 14, true);
        flyingLockRef.current = {
          active: true,
          x: localX,
          y: localY,
          vx: dir * (115 + Math.random() * 45),
          vy: -175 - Math.random() * 35,
          rot: lockTiltRef.current,
          vrot: dir * (420 + Math.random() * 180),
          opacity: 1,
        };
        setFlyingLock({...flyingLockRef.current});
        stageRef.current = 'unlocked';
        setStage('unlocked');
        equippedRef.current = false;
        setHammerEquipped(false);
      } else {
        deleteAudio.playPadlockHit(clampedForce, dmgRatio);
        spawnBrassSparks(localX, localY, 6, false);
        lockTiltVelRef.current += dir * (330 + clampedForce * 210);
        lockXVelRef.current += dir * (105 + clampedForce * 65);
        lockYVelRef.current += 72;
      }
    },
    [spawnBrassSparks]
  );

  const equipHammer = useCallback((clientX: number, clientY: number) => {
    if (stageRef.current !== 'locked') return;
    deleteAudio.unlock();
    deleteAudio.playHammerGrab();
    const rect = rootRef.current?.getBoundingClientRect();
    const lx = rect ? clientX - rect.left : 168;
    const ly = rect ? clientY - rect.top : 118;
    pointerLocalRef.current = {x: lx, y: ly, vx: 0, vy: 0};
    prevPointerRef.current = {x: clientX, y: clientY, t: performance.now()};
    equippedRef.current = true;
    setHammerEquipped(true);
  }, []);

  const dropHammer = useCallback(() => {
    equippedRef.current = false;
    setHammerEquipped(false);
  }, []);

  const resetAll = useCallback(() => {
    const spot = getRestSpot();
    stageRef.current = 'locked';
    hitsRef.current = 0;
    shredRef.current = 0;
    lockTiltRef.current = 0;
    lockTiltVelRef.current = 0;
    lockXRef.current = 0;
    lockYRef.current = 0;
    glassTargetRef.current = 0;
    glassRef.current = 0;
    glassVelRef.current = 0;
    stripsRef.current = [];
    sparksRef.current = [];
    flyingLockRef.current.active = false;
    equippedRef.current = false;
    pressingRef.current = false;
    hammerPosRef.current = {x: spot.x, y: spot.y};
    hammerAngleRef.current = spot.angle;
    hammerAngleVelRef.current = 0;
    hammerLiftRef.current = 0;
    hammerOpacityRef.current = 1;

    setStage('locked');
    setHits(0);
    setShredProgress(0);
    setGlassAngle(0);
    setIsHoveringGlass(false);
    setLockTilt(0);
    setLockJoltX(0);
    setLockJoltY(0);
    setStrips([]);
    setSparks([]);
    setIsPressingDelete(false);
    setHammerEquipped(false);
    setHammerOpacity(1);
    setHammerPose({x: spot.x, y: spot.y, angle: spot.angle, lift: 0});
    setFlyingLock((fl) => ({...fl, active: false, opacity: 0}));
  }, [getRestSpot]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!equippedRef.current || stageRef.current !== 'locked') return;
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const now = performance.now();
      const prev = prevPointerRef.current;
      const dt = Math.max(0.008, (now - prev.t) / 1000);
      const vx = (e.clientX - prev.x) / dt;
      const vy = (e.clientY - prev.y) / dt;
      pointerLocalRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        vx: Math.max(-2400, Math.min(2400, vx)),
        vy: Math.max(-2400, Math.min(2400, vy)),
      };
      prevPointerRef.current = {x: e.clientX, y: e.clientY, t: now};
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!hammerGrabMetaRef.current.active) return;
      const meta = hammerGrabMetaRef.current;
      meta.active = false;
      const heldMs = performance.now() - meta.downAt;
      const movedPx = Math.hypot(e.clientX - meta.x, e.clientY - meta.y);
      // True grab-and-drag releases the hammer gently onto the lid on mouse up;
      // a quick click leaves it equipped so clicking/swinging both work naturally.
      if (heldMs > 180 && movedPx > 14 && stageRef.current === 'locked') {
        dropHammer();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && equippedRef.current) dropHammer();
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [dropHammer]);

  useEffect(() => {
    if (!hammerEquipped || stage !== 'locked') return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-hammer-ignore]')) return;
      const lockRect = padlockRef.current?.getBoundingClientRect();
      hammerAngleVelRef.current = -1020;
      if (lockRect) {
        const cx = lockRect.left + lockRect.width / 2;
        const cy = lockRect.top + lockRect.height / 2;
        if (Math.hypot(e.clientX - cx, e.clientY - cy) < 220) {
          const hitRight = e.clientX >= cx;
          window.setTimeout(() => {
            if (stageRef.current === 'locked' && equippedRef.current) {
              triggerPadlockHit(0.92, hitRight);
            }
          }, 70);
        }
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [hammerEquipped, stage, triggerPadlockHit]);

  useEffect(() => {
    if (!isDraggingGlass) return;
    const onMove = (e: PointerEvent) => {
      if (glassDragStartYRef.current === null) return;
      const dy = glassDragStartYRef.current - e.clientY;
      glassTargetRef.current = Math.max(0, Math.min(116, glassDragStartAngleRef.current + dy * 1.65));
    };
    const onUp = () => {
      setIsDraggingGlass(false);
      glassDragStartYRef.current = null;
      if (glassRef.current > 28) {
        glassTargetRef.current = 116;
        if (stageRef.current === 'unlocked') {
          stageRef.current = 'open';
          setStage('open');
          deleteAudio.playGlassOpen();
        }
      } else {
        glassTargetRef.current = 0;
        if (stageRef.current === 'open') {
          stageRef.current = 'unlocked';
          setStage('unlocked');
        }
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [isDraggingGlass]);

  useEffect(() => {
    if (!isPressingDelete) return;
    const onUp = () => setIsPressingDelete(false);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [isPressingDelete]);

  // Unified 60fps simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      const hp = hammerPosRef.current;
      const liftTarget = equippedRef.current && stageRef.current === 'locked' ? 1 : 0;
      const liftRes = stepSpring(hammerLiftRef.current, hammerLiftVelRef.current, liftTarget, 195, 22, dt);
      hammerLiftRef.current = Math.max(0, Math.min(1.06, liftRes.val));
      hammerLiftVelRef.current = liftRes.vel;

      if (equippedRef.current && stageRef.current === 'locked') {
        const p = pointerLocalRef.current;
        const followRate = Math.min(1, dt * 21);
        hp.x += (p.x - hp.x) * followRate;
        hp.y += (p.y - hp.y) * followRate;

        const horizTorque = Math.max(-92, Math.min(92, -p.vx * 0.052));
        const vertTorque = Math.max(-30, Math.min(30, p.vy * 0.016));
        const restAngle = -26 + horizTorque + vertTorque;

        const angRes = stepSpring(
          hammerAngleRef.current,
          hammerAngleVelRef.current,
          restAngle,
          175,
          11.5,
          dt
        );
        hammerAngleRef.current = Math.max(-128, Math.min(86, angRes.val));
        hammerAngleVelRef.current = angRes.vel;

        // Exact rotated steel striking-face position relative to pivot (26, 78)
        const rootRect = rootRef.current?.getBoundingClientRect();
        const lockRect = padlockRef.current?.getBoundingClientRect();
        if (rootRect && lockRect) {
          const rad = (hammerAngleRef.current * Math.PI) / 180;
          const headX = hp.x + 18 * Math.cos(rad) + 64 * Math.sin(rad);
          const headY = hp.y + 18 * Math.sin(rad) - 64 * Math.cos(rad);
          const cx = lockRect.left - rootRect.left + lockRect.width / 2;
          const cy = lockRect.top - rootRect.top + lockRect.height / 2;
          const dist = Math.hypot(headX - cx, headY - cy);
          const swingSpeed = Math.hypot(p.vx, p.vy) + Math.abs(hammerAngleVelRef.current) * 1.1;

          if (dist < 42 && swingSpeed > 240) {
            const force = Math.min(1.15, (swingSpeed - 110) / 760);
            const hitFromRight = headX >= cx;
            triggerPadlockHit(force, hitFromRight);
            hammerAngleVelRef.current = hitFromRight ? 390 : -390;
          }
        }

        p.vx *= Math.exp(-9 * dt);
        p.vy *= Math.exp(-9 * dt);
      } else {
        const spot = getRestSpot();
        const returnRate = Math.min(1, dt * 11);
        hp.x += (spot.x - hp.x) * returnRate;
        hp.y += (spot.y - hp.y) * returnRate;
        const angRes = stepSpring(
          hammerAngleRef.current,
          hammerAngleVelRef.current,
          spot.angle,
          160,
          19,
          dt
        );
        hammerAngleRef.current = angRes.val;
        hammerAngleVelRef.current = angRes.vel;
      }

      const targetOp = stageRef.current === 'locked' ? 1 : 0;
      hammerOpacityRef.current += (targetOp - hammerOpacityRef.current) * Math.min(1, dt * 4);
      setHammerOpacity((v) => (Math.abs(v - hammerOpacityRef.current) > 0.01 ? hammerOpacityRef.current : v));

      setHammerPose({
        x: hp.x,
        y: hp.y,
        angle: hammerAngleRef.current,
        lift: hammerLiftRef.current,
      });

      if (stageRef.current === 'locked') {
        const dmgRatio = hitsRef.current / hitsToBreakRef.current;
        const tRes = stepSpring(
          lockTiltRef.current,
          lockTiltVelRef.current,
          dmgRatio * 12,
          240,
          15,
          dt
        );
        lockTiltRef.current = tRes.val;
        lockTiltVelRef.current = tRes.vel;

        const xRes = stepSpring(lockXRef.current, lockXVelRef.current, 0, 260, 17, dt);
        lockXRef.current = xRes.val;
        lockXVelRef.current = xRes.vel;

        const yRes = stepSpring(
          lockYRef.current,
          lockYVelRef.current,
          dmgRatio * 2.5,
          260,
          17,
          dt
        );
        lockYRef.current = yRes.val;
        lockYVelRef.current = yRes.vel;

        setLockTilt((v) => (Math.abs(v - lockTiltRef.current) > 0.08 ? lockTiltRef.current : v));
        setLockJoltX((v) => (Math.abs(v - lockXRef.current) > 0.05 ? lockXRef.current : v));
        setLockJoltY((v) => (Math.abs(v - lockYRef.current) > 0.05 ? lockYRef.current : v));
      }

      if (hitRingRef.current > 0) {
        hitRingRef.current = Math.max(0, hitRingRef.current - dt * 3.6);
        setHitRing(hitRingRef.current);
      }

      if (flyingLockRef.current.active) {
        const fl = flyingLockRef.current;
        fl.vy += 860 * dt;
        fl.x += fl.vx * dt;
        fl.y += fl.vy * dt;
        fl.rot += fl.vrot * dt;
        fl.opacity = Math.max(0, fl.opacity - dt * 0.95);
        if (fl.opacity <= 0.01) fl.active = false;
        setFlyingLock({...fl});
      }

      const gRes = stepSpring(
        glassRef.current,
        glassVelRef.current,
        glassTargetRef.current,
        215,
        22,
        dt
      );
      glassRef.current = Math.max(0, Math.min(120, gRes.val));
      glassVelRef.current = gRes.vel;
      setGlassAngle((v) => (Math.abs(v - glassRef.current) > 0.08 ? glassRef.current : v));

      const targetDepth = pressingRef.current && stageRef.current === 'open' ? 1 : 0;
      const bRes = stepSpring(btnDepthRef.current, btnDepthVelRef.current, targetDepth, 440, 30, dt);
      btnDepthRef.current = Math.max(0, Math.min(1.08, bRes.val));
      btnDepthVelRef.current = bRes.vel;
      setButtonDepth((v) => (Math.abs(v - btnDepthRef.current) > 0.005 ? btnDepthRef.current : v));

      if (pressingRef.current && stageRef.current === 'open' && shredRef.current < 1) {
        shredRef.current = Math.min(1, shredRef.current + dt * shredRateRef.current);
        setShredProgress(shredRef.current);

        shredAudioTimerRef.current += dt;
        if (shredAudioTimerRef.current >= 0.072) {
          shredAudioTimerRef.current = 0;
          deleteAudio.playShredTick(shredRef.current);
        }

        stripSpawnTimerRef.current += dt;
        if (stripSpawnTimerRef.current >= 0.032) {
          stripSpawnTimerRef.current = 0;
          const rootW = rootRef.current?.clientWidth ?? 336;
          const usableW = Math.max(180, rootW - 28);
          const count = 2 + (Math.random() > 0.4 ? 1 : 0);
          const batch: PaperStrip[] = [];
          for (let i = 0; i < count; i++) {
            const x = 14 + Math.random() * usableW;
            const roll = Math.random();
            batch.push({
              id: stripIdRef.current++,
              x,
              y: 0,
              vx: (Math.random() - 0.5) * 38,
              vy: 48 + Math.random() * 68,
              w: 4.2 + Math.random() * 4.5,
              h: 12 + Math.random() * 14,
              rot: (Math.random() - 0.5) * 26,
              vrot: (Math.random() - 0.5) * 145,
              swayPhase: Math.random() * Math.PI * 2,
              swaySpeed: 4.5 + Math.random() * 4,
              accent: roll < 0.14 ? 'red' : roll < 0.62 ? 'ink' : 'blank',
              life: 0,
              maxLife: 1.0 + Math.random() * 0.45,
            });
          }
          stripsRef.current = [...stripsRef.current, ...batch];
        }

        if (shredRef.current >= 1) {
          deleteAudio.playShredComplete();
          pressingRef.current = false;
          setIsPressingDelete(false);
          stageRef.current = 'deleted';
          setStage('deleted');
          onDeleteRef.current?.();
        }
      }

      if (sparksRef.current.length > 0) {
        const next: Spark[] = [];
        for (const s of sparksRef.current) {
          const life = s.life + dt;
          if (life >= s.maxLife) continue;
          next.push({
            ...s,
            x: s.x + s.vx * dt,
            y: s.y + s.vy * dt,
            vx: s.vx * Math.exp(-2.2 * dt),
            vy: s.vy + 520 * dt,
            life,
          });
        }
        sparksRef.current = next;
        setSparks(next);
      }

      if (stripsRef.current.length > 0) {
        const next: PaperStrip[] = [];
        for (const st of stripsRef.current) {
          const life = st.life + dt;
          if (life >= st.maxLife) continue;
          const sway = Math.sin(life * st.swaySpeed + st.swayPhase) * 22;
          next.push({
            ...st,
            x: st.x + (st.vx + sway) * dt,
            y: st.y + st.vy * dt,
            vx: st.vx * Math.exp(-1.5 * dt),
            vy: Math.min(225, st.vy + 165 * dt),
            rot: st.rot + st.vrot * dt,
            life,
          });
        }
        stripsRef.current = next;
        setStrips(next);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [getRestSpot, triggerPadlockHit]);

  const handleGlassClick = () => {
    deleteAudio.unlock();
    if (stage === 'locked') return;
    if (stage === 'unlocked') {
      glassTargetRef.current = 116;
      stageRef.current = 'open';
      setStage('open');
      deleteAudio.playGlassOpen();
    } else if (stage === 'open' && !isPressingDelete) {
      glassTargetRef.current = 0;
      stageRef.current = 'unlocked';
      setStage('unlocked');
    }
  };

  const handleGlassPointerDown = (e: React.PointerEvent) => {
    if (stage !== 'unlocked' && stage !== 'open') return;
    glassDragStartYRef.current = e.clientY;
    glassDragStartAngleRef.current = glassRef.current;
    setIsDraggingGlass(true);
  };

  const handleDeletePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (stage !== 'open') return;
    deleteAudio.unlock();
    deleteAudio.playButtonPress();
    setIsPressingDelete(true);
  };

  const handleRestore = () => {
    deleteAudio.unlock();
    deleteAudio.playGlassOpen();
    resetAll();
    onRestore?.();
  };

  const dmgRatio = hits / Math.max(1, hitsToBreak);
  const isShredding = isPressingDelete && stage === 'open';
  const fileTranslateY = shredProgress * 82;

  return (
    <div ref={rootRef} className={`relative select-none overflow-visible ${className}`}>
      {/* Clean ordinary file row — feeds down into the hidden razor-thin shredder throat */}
      <div className="relative h-[74px]">
        {stage !== 'deleted' ? (
          <div className="relative h-[70px] overflow-hidden rounded-t-[10px]">
            <div
              className="relative flex items-center gap-3 rounded-[10px] px-3.5 py-3 will-change-transform"
              style={{
                backgroundColor: '#fafafa',
                border: '1px solid rgba(17, 17, 19, 0.08)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.9)',
                transform: `translateY(${fileTranslateY.toFixed(2)}px) ${
                  isShredding
                    ? `translateX(${(Math.sin(shredProgress * 120) * 0.45).toFixed(2)}px)`
                    : ''
                }`,
              }}
            >
              <div
                className="relative w-9 h-11 shrink-0 rounded-[4px] overflow-hidden flex flex-col px-1.5 pt-1.5 gap-[3px]"
                style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid rgba(17,17,19,0.12)',
                  boxShadow: '0 1px 4px rgba(17,17,19,0.05)',
                }}
              >
                <div className="h-[2px] w-3.5 rounded-full bg-[#e11d48]" />
                <div className="h-[1.5px] w-full rounded-full bg-[#111113]/18" />
                <div className="h-[1.5px] w-4/5 rounded-full bg-[#111113]/14" />
                <div className="h-[1.5px] w-full rounded-full bg-[#111113]/14" />
                <div className="h-[1.5px] w-2/3 rounded-full bg-[#111113]/12" />
              </div>

              <div className="min-w-0 flex-1">
                <p
                  className="text-[14px] font-medium truncate tracking-[-0.015em]"
                  style={{color: '#111113'}}
                >
                  {fileName}
                </p>
                <p className="mt-0.5 text-[12px]" style={{color: '#71717a'}}>
                  {fileMeta}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-[70px] items-center justify-between rounded-[10px] border border-dashed border-[#111113]/12 bg-[#fafafa] px-4">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#111113]">
              <Check className="w-4 h-4 text-[#0f766e]" />
              <span>File deleted</span>
            </div>
            <button
              type="button"
              onClick={handleRestore}
              className="inline-flex items-center gap-1 text-[12px] text-[#666870] hover:text-[#111113] underline underline-offset-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restore</span>
            </button>
          </div>
        )}

        {/* Hidden precision shredder slot along the bottom lip of the file row */}
        <div
          className="pointer-events-none absolute left-0 right-0 bottom-0 h-[5px] rounded-full flex items-center justify-center transition-opacity duration-200"
          style={{
            background: 'linear-gradient(180deg, #1b1d22 0%, #090a0d 65%, #2a2e37 100%)',
            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.85)',
            opacity: stage === 'open' || shredProgress > 0 ? 1 : 0,
          }}
        >
          <div
            className="w-[95%] h-[1.5px] rounded-full transition-all duration-150"
            style={{
              backgroundColor: isShredding ? '#f43f5e' : '#050507',
              boxShadow: isShredding ? '0 0 8px rgba(244,63,94,0.75)' : 'none',
            }}
          />
        </div>

        {/* Curling paper strips falling out below the shredder slot */}
        <div className="pointer-events-none absolute left-0 right-0 top-[74px] h-[150px] overflow-visible z-30">
          {strips.map((st) => {
            const alpha = Math.max(0, 1 - Math.pow(st.life / st.maxLife, 1.8));
            return (
              <div
                key={st.id}
                style={{
                  position: 'absolute',
                  left: `${st.x}px`,
                  top: `${st.y}px`,
                  width: `${st.w}px`,
                  height: `${st.h}px`,
                  opacity: alpha,
                  transform: `translate(-50%, 0) rotate(${st.rot.toFixed(1)}deg)`,
                  backgroundColor: '#fcfcfd',
                  border: '0.5px solid rgba(17,17,19,0.16)',
                  boxShadow: '0 1px 2px rgba(17,17,19,0.08)',
                  borderRadius: '1px',
                }}
              >
                {st.accent === 'red' && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '1px',
                      right: '1px',
                      top: '2px',
                      height: '2px',
                      backgroundColor: 'rgba(225,29,72,0.72)',
                    }}
                  />
                )}
                {st.accent === 'ink' && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '1px',
                      right: '1px',
                      top: '4px',
                      height: '1.5px',
                      backgroundColor: 'rgba(17,17,19,0.22)',
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Single Iconic Unit: Anodized Space-Black Emergency Case + Dark Chamber + Clear Tempered Glass Lid + Brass Lock + Breaker Hammer */}
      <div
        ref={buttonBoxRef}
        className="relative mt-4 h-[58px] w-full rounded-[12px] p-[6px]"
        style={{
          perspective: '560px',
          // Precision anodized space-black aluminum enclosure — lets the crimson Delete button glow inside
          background:
            'linear-gradient(180deg, #32353d 0%, #202228 48%, #131519 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(0,0,0,0.65), 0 0 0 0.5px rgba(17,17,19,0.5), 0 12px 26px -12px rgba(17,17,19,0.45)',
        }}
      >
        {/* Subtle inner machined chamfer ring separating outer shell from glass chamber */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[5px] rounded-[7.5px]"
          style={{
            background: 'linear-gradient(180deg, #0b0c0f 0%, #15171c 100%)',
            boxShadow:
              'inset 0 2px 6px rgba(0,0,0,0.8), 0 0 0 0.5px rgba(255,255,255,0.1)',
          }}
        />

        {/* Crisp tactile Delete button seated inside the dark red-framed chamber */}
        <button
          type="button"
          onPointerDown={handleDeletePointerDown}
          disabled={stage !== 'open'}
          className="focus-ring relative w-full h-full rounded-[7px] font-medium text-[14px] tracking-[-0.012em] text-white flex items-center justify-center cursor-pointer disabled:cursor-not-allowed overflow-hidden transition-[filter,box-shadow] duration-150"
          style={{
            background:
              stage === 'deleted'
                ? 'linear-gradient(180deg, #2d3038 0%, #202228 100%)'
                : 'linear-gradient(180deg, #e6394c 0%, #c81e31 100%)',
            color: stage === 'deleted' ? '#71717a' : '#ffffff',
            boxShadow:
              stage === 'deleted'
                ? 'inset 0 1px 0 rgba(255,255,255,0.08)'
                : isPressingDelete
                  ? 'inset 0 1px 0 rgba(255,255,255,0.14)'
                  : 'inset 0 1px 0 rgba(255,210,214,0.36), 0 2px 8px rgba(0,0,0,0.45)',
            transform: `translateY(${(buttonDepth * 1.6).toFixed(2)}px) scale(${(1 - buttonDepth * 0.015).toFixed(4)})`,
          }}
        >
          {shredProgress > 0 && shredProgress < 1 && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 bg-black/20"
              style={{width: `${shredProgress * 100}%`}}
            />
          )}
          <span className="relative z-10">{buttonLabel}</span>
        </button>

        {/* Minimal dark recessed notch on bottom frame where the padlock catches */}
        {stage !== 'deleted' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 -bottom-[1px] w-7 h-[5px] rounded-t-[2px] z-[12]"
            style={{
              backgroundColor: '#090a0d',
              boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.85)',
            }}
          />
        )}

        {/* Pure Frameless Tempered Glass Pane — ZERO metal caging, ZERO bulky hinge bars */}
        {stage !== 'deleted' && (
          <div
            onClick={handleGlassClick}
            onPointerDown={handleGlassPointerDown}
            onMouseEnter={() => setIsHoveringGlass(true)}
            onMouseLeave={() => setIsHoveringGlass(false)}
            role="button"
            tabIndex={stage === 'unlocked' || stage === 'open' ? 0 : -1}
            aria-label={stage === 'open' ? 'Close safety glass' : 'Open safety glass'}
            className={`absolute inset-[4px] rounded-[8px] overflow-hidden z-[14] ${
              stage === 'unlocked' || stage === 'open'
                ? 'cursor-grab active:cursor-grabbing'
                : 'cursor-pointer'
            }`}
            style={{
              transformOrigin: '50% 0%',
              transform: `rotateX(${glassAngle.toFixed(1)}deg)`,
              background:
                'linear-gradient(140deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 42%, rgba(255,255,255,0.12) 100%)',
              border: '1px solid rgba(255,255,255,0.52)',
              boxShadow:
                'inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -1.5px 0 rgba(255,255,255,0.35), 0 4px 12px rgba(0,0,0,0.28)',
              pointerEvents: glassAngle > 85 ? 'none' : 'auto',
              opacity: glassAngle > 105 ? 0 : 1,
            }}
          >
            {/* Clean twin diagonal tempered-glass specular sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 left-9 w-10 h-28"
              style={{
                transform: `translateX(${(glassAngle * 0.22).toFixed(1)}px) rotate(24deg)`,
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.38) 50%, rgba(255,255,255,0) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 left-24 w-3 h-28"
              style={{
                transform: `translateX(${(glassAngle * 0.22).toFixed(1)}px) rotate(24deg)`,
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.22) 50%, rgba(255,255,255,0) 100%)',
              }}
            />
            {/* Delicate bottom edge glass refraction lip once unlocked */}
            {stage === 'unlocked' && (
              <div
                aria-hidden="true"
                className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-10 h-[2px] rounded-full bg-white/55"
              />
            )}
          </div>
        )}

        {/* Machined Brass Padlock Seated Cleanly Through the Bottom Red Case Catch */}
        {stage === 'locked' && (
          <button
            type="button"
            ref={padlockRef}
            data-hammer-ignore="true"
            onClick={(e) => {
              e.stopPropagation();
              const rect = padlockRef.current?.getBoundingClientRect();
              const hitRight = rect ? e.clientX >= rect.left + rect.width / 2 : false;
              if (!hammerEquipped) {
                equipHammer(e.clientX, e.clientY);
                window.setTimeout(() => {
                  if (stageRef.current === 'locked') {
                    hammerAngleVelRef.current = -960;
                    triggerPadlockHit(0.88, hitRight);
                  }
                }, 95);
              } else {
                hammerAngleVelRef.current = -980;
                triggerPadlockHit(0.92, hitRight);
              }
            }}
            aria-label="Unlock delete button"
            className="focus-ring absolute left-1/2 bottom-[-25px] z-[20] cursor-pointer rounded-md transition-transform hover:scale-[1.04]"
            style={{
              transform: `translate(calc(-50% + ${lockJoltX.toFixed(1)}px), ${lockJoltY.toFixed(1)}px) rotate(${lockTilt.toFixed(1)}deg)`,
              transformOrigin: '50% 4px',
            }}
          >
            {hitRing > 0.02 && (
              <div
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#d8a238]"
                style={{
                  width: `${30 + (1 - hitRing) * 44}px`,
                  height: `${30 + (1 - hitRing) * 44}px`,
                  opacity: hitRing * 0.72,
                }}
              />
            )}

            <svg
              width="30"
              height="36"
              viewBox="0 0 42 50"
              className="block drop-shadow-[0_6px_10px_rgba(17,17,19,0.32)]"
            >
              <defs>
                <linearGradient id="gdcBrass" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#8a621c" />
                  <stop offset="28%" stopColor="#f3d285" />
                  <stop offset="56%" stopColor="#c9953c" />
                  <stop offset="88%" stopColor="#775215" />
                  <stop offset="100%" stopColor="#4c330b" />
                </linearGradient>
                <linearGradient id="gdcShackle" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3c404a" />
                  <stop offset="35%" stopColor="#d4d8e2" />
                  <stop offset="68%" stopColor="#6c7280" />
                  <stop offset="100%" stopColor="#262930" />
                </linearGradient>
              </defs>

              <g
                transform={`translate(0, ${(-dmgRatio * 5).toFixed(1)}) rotate(${(dmgRatio * 14).toFixed(1)}, 12, 22)`}
              >
                <path
                  d="M 12 22 L 12 10 C 12 4.5 16 1.5 21 1.5 C 26 1.5 30 4.5 30 10 L 30 22"
                  fill="none"
                  stroke="url(#gdcShackle)"
                  strokeWidth="4.8"
                  strokeLinecap="round"
                />
              </g>

              <rect
                x="5"
                y="19"
                width="32"
                height="27"
                rx="4.2"
                fill="url(#gdcBrass)"
                stroke="#52370c"
                strokeWidth="0.9"
              />
              <line
                x1="8"
                y1="20.4"
                x2="34"
                y2="20.4"
                stroke="rgba(255,248,220,0.82)"
                strokeWidth="0.9"
              />
              <circle cx="21" cy="30" r="3.2" fill="#2d200a" />
              <path d="M 19.8 31.5 L 19 37.5 L 23 37.5 L 22.2 31.5 Z" fill="#2d200a" />

              {Array.from({length: hitsToBreak}, (_, i) => {
                const gap = 22 / Math.max(1, hitsToBreak - 1);
                const px = hitsToBreak === 1 ? 21 : 10 + i * gap;
                return (
                  <circle
                    key={i}
                    cx={px}
                    cy="42"
                    r="1.3"
                    fill={i < hits ? 'rgba(30,18,2,0.84)' : 'rgba(255,245,214,0.42)'}
                  />
                );
              })}

              {hits >= 1 && (
                <path
                  d="M 9 25 L 14 28.4 L 12.6 30.8"
                  fill="none"
                  stroke="rgba(52,32,4,0.65)"
                  strokeWidth="1.0"
                  strokeLinecap="round"
                />
              )}
              {hits >= 2 && (
                <path
                  d="M 33 24 L 26.5 28.2 L 28.5 33"
                  fill="none"
                  stroke="rgba(42,26,3,0.78)"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                />
              )}
              {hits >= 3 && (
                <path
                  d="M 12 39 L 17.5 34.5 M 25.5 36 L 31 40"
                  fill="none"
                  stroke="rgba(30,18,2,0.85)"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        )}

        {/* Flush Anodized Dark Catch Loop bridging the bottom rim in front of the padlock shackle */}
        {stage !== 'deleted' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 -bottom-[3px] z-[23]"
          >
            <svg width="24" height="10" viewBox="0 0 24 10" className="block drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]">
              <path
                d="M 6 0.5 L 6 5.5 C 6 7.8 8.6 9 12 9 C 15.4 9 18 7.8 18 5.5 L 18 0.5"
                fill="none"
                stroke="#2c303a"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M 6 1 L 6 5.2 C 6 7.2 8.6 8.2 12 8.2 C 15.4 8.2 18 7.2 18 5.2 L 18 1"
                fill="none"
                stroke="rgba(255,255,255,0.38)"
                strokeWidth="0.9"
                strokeLinecap="round"
              />
            </svg>
          </div>
        )}
      </div>

      {/* Tumbling Broken Brass Padlock */}
      {flyingLock.active && (
        <div
          className="pointer-events-none absolute z-40"
          style={{
            left: `${flyingLock.x}px`,
            top: `${flyingLock.y}px`,
            opacity: flyingLock.opacity,
            transform: `translate(-50%, -50%) rotate(${flyingLock.rot.toFixed(1)}deg)`,
          }}
        >
          <svg width="30" height="36" viewBox="0 0 42 50" className="block drop-shadow-[0_8px_14px_rgba(17,17,19,0.22)]">
            <path
              d="M 12 22 L 12 10 C 12 4.5 16 1 21 1 C 26 1 30 4.5 30 10 L 30 17"
              fill="none"
              stroke="#858c9b"
              strokeWidth="4.4"
              strokeLinecap="round"
            />
            <rect x="5" y="19" width="32" height="27" rx="4.2" fill="#cfa046" stroke="#52370c" strokeWidth="0.9" />
            <circle cx="21" cy="30" r="3.2" fill="#2d200a" />
            <path d="M 19.8 31.5 L 19 37.5 L 23 37.5 L 22.2 31.5 Z" fill="#2d200a" />
          </svg>
        </div>
      )}

      {/* Brass Impact Sparks */}
      {sparks.length > 0 && (
        <div className="pointer-events-none absolute inset-0 overflow-visible z-40">
          {sparks.map((s, idx) => {
            const alpha = Math.max(0, 1 - s.life / s.maxLife);
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `${s.x}px`,
                  top: `${s.y}px`,
                  width: `${s.size * 2}px`,
                  height: `${s.size * 2}px`,
                  borderRadius: '999px',
                  backgroundColor: s.color,
                  opacity: alpha,
                  transform: 'translate(-50%, -50%)',
                }}
              />
            );
          })}
        </div>
      )}

      {/* Compact Forged Breaker Hammer resting directly ON the glass case — click OR grab & swing */}
      {hammerOpacity > 0.01 && (
        <div
          data-hammer-ignore="true"
          onPointerDown={(e) => {
            if (stage !== 'locked') return;
            e.stopPropagation();
            if (!hammerEquipped) {
              hammerGrabMetaRef.current = {
                downAt: performance.now(),
                x: e.clientX,
                y: e.clientY,
                active: true,
              };
              equipHammer(e.clientX, e.clientY);
            } else {
              dropHammer();
            }
          }}
          className={`absolute z-50 touch-none ${
            stage === 'locked' && !hammerEquipped
              ? 'cursor-grab pointer-events-auto active:cursor-grabbing'
              : 'pointer-events-none'
          }`}
          style={{
            left: `${hammerPose.x.toFixed(1)}px`,
            top: `${hammerPose.y.toFixed(1)}px`,
            opacity: hammerOpacity,
            transform: `translate(-26px, -78px) rotate(${hammerPose.angle.toFixed(1)}deg) scale(${(0.74 + hammerPose.lift * 0.26).toFixed(3)})`,
            transformOrigin: '26px 78px',
            filter: `drop-shadow(0 ${(2 + hammerPose.lift * 12).toFixed(1)}px ${(3 + hammerPose.lift * 14).toFixed(1)}px rgba(17,17,19,${(0.26 + hammerPose.lift * 0.08).toFixed(2)}))`,
          }}
          aria-label="Pick up hammer"
        >
          <svg width="56" height="94" viewBox="0 0 56 94" className="block">
            <defs>
              <linearGradient id="gdcWood2" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#4f331d" />
                <stop offset="38%" stopColor="#a7764b" />
                <stop offset="76%" stopColor="#6f4728" />
                <stop offset="100%" stopColor="#3a2312" />
              </linearGradient>
              <linearGradient id="gdcSteel2" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#a6aebf" />
                <stop offset="32%" stopColor="#495060" />
                <stop offset="75%" stopColor="#232630" />
                <stop offset="100%" stopColor="#121419" />
              </linearGradient>
            </defs>
            {/* Turned walnut shaft */}
            <path
              d="M 22.5 20 L 29.5 20 L 32 82 Q 32 89 26 89 Q 20 89 20 82 Z"
              fill="url(#gdcWood2)"
              stroke="#331e0f"
              strokeWidth="0.9"
            />
            {/* Brushed stainless collar with signature emergency-red accent ring */}
            <rect x="21.5" y="25" width="9" height="4.5" rx="1" fill="#9ca3b4" stroke="#2c303a" strokeWidth="0.6" />
            <rect x="22" y="27" width="8" height="1.5" rx="0.4" fill="#c81e31" />
            {/* Machined safety-glass breaker head: tapered cone tip left, flat striking face right */}
            <path
              d="M 3 14 L 10 9 L 44 9 L 50 11 L 50 21 L 44 23 L 10 23 L 3 18 Z"
              fill="url(#gdcSteel2)"
              stroke="#0f1116"
              strokeWidth="0.9"
            />
            <rect x="46.5" y="10.8" width="3.5" height="10.4" rx="0.8" fill="#d8dde8" />
            <line x1="11" y1="11.2" x2="43" y2="11.2" stroke="rgba(255,255,255,0.72)" strokeWidth="1.1" />
          </svg>
        </div>
      )}
    </div>
  );
};
