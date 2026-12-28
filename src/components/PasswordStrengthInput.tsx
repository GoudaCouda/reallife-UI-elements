import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {Eye, EyeOff} from 'lucide-react';
import {
  DropStageInfo,
  GauntletResult,
  StructuralBridge,
} from './StructuralBridge';
import {analyzePassword, PasswordAnalysis} from '../lib/passwordStrength';
import {structuralAudio} from '../lib/structuralAudio';

export interface PasswordStrengthInputHandle {
  /** Focus the underlying password input. */
  focus: () => void;
  /** Run the escalating 4-weight structural integrity drop test. */
  verify: () => void;
}

export interface PasswordStrengthInputProps {
  id?: string;
  label?: string;
  placeholder?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, analysis: PasswordAnalysis) => void;
  onStrengthChange?: (analysis: PasswordAnalysis) => void;
  onStageChange?: (stage: DropStageInfo | null) => void;
  onVerifyComplete?: (result: GauntletResult) => void;
  onFractureChange?: (fractured: boolean) => void;
  /** External error text rendered inside a fixed-height reserved slot (zero layout shift). */
  error?: string | null;
  /** Display strength label when verified / passed. */
  verified?: boolean;
  /** Toggle synthesized Foley audio feedback. */
  soundEnabled?: boolean;
  autoComplete?: string;
  className?: string;
}

/**
 * Self-contained, Apple-polished password field whose bottom border transforms
 * into a physics-driven structural integrity bridge as you type.
 *
 * Call `ref.current?.verify()` on form submit to drop the escalating 4-item gauntlet.
 */
export const PasswordStrengthInput = forwardRef<
  PasswordStrengthInputHandle,
  PasswordStrengthInputProps
