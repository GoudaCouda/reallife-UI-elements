import React, {useEffect, useRef, useState} from 'react';
import {PasswordAnalysis} from '../lib/passwordStrength';
import {structuralAudio} from '../lib/structuralAudio';

export interface DropStageInfo {
  stage: 0 | 1 | 2 | 3 | 4;
  label: string;
  weight: string;
  minEntropy: number;
  impulse: number;
  shake: number;
  gravity: number;
  dropVel: number;
  windupSec: number;
  holdSec: number;
}

export const DROP_STAGES: DropStageInfo[] = [
  {
    stage: 0,
    label: '5 kg brass weight',
    weight: '5 kg',
    minEntropy: 22,
    impulse: 155,
    shake: 44,
    gravity: 1200,
    dropVel: 340,
    windupSec: 0.14,
    holdSec: 0.24,
  },
  {
    stage: 1,
    label: '25 kg iron block',
    weight: '25 kg',
    minEntropy: 38,
    impulse: 265,
    shake: 88,
    gravity: 1550,
    dropVel: 430,
    windupSec: 0.18,
    holdSec: 0.28,
  },
  {
    stage: 2,
    label: '100 kg steel anvil',
    weight: '100 kg',
    minEntropy: 56,
    impulse: 380,
    shake: 150,
    gravity: 1950,
    dropVel: 520,
    windupSec: 0.24,
    holdSec: 0.34,
  },
  {
    stage: 3,
    label: '500 kg wrecking ball',
    weight: '500 kg',
    minEntropy: 74,
    impulse: 520,
    shake: 235,
    gravity: 2450,
    dropVel: 620,
    windupSec: 0.34,
    holdSec: 0.48,
  },
  // Secret Easter-egg stage dropped only on the strongest ('hardened') passwords
  {
    stage: 4,
    label: 'grand piano',
    weight: '450 kg',
    minEntropy: 0,
    impulse: 600,
    shake: 280,
    gravity: 2200,
    dropVel: 580,
    windupSec: 0.42,
    holdSec: 0.85,
  },
];

export interface GauntletResult {
  passed: boolean;
  failedStage: DropStageInfo | null;
}

interface StructuralBridgeProps {
  analysis: PasswordAnalysis;
  /** Incremented on submit to trigger the escalating 4-item drop gauntlet. */
  stressTestNonce: number;
  /** Incremented on every keystroke for crisp mechanical bounce. */
  keyPulseNonce: number;
  /** Called as each of the 4 items begins dropping (null when finished/idle). */
  onStageChange?: (stage: DropStageInfo | null) => void;
  /** Called once the gauntlet completes (either all 4 passed or bridge fractured). */
  onTestComplete?: (result: GauntletResult) => void;
  /** Reports fracture state cleanly back to the parent form. */
  onFractureChange?: (fractured: boolean) => void;
  /** Reports vertical recoil shake for the password field. */
  onImpactShake?: (px: number) => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  isDust?: boolean;
  isShard?: boolean;
  rot?: number;
  vrot?: number;
}

const VB_W = 336;
const VB_H = 78;
const SPAN_LEFT = 0;
const SPAN_RIGHT = 336;
const SPAN_WIDTH = SPAN_RIGHT - SPAN_LEFT;
const DECK_Y = 6;
const PANEL_COUNT = 8;
const FLOOR_Y = 70;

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
 * Renders the 4 escalating machined drop items centered at (0, 0) where y = 0
 * is the exact bottom contact face touching the bridge deck.
 */
