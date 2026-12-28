import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Clock} from 'lucide-react';
import {plotClockAudio} from '../lib/plotClockAudio';

export interface PlotClockInputProps {
  /** Controlled 24-hour time string in "HH:MM" format. */
  value: string;
  /** Fired whenever the user updates the time via the native input. */
  onChange: (nextTime: string) => void;
  /** Optional input label. */
  label?: string;
  /** Toggle synthesized servo & dry-erase marker WebAudio Foley. */
  soundEnabled?: boolean;
  className?: string;
}

type Pt = {x: number; y: number};
type Stroke = Pt[];

// === Compact Inline 2-Bar IK Geometry (overlaid on a sleek 48px-tall input field) ===
const S1: Pt = {x: 42, y: 56}; // left micro-servo hub tucked just beneath bottom edge
const S2: Pt = {x: 70, y: 56}; // right micro-servo hub tucked just beneath bottom edge
const L1 = 42;
const L2 = 46;

const PARK_PT: Pt = {x: 56, y: 50};
const MARKER_DOCK: Pt = {x: 16, y: 46};
const ERASER_DOCK: Pt = {x: 98, y: 46};

function solveElbow(base: Pt, target: Pt, flipSign: 1 | -1): Pt {
  const dx = target.x - base.x;
  const dy = target.y - base.y;
  const rawD = Math.hypot(dx, dy) || 0.001;
  const minD = Math.abs(L1 - L2) + 0.5;
  const maxD = L1 + L2 - 0.5;
  const d = Math.max(minD, Math.min(maxD, rawD));
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const ux = dx / rawD;
  const uy = dy / rawD;
  const mx = base.x + a * ux;
  const my = base.y + a * uy;
  return {
    x: mx + flipSign * h * -uy,
    y: my + flipSign * h * ux,
  };
}

// Single-stroke rounded dry-erase digit paths normalized to [0..1] x [0..1]
const DIGIT_STROKES: Record<string, Stroke[]> = {
  '0': [
    [
      {x: 0.52, y: 0.05},
      {x: 0.22, y: 0.16},
      {x: 0.12, y: 0.5},
      {x: 0.22, y: 0.85},
      {x: 0.52, y: 0.95},
      {x: 0.82, y: 0.84},
      {x: 0.9, y: 0.5},
      {x: 0.8, y: 0.16},
      {x: 0.52, y: 0.05},
    ],
  ],
  '1': [
    [
      {x: 0.26, y: 0.22},
      {x: 0.54, y: 0.05},
      {x: 0.54, y: 0.95},
    ],
    [
      {x: 0.26, y: 0.95},
      {x: 0.82, y: 0.95},
    ],
  ],
  '2': [
    [
      {x: 0.16, y: 0.24},
      {x: 0.34, y: 0.06},
      {x: 0.72, y: 0.06},
      {x: 0.88, y: 0.26},
      {x: 0.8, y: 0.48},
      {x: 0.16, y: 0.95},
      {x: 0.9, y: 0.95},
    ],
  ],
  '3': [
    [
      {x: 0.18, y: 0.16},
      {x: 0.44, y: 0.05},
      {x: 0.78, y: 0.14},
      {x: 0.86, y: 0.32},
      {x: 0.66, y: 0.48},
      {x: 0.42, y: 0.5},
      {x: 0.72, y: 0.54},
      {x: 0.88, y: 0.74},
      {x: 0.74, y: 0.93},
      {x: 0.38, y: 0.95},
      {x: 0.14, y: 0.84},
    ],
  ],
  '4': [
    [
      {x: 0.72, y: 0.95},
      {x: 0.72, y: 0.05},
      {x: 0.12, y: 0.66},
      {x: 0.92, y: 0.66},
    ],
  ],
  '5': [
    [
      {x: 0.86, y: 0.06},
      {x: 0.24, y: 0.06},
      {x: 0.18, y: 0.46},
      {x: 0.54, y: 0.42},
      {x: 0.84, y: 0.52},
      {x: 0.88, y: 0.76},
      {x: 0.68, y: 0.94},
      {x: 0.32, y: 0.95},
      {x: 0.14, y: 0.84},
    ],
  ],
  '6': [
    [
      {x: 0.8, y: 0.12},
      {x: 0.5, y: 0.05},
      {x: 0.2, y: 0.22},
      {x: 0.12, y: 0.62},
      {x: 0.22, y: 0.88},
      {x: 0.52, y: 0.95},
      {x: 0.84, y: 0.84},
      {x: 0.88, y: 0.62},
      {x: 0.7, y: 0.46},
      {x: 0.38, y: 0.46},
      {x: 0.14, y: 0.62},
    ],
  ],
  '7': [
    [
      {x: 0.14, y: 0.08},
      {x: 0.88, y: 0.08},
      {x: 0.42, y: 0.95},
    ],
  ],
  '8': [
    [
      {x: 0.5, y: 0.48},
      {x: 0.22, y: 0.36},
      {x: 0.22, y: 0.14},
      {x: 0.5, y: 0.05},
      {x: 0.78, y: 0.14},
      {x: 0.78, y: 0.36},
      {x: 0.5, y: 0.48},
      {x: 0.18, y: 0.62},
      {x: 0.16, y: 0.84},
      {x: 0.5, y: 0.95},
      {x: 0.84, y: 0.84},
      {x: 0.82, y: 0.62},
      {x: 0.5, y: 0.48},
    ],
  ],
  '9': [
    [
      {x: 0.86, y: 0.34},
      {x: 0.66, y: 0.52},
      {x: 0.32, y: 0.52},
      {x: 0.14, y: 0.36},
      {x: 0.18, y: 0.14},
      {x: 0.5, y: 0.05},
      {x: 0.82, y: 0.16},
      {x: 0.88, y: 0.52},
      {x: 0.76, y: 0.86},
      {x: 0.46, y: 0.95},
      {x: 0.22, y: 0.88},
    ],
  ],
  ':': [
    [
      {x: 0.5, y: 0.3},
      {x: 0.5, y: 0.32},
    ],
    [
      {x: 0.5, y: 0.7},
      {x: 0.5, y: 0.72},
    ],
  ],
};

