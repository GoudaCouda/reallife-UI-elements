import React, {useState} from 'react';
import {Check} from 'lucide-react';
import {StrutLoginButton} from '../components';

export const LoginDemo: React.FC<{soundEnabled: boolean}> = ({soundEnabled}) => {
  const [loginCompleted, setLoginCompleted] = useState(false);
  const [loginNonce, setLoginNonce] = useState(0);
  const [loginBump, setLoginBump] = useState(false);

  return (
    <div
      className="studio-card power-early rounded-[14px] overflow-visible"
      style={{
        backgroundColor: 'var(--card-bg)',
        border: '1px solid var(--card-border)',
        boxShadow: 'var(--card-shadow)',
        transform: loginBump ? 'translateY(1px)' : 'translateY(0px)',
        transition: 'transform 220ms cubic-bezier(0.33, 1, 0.68, 1)',
      }}
    >
      {loginCompleted ? (
        <div
          className="p-7 text-center"
          style={{animation: 'nextPageIn 280ms cubic-bezier(0.22, 1, 0.36, 1) forwards'}}
        >
          <div
            className="mx-auto mb-3.5 w-10 h-10 rounded-full inline-flex items-center justify-center"
            style={{
              backgroundColor: 'var(--row-bg)',
              border: '1px solid var(--row-border)',
              color: 'var(--ink)',
            }}
          >
            <Check className="w-5 h-5" />
          </div>
          <h1
            className="text-[20px] font-semibold tracking-[-0.025em]"
            style={{color: 'var(--ink)'}}
          >
            Welcome back
          </h1>
          <p className="mt-1.5 text-[13.5px]" style={{color: 'var(--ink-muted)'}}>
            You walked right into your workspace.
          </p>
          <button
            type="button"
            onClick={() => {
              setLoginCompleted(false);
              setLoginNonce((n) => n + 1);
            }}
            className="focus-ring mt-5 inline-flex items-center justify-center px-3.5 h-[34px] rounded-[8px] text-[13px] font-medium cursor-pointer transition-opacity hover:opacity-80"
            style={{
              backgroundColor: 'var(--row-bg)',
              border: '1px solid var(--row-border)',
              color: 'var(--ink)',
            }}
          >
            Replay login
          </button>
        </div>
      ) : (
        <div className="p-7 overflow-visible">
          <div className="mb-6">
            <h1
              className="text-[22px] font-semibold tracking-[-0.025em]"
              style={{color: 'var(--ink)'}}
            >
              Sign in
            </h1>
            <p className="mt-1 text-[13.5px]" style={{color: 'var(--ink-muted)'}}>
              Enter your workspace credentials to continue.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="strut-email"
                className="block text-[12.5px] font-medium mb-1.5"
                style={{color: 'var(--ink)'}}
              >
                Email
              </label>
              <input
                id="strut-email"
                type="email"
                defaultValue="maya@aperture.studio"
                className="focus-ring w-full h-[38px] px-3 rounded-[9px] text-[13.5px]"
                style={{
                  backgroundColor: 'var(--input-bg)',
                  border: '1px solid var(--line)',
                  color: 'var(--ink)',
                }}
              />
            </div>

            <div>
              <label
                htmlFor="strut-password"
                className="block text-[12.5px] font-medium mb-1.5"
                style={{color: 'var(--ink)'}}
              >
                Password
              </label>
              <input
                id="strut-password"
                type="password"
                defaultValue="••••••••••••"
                className="focus-ring w-full h-[38px] px-3 rounded-[9px] text-[13.5px]"
                style={{
                  backgroundColor: 'var(--input-bg)',
                  border: '1px solid var(--line)',
                  color: 'var(--ink)',
                }}
              />
            </div>

            <div className="pt-2 overflow-visible">
              <StrutLoginButton
                key={loginNonce}
                soundEnabled={soundEnabled}
                onJumpLand={() => {
                  setLoginBump(true);
                  window.setTimeout(() => setLoginBump(false), 180);
                }}
                onComplete={() => setLoginCompleted(true)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
