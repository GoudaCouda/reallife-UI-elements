import React, {useCallback, useEffect, useRef, useState} from 'react';
import {documentAudio} from '../lib/documentAudio';

export interface DocumentSignFormProps {
  /** Consent label before the optional linked terms phrase. */
  agreePrefix?: string;
  /** Underlined terms phrase inside the checkbox label. */
  termsLabel?: string;
  /** Optional click handler when user clicks the Terms link. */
  onTermsClick?: () => void;
  /** Primary submit button label. */
  submitLabel?: string;
  /** Toggle synthesized Foley WebAudio feedback. */
  soundEnabled?: boolean;
  /** Fired right as the sealed envelope dispatches to route the user to the next page. */
  onSubmitted?: (payload: {agreedAt: string}) => void;
  className?: string;
}

type SignStage =
  | 'idle'
  | 'stamping'
  | 'agreed'
  | 'erasing'
  | 'foldingLeft'
  | 'foldingRight'
  | 'closingFlap'
  | 'sealing'
  | 'dispatching'
  | 'sealed';

/**
 * Drop-in, minimal Terms & Submit control designed for any large form page.
 * Just an ordinary checkbox and a 44px Submit button at rest:
 *  - Checking "I agree" winds up and slams a weighty brass-and-walnut rubber stamp down
 *    with a deep follow-through push, transferring a textured crimson checkmark onto the box.
 *  - Unchecking cleanly wipes the red ink away with a crisp left-to-right erase sweep.
 *  - Clicking "Submit" clears the button text, folds an envelope flap shut strictly inside
 *    the 44px button footprint, presses a glossy red seal sticker over the center seam,
 *    and dispatches the letter away before firing `onSubmitted` to move to the next page.
 */