// Left-aligned inline digit slots right inside the 48px-tall input box
const SLOT_DEFS = [
  {x: 16, y: 12.5, w: 14.5, h: 21},
  {x: 34.5, y: 12.5, w: 14.5, h: 21},
  {x: 52.5, y: 12.5, w: 7, h: 21},
  {x: 63, y: 12.5, w: 14.5, h: 21},
  {x: 81.5, y: 12.5, w: 14.5, h: 21},
];

function normalizeTime(val: string): string {
  const m = /^(\d{2}):(\d{2})/.exec(val || '');
  if (!m) return '09:30';
  return `${m[1]}:${m[2]}`;
}

function getSlotStrokes(slotIdx: number, char: string): Stroke[] {
  const box = SLOT_DEFS[slotIdx];
  const defs = DIGIT_STROKES[char] || [];
  return defs.map((stroke) =>
    stroke.map((p) => ({
      x: box.x + p.x * box.w,
      y: box.y + p.y * box.h,
    }))
  );
}

function strokeLength(pts: Pt[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return total;
}

function samplePolyline(pts: Pt[], frac: number): Pt {
  if (pts.length === 0) return PARK_PT;
  if (pts.length === 1 || frac <= 0) return pts[0];
  if (frac >= 1) return pts[pts.length - 1];
  const total = strokeLength(pts);
  if (total < 0.001) return pts[0];
  const target = frac * total;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (acc + seg >= target) {
      const t = seg < 0.001 ? 0 : (target - acc) / seg;
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t,
      };
    }
    acc += seg;
  }
  return pts[pts.length - 1];
}

