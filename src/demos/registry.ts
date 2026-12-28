export type DemoTab =
  | 'login'
  | '2fa'
  | 'password'
  | 'logout'
  | 'sign'
  | 'delete'
  | 'revoke'
  | 'bat'
  | 'theme'
  | 'mute'
  | 'upload'
  | 'time'
  | 'copy'
  | 'open'
  | 'refresh';

export type DemoCategoryId = 'auth' | 'destructive' | 'system' | 'micro';

export interface DemoMeta {
  id: DemoTab;
  label: string;
  category: DemoCategoryId;
  /** One-line hint describing the physical gesture. */
  hint: string;
  /** Wide card container (780px) vs focused form card (460px). */
  wide?: boolean;
}

export interface DemoCategory {
  id: DemoCategoryId;
  label: string;
}

export const DEMO_CATEGORIES: DemoCategory[] = [
  {id: 'auth', label: 'Auth & Identity'},
  {id: 'destructive', label: 'Destructive'},
  {id: 'system', label: 'System & Controls'},
  {id: 'micro', label: 'Micro / Everyday'},
];

export const DEMO_REGISTRY: DemoMeta[] = [
  // Auth & Identity
  {
    id: 'login',
    label: 'Login',
    category: 'auth',
    hint: 'Click Log in to sprout limbs and strut off to the next page.',
  },
  {
    id: '2fa',
    label: '2FA',
    category: 'auth',
    hint: 'Enter any 6 digits to roll the tumblers back to 0 and unlock.',
  },
  {
    id: 'password',
    label: 'Password',
    category: 'auth',
    hint: 'Type a password and submit to drop escalating weights on the bridge.',
  },
  {
    id: 'logout',
    label: 'Logout',
    category: 'auth',
    hint: 'Click Log out to swing the door open and make a getaway.',
    wide: true,
  },
  {
    id: 'sign',
    label: 'Sign',
    category: 'auth',
    hint: 'Sign on the dotted line and watch the seal lock in.',
  },

  // Destructive
  {
    id: 'delete',
    label: 'Delete',
    category: 'destructive',
    hint: 'Flip open the safety guard before confirming deletion.',
  },
  {
    id: 'revoke',
    label: 'Revoke',
    category: 'destructive',
    hint: 'Hold Revoke to fire the first letter and burn the key away.',
    wide: true,
  },
  {
    id: 'bat',
    label: 'Bat',
    category: 'destructive',
    hint: 'Hold Revoke to send the button over with a bat and knock the key out.',
    wide: true,
  },

  // System & Controls
  {
    id: 'theme',
    label: 'Theme',
    category: 'system',
    hint: 'Pull the circuit breaker to cut power and switch themes.',
    wide: true,
  },
  {
    id: 'mute',
    label: 'Mute',
    category: 'system',
    hint: 'Drop the acoustic dome over the bell to silence pings completely.',
    wide: true,
  },
  {
    id: 'upload',
    label: 'Upload',
    category: 'system',
    hint: 'Drop a file onto the counterweight scale to test its weight.',
  },
  {
    id: 'time',
    label: 'Time',
    category: 'system',
    hint: 'Dial the time with the mechanical plot clock.',
    wide: true,
  },

  // Micro / Everyday
  {
    id: 'copy',
    label: 'Copy',
    category: 'micro',
    hint: 'Click to tear off a perforated slip — best saved for rare copies.',
    wide: true,
  },
  {
    id: 'open',
    label: 'Open',
    category: 'micro',
    hint: 'Click the external-link arrow to launch it out of its frame.',
    wide: true,
  },
  {
    id: 'refresh',
    label: 'Refresh',
    category: 'micro',
    hint: 'Click or pull the spring plunger straight down to refresh.',
    wide: true,
  },
];

export const VALID_DEMO_IDS = new Set<string>(DEMO_REGISTRY.map((d) => d.id));

export function getDemoMeta(id: DemoTab): DemoMeta {
  return DEMO_REGISTRY.find((d) => d.id === id) ?? DEMO_REGISTRY[0];
}

export function readHashTab(fallback: DemoTab = 'login'): DemoTab {
  if (typeof window === 'undefined') return fallback;
  const raw = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  if (VALID_DEMO_IDS.has(raw)) return raw as DemoTab;
  return fallback;
}