function DropWeightArt({stage}: {stage: 0 | 1 | 2 | 3 | 4}) {
  if (stage === 0) {
    // 1. Lathed Brushed-Brass Lab Calibration Mass (5 kg)
    return (
      <g>
        {/* Knurled lift knob */}
        <rect x="-4" y="-21" width="8" height="4" rx="1.2" fill="url(#sbBrass)" stroke="#5c4014" strokeWidth="0.6" />
        <rect x="-2.2" y="-17.5" width="4.4" height="3" fill="#8f6728" />
        {/* Tapered cylinder shoulder */}
        <path
          d="M -7 -14.5 L 7 -14.5 L 9.5 -10.5 L 9.5 -1.2 Q 9.5 0 8.2 0 L -8.2 0 Q -9.5 0 -9.5 -1.2 L -9.5 -10.5 Z"
          fill="url(#dwBrassBody)"
          stroke="#4d3510"
          strokeWidth="0.65"
        />
        <line x1="-6.8" y1="-13.6" x2="6.8" y2="-13.6" stroke="rgba(255,250,224,0.72)" strokeWidth="0.8" />
        <text
          x="0"
          y="-4.6"
          textAnchor="middle"
          fill="rgba(42,26,6,0.88)"
          style={{fontFamily: 'var(--font-mono)', fontSize: '5.5px', fontWeight: 700}}
        >
          5kg
        </text>
      </g>
    );
  }

  if (stage === 1) {
    // 2. Heavy Cast-Iron Chamfered Kettle Block (25 kg)
    return (
      <g>
        {/* Steel handle bail */}
        <path
          d="M -8 -18 L -8 -24 Q -8 -27 -4.5 -27 L 4.5 -27 Q 8 -27 8 -24 L 8 -18"
          fill="none"
          stroke="url(#dwIronHandle)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Chamfered trapezoidal iron mass */}
        <path
          d="M -13 -18 L 13 -18 L 16 -13 L 16 -1.8 L 13.8 0 L -13.8 0 L -16 -1.8 L -16 -13 Z"
          fill="url(#dwIronBody)"
          stroke="#111216"
          strokeWidth="0.8"
        />
        <line x1="-12" y1="-16.8" x2="12" y2="-16.8" stroke="rgba(255,255,255,0.34)" strokeWidth="0.8" />
        <text
          x="0"
          y="-6.2"
          textAnchor="middle"
          fill="rgba(240,242,248,0.88)"
          style={{fontFamily: 'var(--font-mono)', fontSize: '6.5px', fontWeight: 600, letterSpacing: '0.02em'}}
        >
          25 kg
        </text>
      </g>
    );
  }

  if (stage === 2) {
    // 3. Classic Forged Tool-Steel Blacksmith Anvil (100 kg)
    return (
      <g>
        {/* Iconic horn, working face, neck, and flared feet */}
        <path
          d="M -29 -19.5 L -16 -22 L 15 -22 L 26 -22 L 25.5 -17.5 L 15.5 -16 L 12 -10 L 18 -4.5 L 18 0 L -15 0 L -15 -4.5 L -9.5 -10 L -12.5 -16 L -20 -17 Z"
          fill="url(#dwAnvilBody)"
          stroke="#0f1115"
          strokeWidth="0.8"
        />
        {/* Bright polished top working face */}
        <line x1="-15.5" y1="-21.4" x2="25.2" y2="-21.4" stroke="rgba(255,255,255,0.72)" strokeWidth="1.2" />
        {/* Horn highlight */}
        <line x1="-27" y1="-19.6" x2="-16.5" y2="-21.4" stroke="rgba(255,255,255,0.45)" strokeWidth="0.8" />
        {/* Hardy hole silhouette */}
        <rect x="19" y="-21.5" width="3" height="2" rx="0.4" fill="rgba(0,0,0,0.65)" />
        <text
          x="1.5"
          y="-10.8"
          textAnchor="middle"
          fill="rgba(244,246,250,0.9)"
          style={{fontFamily: 'var(--font-mono)', fontSize: '6.6px', fontWeight: 700}}
        >
          100 kg
        </text>
      </g>
    );
  }

  // 4. Massive Brushed-Titanium Wrecking Ball on Chain (500 kg)
  if (stage === 3) {
    return (
      <g>
        {/* Heavy braided steel chain links disappearing behind password box */}
        {[-48, -42, -36, -30].map((cy, idx) => (
          <rect
            key={idx}
            x={idx % 2 === 0 ? -2.2 : -1.3}
            y={cy}
            width={idx % 2 === 0 ? 4.4 : 2.6}
            height="6.5"
            rx="1.6"
            fill={idx % 2 === 0 ? 'none' : '#525866'}
            stroke="#272b34"
            strokeWidth={idx % 2 === 0 ? 1.5 : 0.7}
          />
        ))}
        {/* Shackle collar lug */}
        <rect x="-5.5" y="-33" width="11" height="5" rx="1.6" fill="url(#sbPier)" stroke="#14161b" strokeWidth="0.6" />
        {/* Monstrous 3D Titanium Sphere */}
        <circle cx="0" cy="-16" r="16.2" fill="url(#dwBallGrad)" stroke="#090a0d" strokeWidth="0.9" />
        {/* Subtle equatorial machined seam ring */}
        <ellipse cx="0" cy="-16" rx="16.1" ry="3.2" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.8" />
        {/* Crisp studio softbox highlight */}
        <ellipse cx="-5.5" cy="-22.5" rx="5.5" ry="3.2" fill="rgba(255,255,255,0.34)" transform="rotate(-24, -5.5, -22.5)" />
        <text
          x="0"
          y="-14"
          textAnchor="middle"
          fill="rgba(255,255,255,0.92)"
          style={{fontFamily: 'var(--font-mono)', fontSize: '6.8px', fontWeight: 700, letterSpacing: '0.02em'}}
        >
          500kg
        </text>
      </g>
    );
  }

  // 5. Easter Egg: Minimalist Monochrome Grand Piano (drops on 'hardened' passwords & doesn't break!)
  return (
    <g>
      {/* Rear & front tapered piano legs + tiny brass casters seated at y=0 */}
      <rect x="-20" y="-11" width="3.2" height="10" rx="0.6" fill="#181a1f" />
      <rect x="4" y="-11" width="3.2" height="10" rx="0.6" fill="#181a1f" />
      <rect x="17" y="-11" width="3.2" height="10" rx="0.6" fill="#181a1f" />
      <circle cx="-18.4" cy="-0.8" r="1.2" fill="#c49442" />
      <circle cx="5.6" cy="-0.8" r="1.2" fill="#c49442" />
      <circle cx="18.6" cy="-0.8" r="1.2" fill="#c49442" />
      {/* Pedal lyre */}
      <line x1="-10" y1="-11" x2="-10" y2="-2.5" stroke="#181a1f" strokeWidth="1.6" />
      <line x1="-12.5" y1="-2.5" x2="-7.5" y2="-2.5" stroke="#c49442" strokeWidth="1.2" strokeLinecap="round" />

      {/* Propped-up angled lid + thin support stick */}
      <path d="M -20 -20.5 L 18 -34 L 22 -30.5 L -18 -19.5 Z" fill="#1e2128" stroke="#090a0d" strokeWidth="0.6" />
      <line x1="-6" y1="-20.5" x2="-2" y2="-26.5" stroke="#454a57" strokeWidth="1.1" strokeLinecap="round" />

      {/* Curved grand piano body */}
      <path
        d="M -24 -19 L -24 -11 L 23 -11 L 23 -20.5 C 16 -21.5, 6 -20.5, -2 -19 Z"
        fill="#14161b"
        stroke="#090a0d"
        strokeWidth="0.7"
      />
      {/* Subtle rim gloss highlight */}
      <line x1="-22.5" y1="-18.2" x2="21.5" y2="-19.5" stroke="rgba(255,255,255,0.22)" strokeWidth="0.7" />

      {/* Crisp protruding white keybed + alternating black keys */}
      <rect x="-25.5" y="-15.5" width="16.5" height="3.8" rx="0.5" fill="#f5f5f7" stroke="#111113" strokeWidth="0.55" />
      {[-23.8, -21.5, -18.2, -15.9, -13.6].map((kx) => (
        <rect key={kx} x={kx} y="-15.5" width="1.35" height="2.2" fill="#14161b" />
      ))}
    </g>
  );
}

/**
 * Lives directly ON the white sign-up card with zero background box or environment.
 * Clicking Create account drops an escalating gauntlet of 4 physical weights:
 * 5kg brass calibration mass -> 25kg cast iron -> 100kg steel anvil -> 500kg wrecking ball.
 */