export const DocumentSignForm: React.FC<DocumentSignFormProps> = ({
  agreePrefix = 'I agree to the',
  termsLabel = 'Terms and Conditions',
  onTermsClick,
  submitLabel = 'Submit',
  soundEnabled = true,
  onSubmitted,
  className = '',
}) => {
  const [stage, setStage] = useState<SignStage>('idle');
  const [stampPhase, setStampPhase] = useState<'away' | 'windup' | 'slam' | 'push' | 'lift'>('away');
  const [inkVisible, setInkVisible] = useState(false);
  const [inkBurst, setInkBurst] = useState(false);
  const [eraseActive, setEraseActive] = useState(false);
  const [rowOffset, setRowOffset] = useState<{y: number; x: number; scale: number}>({y: 0, x: 0, scale: 1});

  // Compact in-button 3-fold envelope & scalloped wax seal states
  const [leftShut, setLeftShut] = useState(false);
  const [rightShut, setRightShut] = useState(false);
  const [flapShut, setFlapShut] = useState(false);
  const [sealPhase, setSealPhase] = useState<'away' | 'hover' | 'stuck'>('away');
  const [btnBump, setBtnBump] = useState(false);
  const [sealGlint, setSealGlint] = useState(false);

  const timersRef = useRef<number[]>([]);
  const onSubmittedRef = useRef(onSubmitted);
  onSubmittedRef.current = onSubmitted;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    documentAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => clearTimers, [clearTimers]);

  const handleToggleAgree = () => {
    documentAudio.unlock();
    if (
      stage === 'stamping' ||
      stage === 'erasing' ||
      stage === 'foldingLeft' ||
      stage === 'foldingRight' ||
      stage === 'closingFlap' ||
      stage === 'sealing' ||
      stage === 'dispatching' ||
      stage === 'sealed'
    ) {
      return;
    }

    if (stage === 'agreed') {
      // Clean left-to-right erase wipe to undo the stamped mark
      clearTimers();
      setStage('erasing');
      setEraseActive(true);
      documentAudio.playUndoWipe();

      schedule(() => {
        setInkVisible(false);
      }, 150);

      schedule(() => {
        setEraseActive(false);
        setStampPhase('away');
        setStage('idle');
      }, 280);
      return;
    }

    // Wind up -> high-velocity slam -> deep physical PUSH & hold -> spring recoil lift
    clearTimers();
    setStage('stamping');
    setStampPhase('windup');

    schedule(() => {
      setStampPhase('slam');
    }, 110);

    // Heavy impact + downward follow-through push
    schedule(() => {
      setStampPhase('push');
      setInkVisible(true);
      setInkBurst(true);
      setRowOffset({y: 4.5, x: 0, scale: 0.99});
      documentAudio.playStampThud();
    }, 182);

    // Tiny rebound bounce right after pushing down into the desk
    schedule(() => {
      setRowOffset({y: -0.9, x: 0, scale: 1.002});
    }, 315);

    schedule(() => {
      setRowOffset({y: 0, x: 0, scale: 1});
      setStampPhase('lift');
      documentAudio.playStampLift();
    }, 355);

    schedule(() => {
      setInkBurst(false);
      setStampPhase('away');
      setStage('agreed');
    }, 525);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    documentAudio.unlock();

    if (stage === 'idle') {
      setRowOffset({y: 0, x: 4, scale: 1});
      documentAudio.playWarningTap();
      schedule(() => setRowOffset({y: 0, x: -3, scale: 1}), 70);
      schedule(() => setRowOffset({y: 0, x: 0, scale: 1}), 145);
      return;
    }

    if (stage !== 'agreed') return;

    clearTimers();
    setStage('foldingLeft');
    setLeftShut(false);
    setRightShut(false);
    setFlapShut(false);
    setSealPhase('away');
    setSealGlint(false);

    // Fold 1: Left envelope wing folds inward
    schedule(() => {
      setLeftShut(true);
      documentAudio.playPaperFold(1.1);
    }, 60);

    // Fold 2: Right envelope wing folds inward
    schedule(() => {
      setStage('foldingRight');
      setRightShut(true);
      documentAudio.playPaperFold(0.92);
    }, 310);

    // Fold 3: Top triangular envelope flap folds shut
    schedule(() => {
      setStage('closingFlap');
      setFlapShut(true);
      documentAudio.playPaperFold(1.18);
    }, 560);

    // Float scalloped glossy crimson wax seal sticker over the center seam
    schedule(() => {
      setStage('sealing');
      setSealPhase('hover');
    }, 840);

    // Press wax seal firmly onto the flap tip
    schedule(() => {
      setSealPhase('stuck');
      setBtnBump(true);
      documentAudio.playSealStick();
    }, 1000);

    schedule(() => {
      setBtnBump(false);
      setSealGlint(true);
    }, 1100);

    // Dispatch sealed letter straight off-screen to move to the confirmation page
    schedule(() => {
      setStage('dispatching');
      documentAudio.playDispatch();
    }, 1520);

    schedule(() => {
      setStage('sealed');
      onSubmittedRef.current?.({agreedAt: new Date().toISOString()});
    }, 1830);
  };

  const isAgreed =
    stage === 'agreed' ||
    stage === 'foldingLeft' ||
    stage === 'foldingRight' ||
    stage === 'closingFlap' ||
    stage === 'sealing' ||
    stage === 'dispatching' ||
    stage === 'sealed';
  const isEnvelope =
    stage === 'foldingLeft' ||
    stage === 'foldingRight' ||
    stage === 'closingFlap' ||
    stage === 'sealing' ||
    stage === 'dispatching' ||
    stage === 'sealed';
  const isDispatching = stage === 'dispatching' || stage === 'sealed';
  const isStampDown = stampPhase === 'slam' || stampPhase === 'push';

  return (
    <form onSubmit={handleSubmit} className={`relative select-none ${className}`} noValidate>
      {/* Subtle organic SVG ink bleed filter for the stamped checkmark */}
      <svg className="absolute w-0 h-0 overflow-hidden" aria-hidden="true">
        <defs>
          <filter id="docInkGrain" x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="1.05"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="1.15"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Row 1: Ordinary minimal "I agree to the Terms and Conditions" checkbox */}
      <div
        className="relative flex items-center gap-2.5 mb-5"
        style={{
          transform: `translate(${rowOffset.x}px, ${rowOffset.y}px) scale(${rowOffset.scale})`,
          opacity: isDispatching ? 0 : 1,
          transition:
            isDispatching
              ? 'opacity 220ms ease-out, transform 110ms cubic-bezier(0.22, 1, 0.36, 1)'
              : rowOffset.x !== 0
                ? 'transform 65ms ease-in-out'
                : stampPhase === 'push'
                  ? 'transform 75ms cubic-bezier(0.55, 0.04, 0.85, 0.25)'
                  : 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={isAgreed}
          aria-labelledby="terms-agree-label"
          onClick={handleToggleAgree}
          disabled={isEnvelope}
          className="focus-ring relative w-[22px] h-[22px] shrink-0 rounded-[5px] flex items-center justify-center cursor-pointer disabled:cursor-default overflow-visible transition-colors duration-150"
          style={{
            backgroundColor: inkVisible && !eraseActive ? '#fef3f3' : '#ffffff',
            border: inkVisible && !eraseActive
              ? '1.6px solid rgba(185, 28, 28, 0.82)'
              : '1.5px solid rgba(17, 17, 19, 0.24)',
            boxShadow: isStampDown
              ? 'inset 0 2px 3px rgba(17,17,19,0.22)'
              : inkVisible
                ? 'inset 0 1px 2px rgba(185,28,28,0.12)'
                : 'inset 0 1px 1px rgba(17,17,19,0.06)',
          }}
        >
          {/* Crisp impact pressure ring + 4 micro ink-burst ticks right on heavy stamp slam */}
          {inkBurst && (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-[8px] rounded-[9px]"
                style={{
                  border: '1.5px solid rgba(185, 28, 28, 0.45)',
                  animation: 'stampRingBurst 360ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                }}
              />
              <svg
                aria-hidden="true"
                viewBox="0 0 44 44"
                className="pointer-events-none absolute -left-[11px] -top-[11px] w-[44px] h-[44px]"
                style={{animation: 'stampTicksBurst 320ms ease-out forwards'}}
              >
                <line x1="7" y1="7" x2="12" y2="12" stroke="rgba(185,28,28,0.65)" strokeWidth="1.4" strokeLinecap="round" />
                <line x1="37" y1="7" x2="32" y2="12" stroke="rgba(185,28,28,0.65)" strokeWidth="1.4" strokeLinecap="round" />
                <line x1="7" y1="37" x2="12" y2="32" stroke="rgba(185,28,28,0.65)" strokeWidth="1.4" strokeLinecap="round" />
                <line x1="37" y1="37" x2="32" y2="32" stroke="rgba(185,28,28,0.65)" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </>
          )}

          {/* Bold, heavily inked vermilion checkmark stamped into the checkbox (wipes cleanly on undo) */}
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[4px] overflow-hidden"
          >
            <svg
              viewBox="0 0 22 22"
              className="w-[18px] h-[18px]"
              style={{
                opacity: inkVisible ? 1 : 0,
                clipPath: eraseActive ? 'inset(0 0 0 100%)' : 'inset(0 0 0 0)',
                transform: inkVisible
                  ? 'rotate(-5deg) scale(1)'
                  : 'rotate(-14deg) scale(1.42)',
                transition: eraseActive
                  ? 'clip-path 240ms cubic-bezier(0.4, 0, 0.2, 1), opacity 240ms ease-in'
                  : 'opacity 55ms ease-out, transform 105ms cubic-bezier(0.22, 1, 0.36, 1)',
                filter: 'url(#docInkGrain)',
              }}
            >
              {/* Subtle uneven pooled-ink bleed halo */}
              <path
                d="M3.4 11.4 L8.5 16.3 L18.5 5.2"
                fill="none"
                stroke="rgba(185,28,28,0.28)"
                strokeWidth="4.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Main saturated inked checkmark stroke */}
              <path
                d="M3.4 11.4 L8.5 16.3 L18.5 5.2"
                fill="none"
                stroke="#b91c1c"
                strokeWidth="3.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Tiny authentic stamped ink micro-specks */}
              <circle cx="17.2" cy="8.2" r="0.65" fill="rgba(185,28,28,0.55)" />
              <circle cx="6.2" cy="17.2" r="0.55" fill="rgba(185,28,28,0.45)" />
              <circle cx="11.5" cy="16.8" r="0.45" fill="rgba(185,28,28,0.4)" />
            </svg>

            {/* Delicate frosted wipe sweep bar traveling left-to-right during undo */}
            {eraseActive && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-[9px]"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.92) 55%, rgba(240,240,243,0.95) 100%)',
                  animation: 'undoWipeSweep 250ms cubic-bezier(0.4, 0, 0.2, 1) forwards',
                }}
              />
            )}
          </div>
        </button>

        {/* Heavyweight Brass & Walnut Stamp (big wind-up, rapid slam, deep follow-through push) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-40"
          style={{
            left: '-17px',
            top: '-74px',
            width: '56px',
            height: '96px',
            opacity: stampPhase === 'away' || stampPhase === 'lift' ? 0 : 1,
            transform:
              stampPhase === 'away'
                ? 'translate(32px, -48px) rotate(-22deg) scale(1.1)'
                : stampPhase === 'windup'
                  ? 'translate(14px, -26px) rotate(-14deg) scale(1.06)'
                  : stampPhase === 'slam'
                    ? 'translate(0px, 2px) rotate(-2deg) scale(1)'
                    : stampPhase === 'push'
                      ? 'translate(0px, 6px) rotate(-1deg) scale(0.99, 0.94)'
                      : 'translate(24px, -38px) rotate(-17deg) scale(1.07)',
            transformOrigin: 'center bottom',
            transition:
              stampPhase === 'slam'
                ? 'transform 70ms cubic-bezier(0.7, 0.02, 0.92, 0.22), opacity 60ms ease-out'
                : stampPhase === 'push'
                  ? 'transform 95ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : stampPhase === 'lift'
                    ? 'transform 165ms cubic-bezier(0.22, 1, 0.36, 1), opacity 145ms ease-in'
                    : 'transform 125ms cubic-bezier(0.22, 1, 0.36, 1), opacity 95ms ease-out',
          }}
        >
          <svg viewBox="0 0 56 96" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="stWalnut2" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#2e1b12" />
                <stop offset="30%" stopColor="#7c4c32" />
                <stop offset="56%" stopColor="#583422" />
                <stop offset="100%" stopColor="#22130c" />
              </linearGradient>
              <linearGradient id="stBrass2" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#5f4a28" />
                <stop offset="36%" stopColor="#e3c88c" />
                <stop offset="68%" stopColor="#aa894d" />
                <stop offset="100%" stopColor="#4c3b1f" />
              </linearGradient>
              <linearGradient id="stSteel2" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1e2027" />
                <stop offset="38%" stopColor="#555b69" />
                <stop offset="70%" stopColor="#353944" />
                <stop offset="100%" stopColor="#15171b" />
              </linearGradient>
            </defs>

            {/* Grounded shadow tightening sharply during slam/push */}
            <ellipse
              cx="28"
              cy="91.5"
              rx={isStampDown ? 24 : 15}
              ry={isStampDown ? 3.8 : 4.8}
              fill={isStampDown ? 'rgba(17,17,22,0.4)' : 'rgba(17,17,22,0.16)'}
            />

            {/* Plunger handle compresses deeply (9px) into base block during the push */}
            <g
              style={{
                transform: stampPhase === 'push' ? 'translateY(9px)' : 'translateY(0px)',
                transition: 'transform 75ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <ellipse cx="28" cy="17" rx="14" ry="14.5" fill="url(#stWalnut2)" />
              <path
                d="M19.5 27 C22 39, 22.5 48, 21 57 L35 57 C33.5 48, 34 39, 36.5 27 Z"
                fill="url(#stWalnut2)"
              />
              <path
                d="M22 10 C20.5 16, 21.8 22, 23.6 28 C24.6 38, 24.4 47, 23.8 55"
                fill="none"
                stroke="rgba(255,236,214,0.26)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <rect x="19" y="55" width="18" height="8" rx="2" fill="url(#stBrass2)" />
            </g>

            {/* Heavy anodized metal stamp block */}
            <rect x="8.5" y="65" width="39" height="17" rx="3" fill="url(#stSteel2)" />
            <rect x="11" y="67" width="34" height="1.4" rx="0.7" fill="rgba(255,255,255,0.22)" />
            <rect x="11" y="79" width="34" height="1" rx="0.5" fill="rgba(0,0,0,0.45)" />

            {/* Crimson-inked rubber cushion die */}
            <rect x="11.5" y="82" width="33" height="6.2" rx="1.2" fill="#991b1b" />
            <rect x="11.5" y="86.8" width="33" height="2" rx="0.8" fill="#5f1111" />
          </svg>
        </div>

        <label
          id="terms-agree-label"
          onClick={handleToggleAgree}
          className="text-[13.5px] leading-snug cursor-pointer"
          style={{color: '#3f3f46'}}
        >
          {agreePrefix}{' '}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTermsClick?.();
            }}
            className="underline underline-offset-2 font-medium cursor-pointer hover:text-[#111113]"
            style={{color: '#111113'}}
          >
            {termsLabel}
          </button>
        </label>
      </div>

      {/* Row 2: Compact 44px Submit button -> text vanishes -> pure sealed letter -> dispatches to next page */}
      <div
        className="relative w-full h-[44px]"
        style={{
          perspective: '480px',
          transform: isDispatching
            ? 'translate(115%, -4px) rotate(3deg) scale(0.95)'
            : btnBump
              ? 'scale(0.985) translateY(2px)'
              : 'scale(1) translateY(0)',
          opacity: isDispatching ? 0 : 1,
          transition: isDispatching
            ? 'transform 340ms cubic-bezier(0.5, 0.02, 0.85, 0.25), opacity 300ms ease-in'
            : 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {!isEnvelope ? (
          <button
            type="submit"
            className="focus-ring w-full h-full rounded-[9px] px-4 text-[14px] font-medium cursor-pointer transition-all active:scale-[0.99]"
            style={{
              backgroundColor: isAgreed ? '#111113' : '#2f3036',
              color: '#ffffff',
              opacity: isAgreed ? 1 : 0.45,
            }}
          >
            {submitLabel}
          </button>
        ) : (
          /* Pure text-free 3-fold envelope strictly matching the 44px button footprint */
          <div
            className="relative w-full h-full rounded-[9px] overflow-visible"
            style={{
              background: 'linear-gradient(180deg, #faf8f2 0%, #efece2 100%)',
              border: '1px solid rgba(17, 17, 19, 0.16)',
              boxShadow:
                'inset 0 1px 0 rgba(255,255,255,0.92), 0 4px 12px -6px rgba(17,17,22,0.18)',
              perspective: '650px',
            }}
          >
            {/* Base interior cotton-paper crease lines */}
            <div className="relative w-full h-full rounded-[8px] overflow-hidden">
              <svg
                aria-hidden="true"
                viewBox="0 0 360 44"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full"
              >
                <line x1="0" y1="44" x2="180" y2="18" stroke="rgba(17,17,22,0.06)" strokeWidth="1" />
                <line x1="360" y1="44" x2="180" y2="18" stroke="rgba(17,17,22,0.06)" strokeWidth="1" />
              </svg>

              {/* FOLD 1: Left wing swings inward in 3D */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-[56%] z-10"
                style={{
                  transformOrigin: 'left center',
                  transform: leftShut ? 'rotateY(0deg)' : 'rotateY(-168deg)',
                  opacity: leftShut ? 1 : 0.3,
                  transition: 'transform 260ms cubic-bezier(0.32, 0.06, 0.24, 1), opacity 180ms ease-out',
                }}
              >
                <svg viewBox="0 0 202 44" preserveAspectRatio="none" className="w-full h-full">
                  <polygon
                    points="0,0 198,22 0,44"
                    fill="#f4f1e8"
                    stroke="rgba(17,17,19,0.11)"
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </div>

              {/* FOLD 2: Right wing swings inward in 3D */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-[56%] z-10"
                style={{
                  transformOrigin: 'right center',
                  transform: rightShut ? 'rotateY(0deg)' : 'rotateY(168deg)',
                  opacity: rightShut ? 1 : 0.3,
                  transition: 'transform 260ms cubic-bezier(0.32, 0.06, 0.24, 1), opacity 180ms ease-out',
                }}
              >
                <svg viewBox="0 0 202 44" preserveAspectRatio="none" className="w-full h-full">
                  <polygon
                    points="202,0 4,22 202,44"
                    fill="#efeae0"
                    stroke="rgba(17,17,19,0.12)"
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </div>
            </div>

            {/* FOLD 3: Top triangular envelope flap swings down shut */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[31px] z-20"
              style={{
                transformOrigin: 'top center',
                transform: flapShut ? 'rotateX(0deg)' : 'rotateX(168deg)',
                transition: 'transform 280ms cubic-bezier(0.32, 0.06, 0.24, 1)',
                filter: flapShut ? 'drop-shadow(0 2px 3px rgba(17,17,22,0.15))' : 'none',
              }}
            >
              <svg
                viewBox="0 0 360 31"
                preserveAspectRatio="none"
                className="w-full h-full overflow-visible"
              >
                <defs>
                  <linearGradient id="btnFlapGrad2" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#fdfcf8" />
                    <stop offset="70%" stopColor="#f2efe6" />
                    <stop offset="100%" stopColor="#e6e2d5" />
                  </linearGradient>
                </defs>
                <path
                  d="M 1 0 L 359 0 L 185 28.5 Q 180 30.5 175 28.5 Z"
                  fill="url(#btnFlapGrad2)"
                  stroke="rgba(17,17,19,0.15)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>

            {/* Scalloped Poured-Wax Crimson Seal Sticker with 8-Point Engraved Notary Crest */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 z-30"
              style={{
                top: '11px',
                width: '34px',
                height: '34px',
                opacity: sealPhase === 'away' ? 0 : 1,
                transform:
                  sealPhase === 'away'
                    ? 'translate(-50%, -26px) scale(1.24)'
                    : sealPhase === 'hover'
                      ? 'translate(-50%, -12px) scale(1.12)'
                      : 'translate(-50%, 0px) scale(1)',
                transition:
                  sealPhase === 'stuck'
                    ? 'transform 130ms cubic-bezier(0.55, 0.04, 0.85, 0.25), opacity 90ms ease-out'
                    : 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1), opacity 100ms ease-out',
                filter:
                  sealPhase === 'stuck'
                    ? 'drop-shadow(0 1.5px 2.5px rgba(17,17,22,0.38))'
                    : 'drop-shadow(0 8px 8px rgba(17,17,22,0.22))',
              }}
            >
              <svg viewBox="0 0 48 48" className="w-full h-full overflow-visible">
                <defs>
                  <radialGradient id="waxOuter2" cx="38%" cy="32%" r="72%">
                    <stop offset="0%" stopColor="#ef4444" />
                    <stop offset="48%" stopColor="#c41c1c" />
                    <stop offset="86%" stopColor="#8a1212" />
                    <stop offset="100%" stopColor="#640b0b" />
                  </radialGradient>
                  <radialGradient id="waxWell2" cx="44%" cy="38%" r="68%">
                    <stop offset="0%" stopColor="#d42323" />
                    <stop offset="70%" stopColor="#9f1515" />
                    <stop offset="100%" stopColor="#770f0f" />
                  </radialGradient>
                  <clipPath id="waxClip2">
                    <circle cx="24" cy="24" r="18" />
                  </clipPath>
                </defs>

                {/* Organic scalloped poured-wax outer silhouette */}
                <path
                  d="M24 2.5 C27.2 2.4, 29.8 4.4, 32.8 5.2 C35.8 6, 38.6 7.8, 40.2 10.6 C41.9 13.4, 42.3 16.5, 43.8 19.3 C45.2 22.1, 45.2 25.9, 43.8 28.7 C42.3 31.5, 41.9 34.6, 40.2 37.4 C38.6 40.2, 35.8 42, 32.8 42.8 C29.8 43.6, 27.2 45.6, 24 45.5 C20.8 45.6, 18.2 43.6, 15.2 42.8 C12.2 42, 9.4 40.2, 7.8 37.4 C6.1 34.6, 5.7 31.5, 4.2 28.7 C2.8 25.9, 2.8 22.1, 4.2 19.3 C5.7 16.5, 6.1 13.4, 7.8 10.6 C9.4 7.8, 12.2 6, 15.2 5.2 C18.2 4.4, 20.8 2.4, 24 2.5 Z"
                  fill="url(#waxOuter2)"
                />
                {/* Embossed inner wax stamp well */}
                <circle
                  cx="24"
                  cy="24"
                  r="15.4"
                  fill="url(#waxWell2)"
                  stroke="rgba(58,6,6,0.48)"
                  strokeWidth="1.2"
                />
                <circle
                  cx="24"
                  cy="24"
                  r="13.2"
                  fill="none"
                  stroke="rgba(255,216,216,0.34)"
                  strokeWidth="0.7"
                  strokeDasharray="1.8 1.6"
                />
                {/* Embossed checkmark inside the scalloped poured-wax seal */}
                <path
                  d="M16.8 24.4 L21.7 29.3 L31.6 18.6"
                  fill="none"
                  stroke="rgba(62,5,5,0.48)"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform="translate(0, 1)"
                />
                <path
                  d="M16.8 24.4 L21.7 29.3 L31.6 18.6"
                  fill="none"
                  stroke="rgba(255,234,234,0.92)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Glossy specular dome highlight */}
                <ellipse cx="19" cy="14" rx="7" ry="3.2" fill="rgba(255,255,255,0.16)" transform="rotate(-22 19 14)" />

                {sealGlint && (
                  <g clipPath="url(#waxClip2)">
                    <rect
                      x="-14"
                      y="-8"
                      width="11"
                      height="64"
                      fill="rgba(255,255,255,0.46)"
                      transform="rotate(26 24 24)"
                      style={{animation: 'btnSealGlint2 480ms ease-out forwards'}}
                    />
                  </g>
                )}
              </svg>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes stampRingBurst {
          0% { transform: scale(0.75); opacity: 0.9; }
          100% { transform: scale(1.28); opacity: 0; }
        }
        @keyframes stampTicksBurst {
          0% { transform: scale(0.8); opacity: 0; }
          25% { opacity: 1; }
          100% { transform: scale(1.22); opacity: 0; }
        }
        @keyframes undoWipeSweep {
          0% { left: -10px; opacity: 0.9; }
          100% { left: 22px; opacity: 0; }
        }
        @keyframes btnSealGlint2 {
          0% { transform: translateX(-20px) rotate(26deg); opacity: 0; }
          35% { opacity: 0.9; }
          100% { transform: translateX(48px) rotate(26deg); opacity: 0; }
        }
      `}</style>
    </form>
  );
};