function partialStrokePath(pts: Pt[], frac: number): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[0].x.toFixed(1)} ${(pts[0].y + 0.4).toFixed(1)}`;
  }
  const total = strokeLength(pts);
  if (total < 0.001) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[pts.length - 1].x.toFixed(1)} ${pts[pts.length - 1].y.toFixed(1)}`;
  }
  const target = Math.max(0, Math.min(1, frac)) * total;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (acc + seg >= target) {
      const t = seg < 0.001 ? 0 : (target - acc) / seg;
      const nx = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t;
      const ny = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t;
      d += ` L ${nx.toFixed(1)} ${ny.toFixed(1)}`;
      break;
    }
    d += ` L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
    acc += seg;
  }
  return d;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

type ToolKind = 'none' | 'eraser' | 'marker';
type AnimStep =
  | {type: 'move'; to: Pt; ms: number; sound?: 'servo'}
  | {type: 'wait'; ms: number}
  | {type: 'pickup'; tool: ToolKind}
  | {type: 'dock'; tool: ToolKind}
  | {type: 'eraseSlot'; slotIdx: number; ms: number}
  | {type: 'drawStroke'; slotIdx: number; strokeIdx: number; pts: Pt[]; ms: number};

interface ActiveDrawing {
  slotIdx: number;
  strokeIdx: number;
  path: string;
}

/**
 * Compact Drop-in PlotClock Time Input.
 * At rest, looks exactly like an ordinary 46px-tall time input field showing crisp ink
 * digits on the left and a subtle clock icon on the right. Whenever the time changes,
 * miniature articulated servo arms emerge gracefully along the bottom rim, pick up a
 * tiny felt eraser to wipe only the changed digits, swap to a fine marker nib to hand-write
 * the new digits directly inside the input, and retract cleanly away when finished.
 */
export const PlotClockInput: React.FC<PlotClockInputProps> = ({
  value,
  onChange,
  label = 'Time',
  soundEnabled = true,
  className = '',
}) => {
  const safeValue = normalizeTime(value);

  const [boardChars, setBoardChars] = useState<string[]>(() => safeValue.split(''));
  const [slotErasing, setSlotErasing] = useState<number | null>(null);
  const [eraseProgress, setEraseProgress] = useState(0);
  const [activeDrawing, setActiveDrawing] = useState<ActiveDrawing | null>(null);
  const [inProgressStrokes, setInProgressStrokes] = useState<Record<number, string[]>>({});
  const [smudges, setSmudges] = useState<number[]>([]);

  const [armsVisible, setArmsVisible] = useState(false);
  const [toolPos, setToolPos] = useState<Pt>(PARK_PT);
  const [heldTool, setHeldTool] = useState<ToolKind>('none');
  const [markerDown, setMarkerDown] = useState(false);

  const boardCharsRef = useRef<string[]>(safeValue.split(''));
  const toolPosRef = useRef<Pt>(PARK_PT);
  const rafRef = useRef<number | null>(null);
  const runIdRef = useRef(0);
  const lastPlottedRef = useRef<string>(safeValue);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    plotClockAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const runSequence = useCallback((steps: AnimStep[], onDone?: () => void) => {
    runIdRef.current += 1;
    const myRunId = runIdRef.current;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    setArmsVisible(true);

    let stepIdx = 0;
    let stepStart = performance.now();
    let startPt: Pt = {...toolPosRef.current};
    let stepStartedAudio = false;

    const advance = (now: number) => {
      if (runIdRef.current !== myRunId) return;
      if (stepIdx >= steps.length) {
        setActiveDrawing(null);
        setSlotErasing(null);
        setMarkerDown(false);
        setArmsVisible(false);
        onDone?.();
        return;
      }

      const step = steps[stepIdx];
      const elapsed = now - stepStart;

      if (step.type === 'wait') {
        if (elapsed >= step.ms) {
          stepIdx += 1;
          stepStart = now;
          startPt = {...toolPosRef.current};
          stepStartedAudio = false;
        }
      } else if (step.type === 'pickup') {
        setHeldTool(step.tool);
        plotClockAudio.playToolClick(step.tool === 'marker' ? 1.18 : 0.88);
        stepIdx += 1;
        stepStart = now;
        startPt = {...toolPosRef.current};
        stepStartedAudio = false;
      } else if (step.type === 'dock') {
        setHeldTool('none');
        setMarkerDown(false);
        plotClockAudio.playToolClick(step.tool === 'marker' ? 0.96 : 0.74);
        stepIdx += 1;
        stepStart = now;
        startPt = {...toolPosRef.current};
        stepStartedAudio = false;
      } else if (step.type === 'move') {
        if (!stepStartedAudio && step.sound === 'servo') {
          stepStartedAudio = true;
          plotClockAudio.playServoMove(step.ms);
        }
        const t = easeInOutQuad(Math.max(0, Math.min(1, elapsed / step.ms)));
        const nx = startPt.x + (step.to.x - startPt.x) * t;
        const ny = startPt.y + (step.to.y - startPt.y) * t;
        toolPosRef.current = {x: nx, y: ny};
        setToolPos({x: nx, y: ny});
        if (elapsed >= step.ms) {
          stepIdx += 1;
          stepStart = now;
          startPt = {...step.to};
          stepStartedAudio = false;
        }
      } else if (step.type === 'eraseSlot') {
        const box = SLOT_DEFS[step.slotIdx];
        if (!stepStartedAudio) {
          stepStartedAudio = true;
          setSlotErasing(step.slotIdx);
          plotClockAudio.playEraserSweep(step.ms);
        }
        const frac = Math.max(0, Math.min(1, elapsed / step.ms));
        setEraseProgress(frac);

        const sweeps = 2;
        const sx = box.x + box.w * (0.5 + 0.55 * Math.sin(frac * Math.PI * 2 * sweeps - Math.PI / 2));
        const sy = box.y + 3 + frac * (box.h - 5);
        toolPosRef.current = {x: sx, y: sy};
        setToolPos({x: sx, y: sy});

        if (elapsed >= step.ms) {
          const nextChars = [...boardCharsRef.current];
          nextChars[step.slotIdx] = '';
          boardCharsRef.current = nextChars;
          setBoardChars(nextChars);
          setInProgressStrokes((prev) => {
            const copy = {...prev};
            delete copy[step.slotIdx];
            return copy;
          });
          setSmudges((prev) => (prev.includes(step.slotIdx) ? prev : [...prev, step.slotIdx]));
          setSlotErasing(null);
          setEraseProgress(0);
          stepIdx += 1;
          stepStart = now;
          startPt = {...toolPosRef.current};
          stepStartedAudio = false;
        }
      } else if (step.type === 'drawStroke') {
        if (!stepStartedAudio) {
          stepStartedAudio = true;
          setMarkerDown(true);
          plotClockAudio.playMarkerTap();
          plotClockAudio.playMarkerStroke(step.ms);
        }
        const frac = Math.max(0, Math.min(1, elapsed / step.ms));
        const pt = samplePolyline(step.pts, frac);
        toolPosRef.current = pt;
        setToolPos(pt);
        const pStr = partialStrokePath(step.pts, frac);
        setActiveDrawing({slotIdx: step.slotIdx, strokeIdx: step.strokeIdx, path: pStr});

        if (elapsed >= step.ms) {
          setMarkerDown(false);
          setActiveDrawing(null);
          setInProgressStrokes((prev) => ({
            ...prev,
            [step.slotIdx]: [...(prev[step.slotIdx] || []), pStr],
          }));
          setSmudges((prev) => prev.filter((s) => s !== step.slotIdx));
          stepIdx += 1;
          stepStart = now;
          startPt = {...pt};
          stepStartedAudio = false;
        }
      }

      rafRef.current = window.requestAnimationFrame(advance);
    };

    rafRef.current = window.requestAnimationFrame(advance);
  }, []);

  const plotTargetTime = useCallback(
    (nextStr: string, forceAll = false) => {
      const targetChars = nextStr.split('');
      const currentChars = boardCharsRef.current;

      const changedSlots: number[] = [];
      for (let i = 0; i < 5; i++) {
        if (forceAll || currentChars[i] !== targetChars[i]) {
          changedSlots.push(i);
        }
      }
      if (changedSlots.length === 0) return;

      const steps: AnimStep[] = [];
      const toErase = changedSlots.filter((idx) => forceAll || currentChars[idx] !== '');

      if (toErase.length > 0) {
        steps.push({type: 'move', to: ERASER_DOCK, ms: 165, sound: 'servo'});
        steps.push({type: 'pickup', tool: 'eraser'});
        for (const slotIdx of toErase) {
          const box = SLOT_DEFS[slotIdx];
          steps.push({type: 'move', to: {x: box.x + 1, y: box.y + 3}, ms: 110});
          steps.push({type: 'eraseSlot', slotIdx, ms: slotIdx === 2 ? 120 : 200});
        }
        steps.push({type: 'move', to: ERASER_DOCK, ms: 150, sound: 'servo'});
        steps.push({type: 'dock', tool: 'eraser'});
        steps.push({type: 'wait', ms: 50});
      }

      steps.push({type: 'move', to: MARKER_DOCK, ms: 175, sound: 'servo'});
      steps.push({type: 'pickup', tool: 'marker'});

      for (const slotIdx of changedSlots) {
        const ch = targetChars[slotIdx];
        const strokes = getSlotStrokes(slotIdx, ch);
        strokes.forEach((pts, sIdx) => {
          steps.push({type: 'move', to: pts[0], ms: sIdx === 0 ? 120 : 80});
          const len = strokeLength(pts);
          const drawMs = ch === ':' ? 70 : Math.max(135, Math.min(280, len * 4.4));
          steps.push({type: 'drawStroke', slotIdx, strokeIdx: sIdx, pts, ms: drawMs});
        });
      }

      steps.push({type: 'move', to: MARKER_DOCK, ms: 155, sound: 'servo'});
      steps.push({type: 'dock', tool: 'marker'});
      steps.push({type: 'move', to: PARK_PT, ms: 130, sound: 'servo'});

      lastPlottedRef.current = nextStr;
      runSequence(steps, () => {
        if (lastPlottedRef.current === nextStr) {
          boardCharsRef.current = targetChars;
          setBoardChars(targetChars);
          setInProgressStrokes({});
        }
      });
    },
    [runSequence]
  );

  useEffect(() => {
    if (safeValue !== lastPlottedRef.current) {
      plotClockAudio.unlock();
      plotTargetTime(safeValue, false);
    }
  }, [safeValue, plotTargetTime]);

  const leftElbow = solveElbow(S1, toolPos, -1);
  const rightElbow = solveElbow(S2, toolPos, 1);

  return (
    <div className={`w-full ${className}`}>
      <label
        htmlFor="plot-clock-time"
        className="block text-[13px] font-medium mb-1.5"
        style={{color: 'var(--ink)'}}
      >
        {label}
      </label>

      {/* Ordinary 46px-tall input field — miniature servo arms emerge only while writing */}
      <div
        className="relative w-full h-[46px] rounded-[9px] overflow-visible transition-colors"
        style={{
          backgroundColor: 'var(--input-bg)',
          border: '1px solid var(--line)',
        }}
      >
        {/* Real accessible native time input covering the field for click/keyboard entry */}
        <input
          ref={inputRef}
          id="plot-clock-time"
          type="time"
          value={safeValue}
          onClick={() => {
            plotClockAudio.unlock();
            try {
              inputRef.current?.showPicker?.();
            } catch {
              // ignore browsers that block showPicker on non-gesture or unsupported engines
            }
          }}
          onChange={(e) => {
            if (!e.target.value) return;
            plotClockAudio.unlock();
            onChange(e.target.value);
          }}
          className="focus-ring absolute inset-0 w-full h-full rounded-[9px] opacity-0 cursor-pointer z-20"
        />

        {/* Quiet right-side clock icon matching ordinary form fields */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 z-10"
          style={{color: 'var(--ink-subtle)'}}
        >
          <Clock className="w-[15px] h-[15px]" strokeWidth={1.75} />
        </span>

        {/* Inline SVG dry-erase digits + tiny emerging articulated micro-arms */}
        <svg
          width="116"
          height="46"
          viewBox="0 0 116 46"
          className="pointer-events-none absolute left-0 top-0 overflow-visible z-10"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="pcMiniArm" gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="62">
              <stop offset="0%" stopColor="#c5cad4" />
              <stop offset="100%" stopColor="#8e95a3" />
            </linearGradient>
          </defs>

          {/* Subtle dry-erase smudge residue only while erasing */}
          {smudges.map((sIdx) => {
            const b = SLOT_DEFS[sIdx];
            return (
              <rect
                key={`smudge-${sIdx}`}
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx="3"
                className="fill-black/[0.04] dark:fill-white/[0.06]"
              />
            );
          })}

          {/* Written dry-erase time digits sitting cleanly where native input text lives */}
          {SLOT_DEFS.map((box, sIdx) => {
            const committedChar = boardChars[sIdx];
            const isErasing = slotErasing === sIdx;
            const liveStrokes = inProgressStrokes[sIdx] || [];
            const sw = sIdx === 2 ? 2.8 : 2.3;

            return (
              <g key={`slot-${sIdx}`}>
                {committedChar && liveStrokes.length === 0 && (
                  <g opacity={isErasing ? Math.max(0, 1 - eraseProgress * 1.15) : 1}>
                    {getSlotStrokes(sIdx, committedChar).map((pts, i) => (
                      <path
                        key={`c-${sIdx}-${i}`}
                        d={partialStrokePath(pts, 1)}
                        fill="none"
                        className="stroke-[#111113] dark:stroke-[#f1f2f5]"
                        strokeWidth={sw}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  </g>
                )}

                {liveStrokes.map((pStr, i) => (
                  <path
                    key={`l-${sIdx}-${i}`}
                    d={pStr}
                    fill="none"
                    className="stroke-[#111113] dark:stroke-[#f1f2f5]"
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}

                {activeDrawing && activeDrawing.slotIdx === sIdx && (
                  <path
                    d={activeDrawing.path}
                    fill="none"
                    className="stroke-[#111113] dark:stroke-[#f1f2f5]"
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </g>
            );
          })}

          {/* Miniature articulated servo arms — hidden at rest, emerge cleanly only while updating! */}
          <g
            style={{
              opacity: armsVisible ? 1 : 0,
              transform: armsVisible ? 'translateY(0px)' : 'translateY(5px)',
              transition: 'opacity 180ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Tiny resting marker dock on left bottom rim */}
            {heldTool !== 'marker' && (
              <g>
                <rect x={MARKER_DOCK.x - 5} y={MARKER_DOCK.y - 2} width="10" height="4" rx="1.5" className="fill-[#252830] dark:fill-[#d6dae4]" />
                <rect x={MARKER_DOCK.x + 2.5} y={MARKER_DOCK.y - 1.5} width="2.8" height="3" rx="0.6" fill="#e03c14" />
              </g>
            )}

            {/* Tiny resting felt eraser dock on right bottom rim */}
            {heldTool !== 'eraser' && (
              <g>
                <rect x={ERASER_DOCK.x - 5} y={ERASER_DOCK.y - 2.6} width="10" height="5.2" rx="1.2" className="fill-[#474d5a] dark:fill-[#8890a0]" />
                <rect x={ERASER_DOCK.x - 5} y={ERASER_DOCK.y + 1.2} width="10" height="1.5" rx="0.5" className="fill-[#b6bcc8] dark:fill-[#252932]" />
              </g>
            )}

            {/* Subtle cast shadow */}
            <path
              d={`M ${S1.x} ${S1.y + 1} L ${leftElbow.x} ${leftElbow.y + 1.5} L ${toolPos.x} ${toolPos.y + 2} L ${rightElbow.x} ${rightElbow.y + 1.5} L ${S2.x} ${S2.y + 1}`}
              fill="none"
              stroke="#000"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.12"
            />

            {/* Left articulated micro-arm */}
            <line x1={S1.x} y1={S1.y} x2={leftElbow.x} y2={leftElbow.y} stroke="url(#pcMiniArm)" strokeWidth="2.8" strokeLinecap="round" />
            <line x1={leftElbow.x} y1={leftElbow.y} x2={toolPos.x} y2={toolPos.y} stroke="url(#pcMiniArm)" strokeWidth="2.2" strokeLinecap="round" />

            {/* Right articulated micro-arm */}
            <line x1={S2.x} y1={S2.y} x2={rightElbow.x} y2={rightElbow.y} stroke="url(#pcMiniArm)" strokeWidth="2.8" strokeLinecap="round" />
            <line x1={rightElbow.x} y1={rightElbow.y} x2={toolPos.x} y2={toolPos.y} stroke="url(#pcMiniArm)" strokeWidth="2.2" strokeLinecap="round" />

            {/* Micro elbow pins */}
            <circle cx={leftElbow.x} cy={leftElbow.y} r="1.6" className="fill-[#30343e] dark:fill-[#1d2026]" />
            <circle cx={rightElbow.x} cy={rightElbow.y} r="1.6" className="fill-[#30343e] dark:fill-[#1d2026]" />

            {/* Tiny servo base hubs */}
            <circle cx={S1.x} cy={S1.y} r="3.4" className="fill-[#2b2f38] dark:fill-[#3e4350]" />
            <circle cx={S1.x} cy={S1.y} r="1.1" fill="#e5e7eb" />
            <circle cx={S2.x} cy={S2.y} r="3.4" className="fill-[#2b2f38] dark:fill-[#3e4350]" />
            <circle cx={S2.x} cy={S2.y} r="1.1" fill="#e5e7eb" />

            {/* Miniature end-effector + currently held tool */}
            <g transform={`translate(${toolPos.x.toFixed(1)}, ${toolPos.y.toFixed(1)})`}>
              {heldTool === 'eraser' ? (
                <g>
                  <rect x="-5.5" y="-3.5" width="11" height="7" rx="1.6" className="fill-[#474d5a] dark:fill-[#8890a0]" />
                  <rect x="-5.5" y="1" width="11" height="2.6" rx="0.8" className="fill-[#b6bcc8] dark:fill-[#252932]" />
                </g>
              ) : heldTool === 'marker' ? (
                <g>
                  <circle cx="0" cy="0" r={markerDown ? 1.7 : 1.2} className="fill-[#111113] dark:fill-[#f1f2f5]" />
                  <circle cx="0" cy={markerDown ? -1 : -2.2} r="3" className="fill-[#2c303a] dark:fill-[#d6dae4]" />
                  <circle cx="0" cy={markerDown ? -1 : -2.2} r="1.2" fill="#e03c14" />
                </g>
              ) : (
                <circle cx="0" cy="0" r="2.2" className="fill-[#30343e] dark:fill-[#545a68]" />
              )}
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
};