export const StructuralBridge: React.FC<StructuralBridgeProps> = ({
  analysis,
  stressTestNonce,
  keyPulseNonce,
  onStageChange,
  onTestComplete,
  onFractureChange,
  onImpactShake,
}) => {
  const [sagPx, setSagPx] = useState(0);
  const [activeStage, setActiveStage] = useState<0 | 1 | 2 | 3 | 4 | null>(null);
  const [ramOffsetY, setRamOffsetY] = useState(-46);
  const [fractured, setFractured] = useState(false);
  const [collapseAngle, setCollapseAngle] = useState(0);
  const [sheenProgress, setSheenProgress] = useState(-1);
  const [shockwave, setShockwave] = useState(0);
  const [shockColorOverride, setShockColorOverride] = useState<string | null>(null);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [tremor, setTremor] = useState(0);

  const [memberVis, setMemberVis] = useState({
    deck: 0,
    piers: 0,
    truss: 0,
    rivets: 0,
    cables: 0,
    arch: 0,
  });

  const sagRef = useRef(0);
  const sagVelRef = useRef(0);
  const ramYRef = useRef(-46);
  const ramVelRef = useRef(0);
  const stageIdxRef = useRef<0 | 1 | 2 | 3 | 4 | null>(null);
  const testPhaseRef = useRef<'idle' | 'windup' | 'drop' | 'hold' | 'return'>('idle');
  const testTimerRef = useRef(0);
  const stageFailedRef = useRef(false);
  const fracturedRef = useRef(false);
  const collapseRef = useRef(0);
  const collapseVelRef = useRef(0);
  const sheenRef = useRef(-1);
  const shockRef = useRef(0);
  const shakeRef = useRef(0);
  const shakeVelRef = useRef(0);
  const sparksRef = useRef<Spark[]>([]);

  const visRef = useRef({deck: 0, piers: 0, truss: 0, rivets: 0, cables: 0, arch: 0});
  const visVelRef = useRef({deck: 0, piers: 0, truss: 0, rivets: 0, cables: 0, arch: 0});
  const prevMembersRef = useRef(analysis.members);
  const analysisRef = useRef(analysis);
  const lastStressNonceRef = useRef(stressTestNonce);
  const lastKeyNonceRef = useRef(keyPulseNonce);
  const onStageChangeRef = useRef(onStageChange);
  const onTestCompleteRef = useRef(onTestComplete);
  const onFractureChangeRef = useRef(onFractureChange);
  const onImpactShakeRef = useRef(onImpactShake);
  const reducedMotionRef = useRef(false);

  analysisRef.current = analysis;
  onStageChangeRef.current = onStageChange;
  onTestCompleteRef.current = onTestComplete;
  onFractureChangeRef.current = onFractureChange;
  onImpactShakeRef.current = onImpactShake;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Cancel any in-progress gauntlet & mend fracture cleanly when user edits the password
  useEffect(() => {
    if (testPhaseRef.current !== 'idle' && analysis.password.length === 0) {
      testPhaseRef.current = 'idle';
      stageIdxRef.current = null;
      setActiveStage(null);
      onStageChangeRef.current?.(null);
    }

    if (fracturedRef.current && analysis.password.length === 0) {
      fracturedRef.current = false;
      collapseRef.current = 0;
      collapseVelRef.current = 0;
      setFractured(false);
      setCollapseAngle(0);
      onFractureChangeRef.current?.(false);
    } else if (fracturedRef.current && !analysis.isBrittle && analysis.entropyBits >= 30) {
      fracturedRef.current = false;
      collapseRef.current = 0;
      collapseVelRef.current = 0;
      setFractured(false);
      setCollapseAngle(0);
      onFractureChangeRef.current?.(false);
      structuralAudio.playMemberLock(true);
      sagVelRef.current = -140;
    }

    const prev = prevMembersRef.current;
    const cur = analysis.members;
    const unlockedNew =
      (!prev.piers && cur.piers) ||
      (!prev.truss && cur.truss) ||
      (!prev.rivets && cur.rivets) ||
      (!prev.cables && cur.cables) ||
      (!prev.arch && cur.arch);

    if (unlockedNew) {
      structuralAudio.playMemberLock(cur.arch && !prev.arch);
      sagVelRef.current -= cur.arch && !prev.arch ? 185 : 92;
      if (cur.cables && !prev.cables) sheenRef.current = 0;
      if (cur.arch && !prev.arch) {
        sheenRef.current = 0;
        shockRef.current = 0.85;
      }
    }
    prevMembersRef.current = cur;
  }, [analysis]);

  // Tactile load ripple + ALWAYS mend & pop the bridge cleanly back up on any character added or removed
  useEffect(() => {
    if (keyPulseNonce === lastKeyNonceRef.current) return;
    lastKeyNonceRef.current = keyPulseNonce;

    // Cancel active test cleanly if user edits password mid-gauntlet
    if (testPhaseRef.current !== 'idle') {
      testPhaseRef.current = 'idle';
      stageIdxRef.current = null;
      setActiveStage(null);
      onStageChangeRef.current?.(null);
    }

    // Immediately pop a broken bridge right back up into fresh intact form
    if (fracturedRef.current) {
      fracturedRef.current = false;
      collapseRef.current = 0;
      collapseVelRef.current = 0;
      sparksRef.current = [];
      setFractured(false);
      setCollapseAngle(0);
      setSparks([]);
      setShockColorOverride(null);
      onFractureChangeRef.current?.(false);
      structuralAudio.playMemberLock(false);
      sagVelRef.current = -110;
      return;
    }

    if (analysisRef.current.length === 0) return;
    const a = analysisRef.current;
    const impulse =
      a.tier === 'critical'
        ? 46
        : a.tier === 'weak'
          ? 28
          : a.tier === 'moderate'
            ? 16
            : 8;
    sagVelRef.current += impulse;
  }, [keyPulseNonce]);

  // Kick off the escalating 4-item drop gauntlet on submit
  useEffect(() => {
    if (stressTestNonce === lastStressNonceRef.current) return;
    lastStressNonceRef.current = stressTestNonce;
    if (analysisRef.current.length === 0) return;

    if (fracturedRef.current) {
      fracturedRef.current = false;
      collapseRef.current = 0;
      collapseVelRef.current = 0;
      setFractured(false);
      setCollapseAngle(0);
      onFractureChangeRef.current?.(false);
    }

    stageFailedRef.current = false;
    stageIdxRef.current = 0;
    setActiveStage(0);
    onStageChangeRef.current?.(DROP_STAGES[0]);
    ramYRef.current = -42;
    ramVelRef.current = 0;
    testPhaseRef.current = 'windup';
    testTimerRef.current = 0;
    setShockColorOverride(null);
  }, [stressTestNonce]);

  // Unified high-drama physics & gauntlet loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const spawnBurst = (originX: number, originY: number, _intensity: number, broken: boolean) => {
      // Only soft dissipating dust on break — zero tiny speck dots/shards that look like monitor dust
      if (!broken) return;
      const burst: Spark[] = [];
      for (let i = 0; i < 4; i++) {
        burst.push({
          x: originX + (Math.random() - 0.5) * 14,
          y: originY + 1,
          vx: (Math.random() - 0.5) * 28,
          vy: -6 - Math.random() * 14,
          life: 0,
          maxLife: 0.52 + Math.random() * 0.22,
          size: 2.6 + Math.random() * 2.2,
          isDust: true,
        });
      }
      sparksRef.current = [...sparksRef.current, ...burst];
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;
      const a = analysisRef.current;

      // Poised, smooth continuous sag curve (zero buzzing tremor)
      const baseSagTarget =
        a.length === 0
          ? 0
          : a.tier === 'critical'
            ? 24
            : a.tier === 'weak'
              ? 14
              : a.tier === 'moderate'
                ? 5.5
                : a.tier === 'strong'
                  ? 1.8
                  : 0.2;

      const nextTremor = 0;

      // Smoothly poised member assembly (tiny crisp settle, zero rubbery wobble)
      let changedMember = false;
      (Object.keys(visRef.current) as (keyof typeof visRef.current)[]).forEach((key) => {
        const target = a.members[key] ? 1 : 0;
        const prev = visRef.current[key];
        if (reducedMotionRef.current) {
          visRef.current[key] = target;
          visVelRef.current[key] = 0;
        } else {
          const stiff = key === 'arch' ? 240 : 280;
          const damp = key === 'arch' ? 26 : 28;
          const res = stepSpring(prev, visVelRef.current[key], target, stiff, damp, dt);
          visRef.current[key] = Math.max(0, Math.min(1.04, res.val));
          visVelRef.current[key] = res.vel;
        }
        if (Math.abs(visRef.current[key] - prev) > 0.001) changedMember = true;
      });
      if (changedMember) setMemberVis({...visRef.current});

      // Escalating 4-item drop gauntlet state machine
      const stageIdx = stageIdxRef.current;
      const phase = testPhaseRef.current;

      if (stageIdx !== null && phase !== 'idle') {
        const spec = DROP_STAGES[stageIdx];

        if (phase === 'windup') {
          testTimerRef.current += dt;
          const windTarget = -36 - stageIdx * 5;
          const r = stepSpring(ramYRef.current, ramVelRef.current, windTarget, 240, 22, dt);
          ramYRef.current = r.val;
          ramVelRef.current = r.vel;
          if (testTimerRef.current >= spec.windupSec) {
            testPhaseRef.current = 'drop';
            ramVelRef.current = spec.dropVel;
          }
        } else if (phase === 'drop') {
          ramVelRef.current += spec.gravity * dt;
          ramYRef.current += ramVelRef.current * dt;
          const contactY = sagRef.current - 1;
          if (ramYRef.current >= contactY) {
            ramYRef.current = contactY;
            testPhaseRef.current = 'hold';
            testTimerRef.current = 0;

            // Does the password survive THIS weight? (Easter-egg piano stage 4 NEVER breaks!)
            const failsHere =
              stageIdx !== 4 &&
              ((stageIdx === 0 && (a.isBrittle || a.entropyBits < spec.minEntropy)) ||
                a.entropyBits < spec.minEntropy);

            if (failsHere) {
              stageFailedRef.current = true;
              fracturedRef.current = true;
              collapseVelRef.current = 1.9;
              sagVelRef.current = Math.min(110, spec.impulse * 0.36);
              shakeVelRef.current = 0;
              setFractured(true);
              setShockColorOverride('#d94826');
              shockRef.current = 0.45;
              onFractureChangeRef.current?.(true);
              structuralAudio.playWeightImpact(spec.stage as 0 | 1 | 2 | 3, false);
              structuralAudio.playFracture();
              spawnBurst(168, DECK_Y + sagRef.current, stageIdx, true);
              onTestCompleteRef.current?.({passed: false, failedStage: spec});
            } else if (stageIdx === 4) {
              // Easter egg: Grand piano slams onto the hardened arch and the bridge barely flinches!
              sagVelRef.current = spec.impulse * 0.14;
              shakeVelRef.current = 0;
              sheenRef.current = 0;
              shockRef.current = 0.72;
              setShockColorOverride('#0f766e');
              structuralAudio.playPianoSlam();
            } else {
              // Survived this weight cleanly with poised weighted dip
              const isFinalClear = stageIdx === 3 && a.tier !== 'hardened';
              const rigid = a.entropyBits >= spec.minEntropy + 18 || stageIdx === 3;
              const sagDampen = Math.max(0.14, 1 - (a.entropyBits - spec.minEntropy) / 50);
              sagVelRef.current = spec.impulse * sagDampen * 0.52;
              shakeVelRef.current = 0;
              sheenRef.current = 0;
              shockRef.current = isFinalClear ? 0.65 : 0.38;
              setShockColorOverride(isFinalClear ? '#0f766e' : null);
              structuralAudio.playWeightImpact(spec.stage as 0 | 1 | 2 | 3, rigid);
            }
            ramVelRef.current = 0;
          }
        } else if (phase === 'hold') {
          testTimerRef.current += dt;
          ramYRef.current = sagRef.current + (fracturedRef.current ? 4 : 0.5);
          if (testTimerRef.current >= spec.holdSec) {
            testPhaseRef.current = 'return';
          }
        } else if (phase === 'return') {
          const retractY = -44 - stageIdx * 6;
          const r = stepSpring(ramYRef.current, ramVelRef.current, retractY, 220, 26, dt);
          ramYRef.current = r.val;
          ramVelRef.current = r.vel;
          if (ramYRef.current <= retractY + 5) {
            if (stageFailedRef.current) {
              testPhaseRef.current = 'idle';
              stageIdxRef.current = null;
              setActiveStage(null);
              onStageChangeRef.current?.(null);
            } else if (stageIdx < 3) {
              const nextStage = (stageIdx + 1) as 0 | 1 | 2 | 3;
              stageIdxRef.current = nextStage;
              setActiveStage(nextStage);
              onStageChangeRef.current?.(DROP_STAGES[nextStage]);
              ramYRef.current = -46 - nextStage * 6;
              ramVelRef.current = 0;
              testPhaseRef.current = 'windup';
              testTimerRef.current = 0;
            } else if (stageIdx === 3 && a.tier === 'hardened') {
              // Bonus Easter Egg: Drop the grand piano on hardened passwords!
              stageIdxRef.current = 4;
              setActiveStage(4);
              onStageChangeRef.current?.(DROP_STAGES[4]);
              ramYRef.current = -68;
              ramVelRef.current = 0;
              testPhaseRef.current = 'windup';
              testTimerRef.current = 0;
            } else {
              testPhaseRef.current = 'idle';
              stageIdxRef.current = null;
              setActiveStage(null);
              onStageChangeRef.current?.(null);
              onTestCompleteRef.current?.({passed: true, failedStage: null});
            }
          }
        }
      }

      // Smoothly damped bridge stiffness (weighted, poised settle — zero buzzing!)
      const stiffness =
        a.tier === 'hardened' ? 540 : a.tier === 'strong' ? 390 : a.tier === 'moderate' ? 260 : 180;
      const damping =
        a.tier === 'hardened' ? 38 : a.tier === 'strong' ? 32 : a.tier === 'moderate' ? 26 : 21;
      const sRes = stepSpring(sagRef.current, sagVelRef.current, baseSagTarget, stiffness, damping, dt);
      sagRef.current = Math.max(-4, Math.min(38, sRes.val));
      sagVelRef.current = sRes.vel;

      // Keep the password input rock-steady (no dizzying box jumping!)
      if (onImpactShakeRef.current) {
        onImpactShakeRef.current(0);
      }
      shakeRef.current = 0;
      shakeVelRef.current = 0;

      if (fracturedRef.current) {
        const cRes = stepSpring(collapseRef.current, collapseVelRef.current, 1, 235, 16, dt);
        collapseRef.current = Math.max(0, Math.min(1.08, cRes.val));
        collapseVelRef.current = cRes.vel;
      }

      if (sheenRef.current >= 0) {
        sheenRef.current += dt * 1.8;
        if (sheenRef.current > 1.15) sheenRef.current = -1;
      }
      shockRef.current = Math.max(0, shockRef.current - dt * 2.2);

      if (sparksRef.current.length > 0) {
        const next: Spark[] = [];
        for (const s of sparksRef.current) {
          const life = s.life + dt;
          if (life >= s.maxLife) continue;
          let x = s.x + s.vx * dt;
          let y = s.y + s.vy * dt;
          let vx = s.vx * Math.exp((s.isDust ? -3.2 : -2.1) * dt);
          let vy = s.isDust ? s.vy * Math.exp(-2.6 * dt) - 10 * dt : s.vy + 430 * dt;
          let rot = (s.rot ?? 0) + (s.vrot ?? 0) * dt;
          if (!s.isDust && y > FLOOR_Y) {
            y = FLOOR_Y;
            vy = -Math.abs(vy) * (s.isShard ? 0.3 : 0.42);
            vx *= 0.72;
          }
          next.push({...s, x, y, vx, vy, life, rot});
        }
        sparksRef.current = next;
        setSparks(next);
      }

      setSagPx((p) => (Math.abs(p - sagRef.current) > 0.04 ? sagRef.current : p));
      setRamOffsetY((p) => (Math.abs(p - ramYRef.current) > 0.08 ? ramYRef.current : p));
      setCollapseAngle((p) => (Math.abs(p - collapseRef.current) > 0.003 ? collapseRef.current : p));
      setSheenProgress(sheenRef.current);
      setShockwave((p) => (Math.abs(p - shockRef.current) > 0.005 ? shockRef.current : p));
      setTremor(nextTremor);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  if (analysis.length === 0) return null;

  const liveSag = sagPx + tremor;

  const deckYAt = (x: number): number => {
    const u = (x - SPAN_LEFT) / SPAN_WIDTH;
    return DECK_Y + liveSag * 4 * u * (1 - u);
  };

  const panelStep = SPAN_WIDTH / PANEL_COUNT;
  const trussDepth = 18;
  const nodes = Array.from({length: PANEL_COUNT + 1}, (_, i) => {
    const x = SPAN_LEFT + i * panelStep;
    const y = deckYAt(x);
    return {x, y, botY: y + trussDepth};
  });

  const shadowDrop = Math.max(4, liveSag + 6);
  const shadowOpacity = fractured ? 0.11 : 0.12 + Math.min(0.14, analysis.entropyBits / 550);

  const beamColor =
    analysis.tier === 'critical'
      ? '#e03c14'
      : analysis.tier === 'weak'
        ? '#c97a16'
        : analysis.tier === 'strong'
          ? '#0f766e'
          : analysis.tier === 'hardened'
            ? '#111113'
            : '#2c3038';

  const flangeTop =
    analysis.tier === 'critical'
      ? 'rgba(255,214,204,0.48)'
      : analysis.tier === 'weak'
        ? 'rgba(255,238,200,0.46)'
        : 'rgba(255,255,255,0.28)';

  const beamThickness =
    analysis.tier === 'critical'
      ? 3.2
      : analysis.tier === 'weak'
        ? 4.4
        : analysis.tier === 'moderate'
          ? 5.2
          : analysis.tier === 'strong'
            ? 5.8
            : 6.4;

  // Contained hinged collapse: reads clearly as a snapped bridge without overlapping error text below
  const collapseDeg = collapseAngle * 9.5;
  const fallProgress = Math.max(0, Math.min(1, collapseAngle));
  const showArch = memberVis.arch > 0.05;
  const showTruss = memberVis.truss > 0.05 && memberVis.arch < 0.6;
  const archFade = showArch ? Math.min(1, memberVis.arch) : 0;
  const trussFade = showTruss ? Math.min(1, memberVis.truss) * Math.max(0, 1 - memberVis.arch * 1.45) : 0;
  const sheenLeft = 168 - sheenProgress * 168;
  const sheenRight = 168 + sheenProgress * 168;
  const shockColor =
    shockColorOverride ??
    (analysis.tier === 'hardened' ? '#111113' : analysis.tier === 'strong' ? '#0f766e' : '#c97a16');

  // Dynamic drop shadow cast directly onto the bridge deck by the falling weight
  const weightHeightAboveDeck = Math.max(0, -(ramOffsetY - sagPx));
  const dropShadowScale = Math.max(0.3, 1 - weightHeightAboveDeck / 55);

  return (
    <div className="pointer-events-none relative w-full overflow-visible select-none" style={{marginTop: '-2px'}}>
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="block w-full h-auto overflow-visible"
        role="img"
        aria-label={`Structural integrity beam: ${analysis.tierLabel}`}
      >
        <defs>
          <linearGradient id="sbSteel" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#6e7685" />
            <stop offset="30%" stopColor="#3c424d" />
            <stop offset="72%" stopColor="#23262e" />
            <stop offset="100%" stopColor="#14161a" />
          </linearGradient>

          <linearGradient id="sbHardened" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#525a6c" />
            <stop offset="28%" stopColor="#232730" />
            <stop offset="72%" stopColor="#12141a" />
            <stop offset="100%" stopColor="#07080b" />
          </linearGradient>

          <linearGradient id="sbStrong" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#2c9282" />
            <stop offset="36%" stopColor="#13695c" />
            <stop offset="100%" stopColor="#093831" />
          </linearGradient>

          <linearGradient id="sbWeak" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="45%" stopColor="#c46b08" />
            <stop offset="100%" stopColor="#7c3c04" />
          </linearGradient>

          <linearGradient id="sbCritical" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ff6840" />
            <stop offset="46%" stopColor="#de2f10" />
            <stop offset="100%" stopColor="#891605" />
          </linearGradient>

          <linearGradient id="sbPier" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1f2128" />
            <stop offset="38%" stopColor="#5b6170" />
            <stop offset="68%" stopColor="#323640" />
            <stop offset="100%" stopColor="#14161b" />
          </linearGradient>

          <linearGradient id="sbArch" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1a1c22" />
            <stop offset="28%" stopColor="#4f5666" />
            <stop offset="50%" stopColor="#1e222a" />
            <stop offset="72%" stopColor="#5c6374" />
            <stop offset="100%" stopColor="#181a20" />
          </linearGradient>

          <radialGradient id="sbBrass" cx="34%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#fff4cf" />
            <stop offset="38%" stopColor="#d8ac60" />
            <stop offset="78%" stopColor="#7a5721" />
            <stop offset="100%" stopColor="#38270c" />
          </radialGradient>

          {/* Drop weight material gradients */}
          <linearGradient id="dwBrassBody" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8c6424" />
            <stop offset="28%" stopColor="#f3d692" />
            <stop offset="55%" stopColor="#c49442" />
            <stop offset="88%" stopColor="#6c4b18" />
            <stop offset="100%" stopColor="#422d0d" />
          </linearGradient>

          <linearGradient id="dwIronBody" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#505460" />
            <stop offset="42%" stopColor="#272930" />
            <stop offset="100%" stopColor="#121318" />
          </linearGradient>

          <linearGradient id="dwIronHandle" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2d3038" />
            <stop offset="50%" stopColor="#8e94a4" />
            <stop offset="100%" stopColor="#262930" />
          </linearGradient>

          <linearGradient id="dwAnvilBody" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#5b6272" />
            <stop offset="22%" stopColor="#2e323d" />
            <stop offset="68%" stopColor="#191c24" />
            <stop offset="100%" stopColor="#0f1116" />
          </linearGradient>

          <radialGradient id="dwBallGrad" cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#9aa2b4" />
            <stop offset="26%" stopColor="#454a57" />
            <stop offset="64%" stopColor="#1b1d24" />
            <stop offset="100%" stopColor="#090a0e" />
          </radialGradient>

          <filter id="cardShadow" x="-10%" y="-100%" width="120%" height="320%">
            <feGaussianBlur stdDeviation="2.6" />
          </filter>
        </defs>

        {/* Subtle grounded contact shadow beneath the span */}
        <ellipse
          cx="168"
          cy={DECK_Y + shadowDrop + (memberVis.truss > 0.2 ? 14 : 6) + (memberVis.arch > 0.2 ? 9 : 0)}
          rx={fractured ? 105 : 148}
          ry="2.6"
          fill={`rgba(17, 17, 22, ${(shadowOpacity * 0.42).toFixed(3)})`}
          filter="url(#cardShadow)"
        />

        {/* Impact shockwave ring radiating onto the white card */}
        {shockwave > 0.01 && (
          <ellipse
            cx="168"
            cy={DECK_Y + liveSag + 2}
            rx={24 + (1 - shockwave) * 170}
            ry={4 + (1 - shockwave) * 15}
            fill="none"
            stroke={shockColor}
            strokeWidth={1.7 * shockwave}
            opacity={shockwave * 0.6}
          />
        )}

        {/* 1. Underside Parabolic Arch (Hardened — cleanly replaces truss instead of stacking) */}
        {showArch && (
          <g
            opacity={archFade * (fractured ? 0.36 : 1)}
            style={{
              transformOrigin: '168px 6px',
              transform: `scaleY(${Math.min(1.06, memberVis.arch).toFixed(3)})`,
            }}
          >
            <path
              d={`M ${SPAN_LEFT + 2} ${DECK_Y + 2.6} Q 168 ${(56 + liveSag * 0.25).toFixed(2)} ${SPAN_RIGHT - 2} ${DECK_Y + 2.6}`}
              fill="none"
              stroke="rgba(17,17,22,0.12)"
              strokeWidth="5.2"
              strokeLinecap="round"
              transform="translate(0, 1)"
            />
            <path
              d={`M ${SPAN_LEFT + 2} ${DECK_Y + 2} Q 168 ${(55 + liveSag * 0.25).toFixed(2)} ${SPAN_RIGHT - 2} ${DECK_Y + 2}`}
              fill="none"
              stroke="#1f2329"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d={`M ${SPAN_LEFT + 2} ${DECK_Y + 0.8} Q 168 ${(53.6 + liveSag * 0.25).toFixed(2)} ${SPAN_RIGHT - 2} ${DECK_Y + 0.8}`}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="0.7"
              strokeLinecap="round"
            />
            {/* Minimal matte center keystone pin */}
            <rect
              x="163"
              y={27.5 + liveSag * 0.14}
              width="10"
              height="6.5"
              rx="1.2"
              fill="#2c303a"
              stroke="#111113"
              strokeWidth="0.6"
            />
            <circle cx="168" cy={30.7 + liveSag * 0.14} r="1.2" fill="#e5e7eb" />
          </g>
        )}

        {/* 2. Main I-Beam Deck + Clean Warren Truss (replaced smoothly by Arch at Hardened) */}
        {!fractured ? (
          <g>
            {showTruss && (
              <g
                opacity={trussFade}
                strokeLinecap="round"
                style={{
                  transformOrigin: '168px 6px',
                  transform: `scaleY(${Math.min(1.08, memberVis.truss).toFixed(3)})`,
                }}
              >
                <path
                  d={`M ${SPAN_LEFT} ${DECK_Y + trussDepth} Q 168 ${(DECK_Y + trussDepth + liveSag * 1.92).toFixed(2)} ${SPAN_RIGHT} ${DECK_Y + trussDepth}`}
                  fill="none"
                  stroke={beamColor}
                  strokeWidth="2.8"
                />
                {nodes.slice(0, -1).map((n, i) => {
                  const next = nodes[i + 1];
                  const diagDown = i % 2 === 0;
                  const x1 = n.x;
                  const y1 = diagDown ? n.y : n.botY;
                  const x2 = next.x;
                  const y2 = diagDown ? next.botY : next.y;
                  return (
                    <g key={`wb-${i}`}>
                      <line x1={n.x} y1={n.y} x2={n.x} y2={n.botY} stroke="#323640" strokeWidth="1.45" />
                      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#2a2e37" strokeWidth="1.7" />
                    </g>
                  );
                })}
                <line
                  x1={nodes[PANEL_COUNT].x}
                  y1={nodes[PANEL_COUNT].y}
                  x2={nodes[PANEL_COUNT].x}
                  y2={nodes[PANEL_COUNT].botY}
                  stroke="#323640"
                  strokeWidth="1.45"
                />
              </g>
            )}

            {/* Tier 1 (Critical): Clean thin sagging deck between the two abutments (zero extra sticks) */}
            {/* Tier 2 (Weak): Clean tapered haunch beam (like a simple steel overpass — thickens smoothly into both abutments) */}
            {analysis.tier === 'weak' && !showTruss && !showArch && (
              <path
                aria-hidden="true"
                d={`M ${SPAN_LEFT} ${DECK_Y} L ${SPAN_RIGHT} ${DECK_Y} L ${SPAN_RIGHT} ${DECK_Y + 9} Q ${SPAN_RIGHT - 42} ${DECK_Y + 3.2} 168 ${(DECK_Y + 2.8 + liveSag * 1.9).toFixed(2)} Q ${SPAN_LEFT + 42} ${DECK_Y + 3.2} ${SPAN_LEFT} ${DECK_Y + 9} Z`}
                fill={beamColor}
                opacity="0.82"
              />
            )}

            <path
              d={`M ${SPAN_LEFT} ${DECK_Y + 0.9} Q 168 ${(DECK_Y + 0.9 + liveSag * 2).toFixed(2)} ${SPAN_RIGHT} ${DECK_Y + 0.9}`}
              fill="none"
              stroke="rgba(17,17,22,0.14)"
              strokeWidth={beamThickness + 0.6}
              strokeLinecap="butt"
            />
            <path
              d={`M ${SPAN_LEFT} ${DECK_Y} Q 168 ${(DECK_Y + liveSag * 2).toFixed(2)} ${SPAN_RIGHT} ${DECK_Y}`}
              fill="none"
              stroke={beamColor}
              strokeWidth={beamThickness}
              strokeLinecap="butt"
            />
            <path
              d={`M ${SPAN_LEFT} ${DECK_Y - beamThickness * 0.34} Q 168 ${(DECK_Y - beamThickness * 0.34 + liveSag * 2).toFixed(2)} ${SPAN_RIGHT} ${DECK_Y - beamThickness * 0.34}`}
              fill="none"
              stroke={flangeTop}
              strokeWidth="0.7"
              strokeLinecap="butt"
            />

            {/* Dynamic contact shadow directly on the deck under the approaching weight */}
            {activeStage !== null && !fractured && (
              <ellipse
                cx="168"
                cy={DECK_Y + liveSag}
                rx={(10 + activeStage * 5.5) * dropShadowScale}
                ry={2 * dropShadowScale}
                fill={`rgba(0,0,0,${(0.32 * dropShadowScale).toFixed(2)})`}
              />
            )}

            {/* Outward specular sheen streak */}
            {sheenProgress >= 0 && (
              <g opacity={Math.max(0, 1 - sheenProgress)}>
                <line
                  x1={sheenLeft - 18}
                  y1={deckYAt(Math.max(0, sheenLeft - 18))}
                  x2={sheenLeft + 12}
                  y2={deckYAt(Math.max(0, sheenLeft + 12))}
                  stroke="#ffffff"
                  strokeWidth={beamThickness * 0.92}
                  strokeLinecap="round"
                />
                <line
                  x1={sheenRight - 12}
                  y1={deckYAt(Math.min(VB_W, sheenRight - 12))}
                  x2={sheenRight + 18}
                  y2={deckYAt(Math.min(VB_W, sheenRight + 18))}
                  stroke="#ffffff"
                  strokeWidth={beamThickness * 0.92}
                  strokeLinecap="round"
                />
              </g>
            )}

            {/* Minimal clean bridge deck with zero center marks while intact */}

            {memberVis.rivets > 0.01 && (
              <g opacity={Math.min(1, memberVis.rivets)}>
                {nodes.map((n, i) => (
                  <g key={`rp-${i}`}>
                    {memberVis.truss > 0.35 && (
                      <polygon
                        points={`${n.x - 4.4},${n.y - 1.5} ${n.x + 4.4},${n.y - 1.5} ${n.x},${n.y + 5.8}`}
                        fill="#3b404c"
                        stroke="rgba(255,255,255,0.22)"
                        strokeWidth="0.5"
                      />
                    )}
                    <circle cx={n.x} cy={n.y} r="2.4" fill="url(#sbBrass)" stroke="#3d2b0e" strokeWidth="0.55" />
                    <circle cx={n.x - 0.65} cy={n.y - 0.65} r="0.6" fill="rgba(255,248,225,0.9)" />
                    {memberVis.truss > 0.35 && (
                      <>
                        <circle cx={n.x} cy={n.botY} r="2.0" fill="url(#sbBrass)" stroke="#3d2b0e" strokeWidth="0.5" />
                        <circle cx={n.x - 0.55} cy={n.botY - 0.55} r="0.55" fill="rgba(255,248,225,0.88)" />
                      </>
                    )}
                  </g>
                ))}
              </g>
            )}
          </g>
        ) : (
          /* Cracked & collapsed deck with jagged fracture edges and a falling center chunk */
          <g>
            {/* Left hinged half collapsing downward under gravity */}
            <g transform={`rotate(${collapseDeg.toFixed(2)}, ${SPAN_LEFT}, ${DECK_Y})`}>
              <path
                d={`M ${SPAN_LEFT} ${(DECK_Y - beamThickness / 2).toFixed(2)} L 158 ${(DECK_Y - beamThickness / 2).toFixed(2)} L 160.2 ${(DECK_Y - beamThickness * 0.1).toFixed(2)} L 156.8 ${(DECK_Y + beamThickness * 0.25).toFixed(2)} L 159.4 ${(DECK_Y + beamThickness / 2).toFixed(2)} L ${SPAN_LEFT} ${(DECK_Y + beamThickness / 2).toFixed(2)} Z`}
                fill={beamColor}
              />
              <line
                x1={SPAN_LEFT}
                y1={DECK_Y - beamThickness * 0.34}
                x2="157.8"
                y2={DECK_Y - beamThickness * 0.34}
                stroke={flangeTop}
                strokeWidth="0.7"
              />
              {/* Jagged dark broken face */}
              <path
                d={`M 158 ${(DECK_Y - beamThickness / 2).toFixed(2)} L 160.2 ${(DECK_Y - beamThickness * 0.1).toFixed(2)} L 156.8 ${(DECK_Y + beamThickness * 0.25).toFixed(2)} L 159.4 ${(DECK_Y + beamThickness / 2).toFixed(2)}`}
                fill="none"
                stroke="rgba(17,17,22,0.58)"
                strokeWidth="0.8"
                strokeLinejoin="round"
              />
            </g>

            {/* Right hinged half collapsing downward symmetrically */}
            <g transform={`rotate(${(-collapseDeg).toFixed(2)}, ${SPAN_RIGHT}, ${DECK_Y})`}>
              <path
                d={`M 178 ${(DECK_Y - beamThickness / 2).toFixed(2)} L ${SPAN_RIGHT} ${(DECK_Y - beamThickness / 2).toFixed(2)} L ${SPAN_RIGHT} ${(DECK_Y + beamThickness / 2).toFixed(2)} L 176.6 ${(DECK_Y + beamThickness / 2).toFixed(2)} L 179.4 ${(DECK_Y + beamThickness * 0.2).toFixed(2)} L 176 ${(DECK_Y - beamThickness * 0.15).toFixed(2)} Z`}
                fill={beamColor}
              />
              <line
                x1="178.2"
                y1={DECK_Y - beamThickness * 0.34}
                x2={SPAN_RIGHT}
                y2={DECK_Y - beamThickness * 0.34}
                stroke={flangeTop}
                strokeWidth="0.7"
              />
              <path
                d={`M 178 ${(DECK_Y - beamThickness / 2).toFixed(2)} L 176 ${(DECK_Y - beamThickness * 0.15).toFixed(2)} L 179.4 ${(DECK_Y + beamThickness * 0.2).toFixed(2)} L 176.6 ${(DECK_Y + beamThickness / 2).toFixed(2)}`}
                fill="none"
                stroke="rgba(17,17,22,0.58)"
                strokeWidth="0.8"
                strokeLinejoin="round"
              />
            </g>

          </g>
        )}

        {/* Minimal abutment bridge seats at both corners on early tiers (so it reads as a bridge immediately) */}
        {memberVis.piers <= 0.01 && (
          <g aria-hidden="true">
            <path
              d={`M ${SPAN_LEFT - 1} ${DECK_Y - 1.5} L ${SPAN_LEFT + 6} ${DECK_Y - 1.5} L ${SPAN_LEFT + 4} ${DECK_Y + 11} L ${SPAN_LEFT - 1} ${DECK_Y + 11} Z`}
              fill="#2c3038"
            />
            <path
              d={`M ${SPAN_RIGHT + 1} ${DECK_Y - 1.5} L ${SPAN_RIGHT - 6} ${DECK_Y - 1.5} L ${SPAN_RIGHT - 4} ${DECK_Y + 11} L ${SPAN_RIGHT + 1} ${DECK_Y + 11} Z`}
              fill="#2c3038"
            />
          </g>
        )}

        {/* 4. Corner Anchor Piers bolted directly flush with the input corners */}
        {memberVis.piers > 0.01 && (
          <g
            opacity={Math.min(1, memberVis.piers)}
            style={{
              transformOrigin: '168px 6px',
              transform: `scaleY(${Math.min(1.12, memberVis.piers).toFixed(3)})`,
            }}
          >
            {[SPAN_LEFT, SPAN_RIGHT].map((px, idx) => {
              const tx = idx === 0 ? px - 4 : px - 5;
              return (
                <g key={idx}>
                  <rect x={tx} y={-2} width="9" height="36" rx="1.6" fill="url(#sbPier)" />
                  <line x1={tx + 1.8} y1="0" x2={tx + 1.8} y2="33" stroke="rgba(255,255,255,0.36)" strokeWidth="0.7" />
                  <rect x={tx + 3.4} y="5" width="2.2" height="20" rx="0.6" fill="rgba(0,0,0,0.42)" />
                  <rect x={tx - 2.2} y="32" width="13.4" height="3.6" rx="1" fill="#2c303a" />
                  <line x1={tx - 1.2} y1="32.7" x2={tx + 10} y2="32.7" stroke="rgba(255,255,255,0.52)" strokeWidth="0.7" />
                </g>
              );
            })}
          </g>
        )}

        {/* Active Escalating Drop Weight (5kg Brass -> 25kg Iron -> 100kg Anvil -> 500kg Wrecking Ball) */}
        {activeStage !== null && (
          <g transform={`translate(168, ${(DECK_Y + ramOffsetY).toFixed(2)})`}>
            <DropWeightArt stage={activeStage} />
          </g>
        )}

        {/* Sparks, Broken Metal Shards & Soft Dust bouncing off the top of the Submit button */}
        {sparks.map((s, i) => {
          const alpha = Math.max(0, 1 - s.life / s.maxLife);
          if (s.isDust) {
            return (
              <circle
                key={i}
                cx={s.x}
                cy={s.y}
                r={s.size * (1 + (1 - alpha) * 0.9)}
                fill={`rgba(110, 114, 124, ${(alpha * 0.25).toFixed(2)})`}
              />
            );
          }
          if (s.isShard) {
            return (
              <rect
                key={i}
                x={s.x - s.size / 2}
                y={s.y - 1.2}
                width={s.size}
                height="2.2"
                rx="0.5"
                fill="#c23614"
                opacity={alpha}
                transform={`rotate(${(s.rot ?? 0).toFixed(1)}, ${s.x}, ${s.y})`}
              />
            );
          }
          return (
            <circle
              key={i}
              cx={s.x}
              cy={s.y}
              r={s.size}
              fill={`rgba(255, ${Math.round(105 + alpha * 150)}, ${Math.round(28 + alpha * 110)}, ${alpha.toFixed(2)})`}
            />
          );
        })}
      </svg>
    </div>
  );
};
