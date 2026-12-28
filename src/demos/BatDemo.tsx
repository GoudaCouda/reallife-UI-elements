import React, {useState} from 'react';
import {BatRevokeRow} from '../components';

const DEMO_KEYS = [
  {id: 'prod', label: 'Production server', maskedKey: 'fn_live_••••••••84k2', meta: 'Last used 2m ago'},
  {id: 'ci', label: 'CI deploy hook', maskedKey: 'fn_live_••••••••39mQ', meta: 'Last used 4h ago'},
  {id: 'staging', label: 'Staging readonly', maskedKey: 'fn_test_••••••••7pRx', meta: 'Last used 2d ago'},
];

export const BatDemo: React.FC<{soundEnabled: boolean}> = ({soundEnabled}) => {
  const [removedIds, setRemovedIds] = useState<Record<string, boolean>>({});

  return (
    <div
      className="studio-card power-early rounded-[14px] overflow-visible"
      style={{
        backgroundColor: 'var(--card-bg)',
        border: '1px solid var(--card-border)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      <header
        className="power-fast relative z-20 flex items-center justify-between gap-4 px-5 sm:px-7 h-[58px]"
        style={{borderBottom: '1px solid var(--row-border)'}}
      >
        <div
          className="inline-flex items-center gap-2 font-semibold text-[15px] tracking-[-0.02em]"
          style={{color: 'var(--ink)'}}
        >
          <span
            aria-hidden="true"
            className="w-[18px] h-[18px] rounded-[5px] inline-flex items-center justify-center"
            style={{
              backgroundColor: 'var(--primary-btn-bg)',
              color: 'var(--primary-btn-ink)',
            }}
          >
            <svg viewBox="0 0 12 12" className="w-[10px] h-[10px]" fill="none">
              <path d="M2.5 9.5L9.5 2.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </span>
          <span>API Keys</span>
        </div>

        {Object.keys(removedIds).length > 0 && (
          <button
            type="button"
            onClick={() => setRemovedIds({})}
            className="focus-ring text-[12px] font-medium cursor-pointer transition-opacity opacity-70 hover:opacity-100"
            style={{color: 'var(--ink-muted)'}}
          >
            Restore keys
          </button>
        )}
      </header>

      <div className="p-5 sm:p-7 overflow-visible">
        <div className="mb-5">
          <h1
            className="text-[20px] font-semibold tracking-[-0.025em]"
            style={{color: 'var(--ink)'}}
          >
            Active keys
          </h1>
          <p className="mt-1 text-[13.5px]" style={{color: 'var(--ink-muted)'}}>
            Hold Revoke to send the button over and knock the key out of the park.
          </p>
        </div>

        <div className="space-y-3 overflow-visible">
          {DEMO_KEYS.map((item) => (
            <BatRevokeRow
              key={item.id}
              label={item.label}
              maskedKey={item.maskedKey}
              meta={item.meta}
              removed={!!removedIds[item.id]}
              soundEnabled={soundEnabled}
              onRemove={() =>
                setRemovedIds((prev) => ({...prev, [item.id]: true}))
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
};
