import React, {useState} from 'react';
import {HeadphoneMuteButton} from '../components';

const SAMPLE_PINGS = [
  {sender: 'Maya Chen', text: 'Dropped two comments on the Q3 roadmap.'},
  {sender: 'David Park', text: 'Are you free for a quick sync?'},
  {sender: 'Sam Rivera', text: 'Updated the staging build.'},
];

export const HeadphoneMuteDemo: React.FC<{soundEnabled: boolean}> = ({soundEnabled}) => {
  const [muted, setMuted] = useState(false);
  const [pingNonce, setPingNonce] = useState(0);
  const [items, setItems] = useState([
    {id: 1, sender: 'Maya Chen', text: 'Left notes on the release checklist.', time: '2m ago', silent: false},
    {id: 2, sender: 'Claire Hayes', text: 'Shipped the new button tokens.', time: '14m ago', silent: false},
  ]);

  const sendPing = () => {
    const sample = SAMPLE_PINGS[pingNonce % SAMPLE_PINGS.length];
    setPingNonce((n) => n + 1);
    setItems((prev) => [
      {id: Date.now(), sender: sample.sender, text: sample.text, time: 'Just now', silent: muted},
      ...prev.slice(0, 2),
    ]);
  };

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
        className="flex items-center justify-between gap-4 px-5 sm:px-7 h-[62px] overflow-visible"
        style={{borderBottom: '1px solid var(--row-border)'}}
      >
        <div
          className="text-[15px] font-semibold tracking-[-0.02em]"
          style={{color: 'var(--ink)'}}
        >
          Notifications
        </div>

        <div className="flex items-center gap-3 overflow-visible">
          <button
            type="button"
            onClick={sendPing}
            className="focus-ring px-3 h-[30px] rounded-[7px] text-[12px] font-medium cursor-pointer transition-opacity hover:opacity-80"
            style={{
              backgroundColor: 'var(--row-bg)',
              border: '1px solid var(--row-border)',
              color: 'var(--ink-muted)',
            }}
          >
            Send test ping
          </button>
          <HeadphoneMuteButton
            muted={muted}
            onChange={setMuted}
            pingNonce={pingNonce}
            soundEnabled={soundEnabled}
          />
        </div>
      </header>

      <div className="p-5 sm:p-7 space-y-2.5">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-[10px] px-4 py-3"
            style={{
              backgroundColor: 'var(--row-bg)',
              border: '1px solid var(--row-border)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <span
                className="text-[13.5px] font-semibold tracking-[-0.01em]"
                style={{color: 'var(--ink)'}}
              >
                {item.sender}
              </span>
              <span
                className="text-[11.5px] tabular-nums"
                style={{color: 'var(--ink-subtle)'}}
              >
                {item.silent ? 'Silenced' : item.time}
              </span>
            </div>
            <p className="mt-0.5 text-[12.5px]" style={{color: 'var(--ink-muted)'}}>
              {item.text}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
