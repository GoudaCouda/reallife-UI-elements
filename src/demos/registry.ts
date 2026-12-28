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
    label: 'Strut',
    category: 'auth',
    cue: 'Login button walks off-screen',
    hint: 'Click Log in to sprout limbs and strut off to the next page.',
  },
  {
    id: '2fa',
    label: 'Tumbler',
    category: 'auth',
    cue: '6-digit 2FA resets to 0',
    hint: 'Enter any 6 digits to roll the tumblers back to 0 and unlock.',
  },
  {
    id: 'password',
    label: 'Bridge',
    category: 'auth',
    cue: 'Drop-weight password test',
    hint: 'Type a password and submit to drop escalating weights on the bridge.',
  },
  {
    id: 'logout',
    label: 'Getaway',
    category: 'auth',
    cue: 'Logout exit door',
    hint: 'Click Log out to swing the door open and make a getaway.',
    wide: true,
  },
  {
    id: 'sign',
    label: 'Sign & Seal',
    category: 'auth',
    cue: 'Pen signature contract',
    hint: 'Sign on the dotted line and watch the seal lock in.',
  },

  // Destructive
  {
    id: 'delete',
    label: 'Safety Guard',
    category: 'destructive',
    cue: 'Two-step guarded delete',
    hint: 'Flip open the safety guard before confirming deletion.',
  },
  {
    id: 'revoke',
    label: 'Ember',
    category: 'destructive',
    cue: 'Hold to fire & burn API key',
    hint: 'Hold Revoke to fire the first letter and burn the key away.',
    wide: true,
  },
  {
    id: 'bat',
    label: 'Home Run',
    category: 'destructive',
    cue: 'Bats API key off-screen',
    hint: 'Hold Revoke to send the button over with a bat and knock the key out.',
    wide: true,
  },

  // System & Controls
  {
    id: 'theme',
    label: 'Circuit Breaker',
    category: 'system',
    cue: 'Blackout theme switch',
    hint: 'Pull the circuit breaker to cut power and switch themes.',
    wide: true,
  },
  {
    id: 'mute',
    label: 'Acoustic Dome',
    category: 'system',
    cue: 'Covers bell to mute pings',
    hint: 'Drop the acoustic dome over the bell to silence pings completely.',
    wide: true,
  },
  {
    id: 'upload',
    label: 'Counterweight',
    category: 'system',
    cue: 'Balance-scale file upload',
    hint: 'Drop a file onto the counterweight scale to test its weight.',
  },
  {
    id: 'time',
    label: 'Plot Clock',
    category: 'system',
    cue: 'Mechanical time dial',
    hint: 'Dial the time with the mechanical plot clock.',
    wide: true,
  },

  // Micro / Everyday
  {
    id: 'copy',
    label: 'Perforation',
    category: 'micro',
    cue: 'Tear-off copy slip',
    hint: 'Click to tear off a perforated slip — best saved for rare copies.',
    wide: true,
  },
  {
    id: 'open',
    label: 'Liftoff',
    category: 'micro',
    cue: 'Rocket external-link arrow',
    hint: 'Click the external-link arrow to launch it out of its frame.',
    wide: true,
  },
  {
    id: 'refresh',
    label: 'Plunger',
    category: 'micro',
    cue: 'Spring pull refresh',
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