>(function PasswordStrengthInput(
  {
    id = 'password',
    label = 'Password',
    placeholder = 'Create a password',
    value,
    defaultValue = '',
    onChange,
    onStrengthChange,
    onStageChange,
    onVerifyComplete,
    onFractureChange,
    error = null,
    verified = false,
    soundEnabled = true,
    autoComplete = 'new-password',
    className = '',
  },
  ref
) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const password = isControlled ? value : internalValue;

  const [showPassword, setShowPassword] = useState(false);
  const [stressTestNonce, setStressTestNonce] = useState(0);
  const [keyPulseNonce, setKeyPulseNonce] = useState(0);
  const [fractured, setFractured] = useState(false);
  const [activeStage, setActiveStage] = useState<DropStageInfo | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const analysis = useMemo(() => analyzePassword(password), [password]);
  const isActive = password.length > 0;
  const isTesting = activeStage !== null;

  useEffect(() => {
    structuralAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    onStrengthChange?.(analysis);
  }, [analysis, onStrengthChange]);

  const handleStageChange = useCallback(
    (stage: DropStageInfo | null) => {
      setActiveStage(stage);
      onStageChange?.(stage);
    },
    [onStageChange]
  );

  const handleFractureChange = useCallback(
    (next: boolean) => {
      setFractured(next);
      onFractureChange?.(next);
    },
    [onFractureChange]
  );

  const handleTestComplete = useCallback(
    (result: GauntletResult) => {
      onVerifyComplete?.(result);
    },
    [onVerifyComplete]
  );

  useImperativeHandle(
    ref,
    () => ({
      focus: () => inputRef.current?.focus(),
      verify: () => {
        if (isTesting || password.length === 0) return;
        structuralAudio.unlock();
        setStressTestNonce((n) => n + 1);
      },
    }),
    [isTesting, password.length]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    if (next.length < password.length) {
      structuralAudio.playKeystroke('delete');
    } else if (next.length > password.length) {
      const added = next[next.length - 1];
      if (/[^a-zA-Z0-9]/.test(added)) structuralAudio.playKeystroke('symbol');
      else if (/[0-9]/.test(added)) structuralAudio.playKeystroke('digit');
      else if (/[A-Z]/.test(added)) structuralAudio.playKeystroke('upper');
      else structuralAudio.playKeystroke('letter');
    }

    if (!isControlled) setInternalValue(next);
    setKeyPulseNonce((n) => n + 1);
    onChange?.(next, analyzePassword(next));
  };

  const statusColor =
    analysis.tier === 'empty'
      ? '#91949e'
      : fractured || analysis.tier === 'critical'
        ? '#dc2626'
        : isTesting
          ? '#666870'
          : analysis.tier === 'weak'
            ? '#b45309'
            : analysis.tier === 'strong' || analysis.tier === 'hardened' || verified
              ? '#0f766e'
              : '#111113';

  const hintText = useMemo(() => {
    if (!isActive) return null;
    if (isTesting) return 'Verifying…';
    if (fractured) return 'Weak';
    if (verified) return 'Very strong';
    if (analysis.tier === 'critical') return 'Weak';
    if (analysis.tier === 'weak') return 'Fair';
    if (analysis.tier === 'moderate') return 'Good';
    if (analysis.tier === 'strong') return 'Strong';
    return 'Very strong';
  }, [isActive, isTesting, fractured, verified, analysis.tier]);

  const bridgeClearancePx = !isActive
    ? 0
    : analysis.members.arch
      ? 54
      : analysis.members.truss
        ? 46
        : 38;

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-1.5 h-5">
        <label
          htmlFor={id}
          className="text-[13px] font-medium"
          style={{color: '#111113'}}
        >
          {label}
        </label>
        {hintText && (
          <span
            className="text-[12px] font-medium transition-colors duration-150"
            style={{color: statusColor}}
          >
            {hintText}
          </span>
        )}
      </div>

      <div className="relative">
        <div className="relative z-10">
          <input
            ref={inputRef}
            id={id}
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={handleChange}
            placeholder={placeholder}
            autoComplete={autoComplete}
            spellCheck={false}
            className={`w-full pl-3.5 pr-10 py-2.5 text-[14px] font-mono tracking-[0.02em] transition-all placeholder:font-sans placeholder:tracking-normal placeholder:text-[#a1a3ad] ${
              isActive
                ? 'rounded-t-[9px] rounded-b-none focus:outline-none focus-visible:border-t-[#111113] focus-visible:border-l-[#111113] focus-visible:border-r-[#111113]'
                : 'focus-ring rounded-[9px]'
            }`}
            style={{
              backgroundColor: '#ffffff',
              borderTop: '1px solid rgba(17, 17, 19, 0.14)',
              borderLeft: '1px solid rgba(17, 17, 19, 0.14)',
              borderRight: '1px solid rgba(17, 17, 19, 0.14)',
              borderBottom: isActive
                ? '0px solid transparent'
                : '1px solid rgba(17, 17, 19, 0.14)',
              color: '#111113',
            }}
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="focus-ring absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md cursor-pointer transition-colors hover:bg-black/5"
            style={{color: '#71717a'}}
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {/* Structural beam emerges directly from the password box bottom edge */}
        <div
          className="relative z-[5] transition-[height] duration-300 ease-out"
          style={{height: `${bridgeClearancePx}px`}}
        >
          <StructuralBridge
            analysis={analysis}
            stressTestNonce={stressTestNonce}
            keyPulseNonce={keyPulseNonce}
            onStageChange={handleStageChange}
            onTestComplete={handleTestComplete}
            onFractureChange={handleFractureChange}
          />
        </div>
      </div>

      {/* Reserved fixed-height slot so error text never shifts layout height */}
      <div className="mt-1.5 h-5 flex items-center" aria-live="polite">
        <p
          className={`text-[12px] leading-5 transition-opacity duration-150 ${
            error ? 'opacity-100' : 'opacity-0 pointer-events-none select-none'
          }`}
          style={{color: '#dc2626'}}
        >
          {error ?? '\u00A0'}
        </p>
      </div>
    </div>
  );
});
