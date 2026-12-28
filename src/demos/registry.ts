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
  /** Ultra-short 3-5 word cue shown on the gallery index tile. */
  cue: string;
  /** One-line hint describing the physical gesture on the stage view. */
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
    cue: 'Struts off to the next page',
    hint: 'Click Log in to sprout limbs and strut off to the next page.',
  },
  {
    id: '2fa',
    label: '2FA',
    category: 'auth',
    cue: 'Combination lock resets to 0',
    hint: 'Enter any 6 digits to roll the tumblers back to 0 and unlock.',
  },
  {
    id: 'password',
    label: 'Password',
    category: 'auth',
    cue: 'Drop-weight bridge test',
    hint: 'Type a password and submit to drop escalating weights on the bridge.',
  },
  {
    id: 'logout',
    label: 'Logout',
    category: 'auth',
    cue: 'Getaway exit door',
    hint: 'Click Log out to swing the door open and make a getaway.',
    wide: true,
  },
  {
    id: 'sign',
    label: 'Sign',
    category: 'auth',
    cue: 'Pen signature & seal',
    hint: 'Sign on the dotted line and watch the seal lock in.',
  },

  // Destructive
  {
    id: 'delete',
    label: 'Delete',
    category: 'destructive',
    cue: 'Guarded safety switch',
    hint: 'Flip open the safety guard before confirming deletion.',
  },
  {
    id: 'revoke',
    label: 'Revoke',
    category: 'destructive',
    cue: 'Fires first letter & burns key',
    hint: 'Hold Revoke to fire the first letter and burn the key away.',
    wide: true,
  },
  {
    id: 'bat',
    label: 'Bat',
    category: 'destructive',
    cue: 'Baseball bat home-run swing',
    hint: 'Hold Revoke to send the button over with a bat and knock the key out.',
    wide: true,
  },

  // System & Controls
  {
    id: 'theme',
    label: 'Theme',
    category: 'system',
    cue: 'Circuit breaker blackout',
    hint: 'Pull the circuit breaker to cut power and switch themes.',
    wide: true,
  },
  {
    id: 'mute',
    label: 'Mute',
    category: 'system',
    cue: 'Acoustic isolation dome',
    hint: 'Drop the acoustic dome over the bell to silence pings completely.',
    wide: true,
  },
  {
    id: 'upload',
    label: 'Upload',
    category: 'system',
    cue: 'Counterweight balance scale',
    hint: 'Drop a file onto the counterweight scale to test its weight.',
  },
  {
    id: 'time',
    label: 'Time',
    category: 'system',
    cue: 'Mechanical plot clock',
    hint: 'Dial the time with the mechanical plot clock.',
    wide: true,
  },

  // Micro / Everyday
  {
    id: 'copy',
    label: 'Copy',
    category: 'micro',
    cue: 'Perforated tear-off slip',
    hint: 'Click to tear off a perforated slip — best saved for rare copies.',
    wide: true,
  },
  {
    id: 'open',
    label: 'Open',
    category: 'micro',
    cue: 'Rocket external-link arrow',
    hint: 'Click the external-link arrow to launch it out of its frame.',
    wide: true,
  },
  {
    id: 'refresh',
    label: 'Refresh',
    category: 'micro',
    cue: 'Spring plunger pull',
    hint: 'Click or pull the spring plunger straight down to refresh.',
    wide: true,
  },
];

export const VALID_DEMO_IDS = new Set<string>(DEMO_REGISTRY.map((d) => d.id));

export function getDemoMeta(id: DemoTab): DemoMeta {
  return DEMO_REGISTRY.find((d) => d.id === id) ?? DEMO_REGISTRY[0];
}

export function readHashTabOrNull(): DemoTab | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  if (VALID_DEMO_IDS.has(raw)) return raw as DemoTab;
  return null;
}

export function readHashTab(fallback: DemoTab = 'login'): DemoTab {
  return readHashTabOrNull() ?? fallback;
}
