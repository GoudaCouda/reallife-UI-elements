import React, {useRef, useState} from 'react';
import {Check} from 'lucide-react';
import {ComboCodeInput, type ComboCodeInputHandle} from '../components';

export const TwoFaDemo: React.FC<{soundEnabled: boolean}> = ({soundEnabled}) => {
  const [done, setDone] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [status, setStatus] = useState<'idle' | 'resetting'>('idle');
  const comboRef = useRef<ComboCodeInputHandle | null>(null);

  return (
    <div
      className="studio-card power-early rounded-[14px]"
      style={{
        backgroundColor: 'var(--card-bg)',
        border: '1px solid var(--card-border)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      {done ? (
        <div
          className="p-7 text-center"
          style={{animation: 'nextPageIn 280ms cubic-bezier(0.22, 1, 0.36, 1) forwards'}}
        >
          <div
            className="mx-auto mb-3.5 w-10 h-10 rounded-full inline-flex items-center justify-center"
            style={{
              backgroundColor: 'var(--row-bg)',
              border: '1px solid var(--row-border)',
              color: '#0f766e',
            }}
          >
            <Check className="w-5 h-5" />
          </div>
          <h1
            className="text-[20px] font-semibold tracking-[-0.025em]"
            style={{color: 'var(--ink)'}}
          >
            Verified
          </h1>
          <p className="mt-1.5 text-[13.5px]" style={{color: 'var(--ink-muted)'}}>
            Tumblers cleared back to zero. You are signed in.
          </p>
          <button
            type="button"
            onClick={() => {
              setDone(false);
              setStatus('idle');
              setNonce((n) => n + 1);
            }}
            className="focus-ring mt-5 inline-flex items-center justify-center px-3.5 h-[34px] rounded-[8px] text-[13px] font-medium cursor-pointer transition-opacity hover:opacity-80"
            style={{
              backgroundColor: 'var(--row-bg)',
              border: '1px solid var(--row-border)',
              color: 'var(--ink)',
            }}
          >
            Replay 2FA
          </button>
        </div>
      ) : (
        <div className="p-7">
          <div className="text-center mb-6">
            <h1
              className="text-[22px] font-semibold tracking-[-0.025em]"
              style={{color: 'var(--ink)'}}
            >
              Two-factor code
            </h1>
            <p className="mt-1 text-[13.5px]" style={{color: 'var(--ink-muted)'}}>
              Enter any 6-digit code from your authenticator app.
            </p>
          </div>

          <ComboCodeInput
            key={nonce}
            ref={comboRef}
            soundEnabled={soundEnabled}
            onAccepted={() => setStatus('resetting')}
            onComplete={() => setDone(true)}
          />

          <div className="mt-6 flex items-center justify-center h-[28px]">
            {status === 'resetting' ? (
              <span
                className="text-[12px] font-mono tracking-[0.02em]"
                style={{color: '#0f766e'}}
              >
                Resetting lock…
              </span>
            ) : (
              <button
                type="button"
                onClick={() => comboRef.current?.fillAndVerify('482917')}
                className="focus-ring text-[12.5px] font-medium cursor-pointer transition-opacity opacity-75 hover:opacity-100"
                style={{color: 'var(--ink-muted)'}}
              >
                Fill demo code (482917)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
