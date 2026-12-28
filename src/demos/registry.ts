export type DemoTab =
  | 'login'
  | 'bat'
  | 'domino'
  | 'headphones'
  | '2fa'
  | 'password'
  | 'logout'
  | 'sign'
  | 'delete'
  | 'revoke'
  | 'theme'
  | 'mute'
  | 'upload'
  | 'time'
  | 'copy'
  | 'open'
  | 'refresh';

export type DemoCategoryId = 'living' | 'auth' | 'destructive' | 'system' | 'micro';

export interface DemoMeta {
  id: DemoTab;
  /** Primary title shown on the gallery tile. */
  label: string;
  category: DemoCategoryId;
  /** Short cue shown underneath the title. */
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
  {id: 'living', label: 'Living Buttons'},
  {id: 'auth', label: 'Auth & Identity'},
  {id: 'destructive', label: 'Delete / Revoke'},
  {id: 'system', label: 'System & Controls'},
  {id: 'micro', label: 'Micro / Everyday'},
];

export const DEMO_REGISTRY: DemoMeta[] = [
  // Living Buttons (character-stylized controls)
  {
    id: 'login',
    label: 'Login',
    category: 'living',
    cue: 'Struts off to the next page',
    hint: 'Click Log in to sprout limbs and strut off to the next page.',
  },
  {
    id: 'bat',
    label: 'Revoke (Bat)',
    category: 'living',
    cue: 'Walks over & bats key away',
    hint: 'Hold Revoke to send the button over with a bat and knock the key out.',
    wide: true,
  },
  {
    id: 'domino',
    label: 'Delete All (Domino)',
    category: 'living',
    cue: 'Smashes top key through all',
    hint: 'Click Delete all, then hold to bend knees and smash down through every key.',
    wide: true,
  },
  {
    id: 'headphones',
    label: 'Mute (Headphones)',
    category: 'living',
    cue: 'Clamps on headphones & sighs',
    hint: 'Click the bell to watch it angrily put on headphones and sigh.',
    wide: true,
  },

  // Auth & Identity
  {
    id: '2fa',
    label: '2FA Code',
    category: 'auth',
    cue: 'Tumbler · resets to all 0s',
    hint: 'Enter any 6 digits to roll the tumblers back to 0 and unlock.',
  },
  {
    id: 'password',
    label: 'Password',
    category: 'auth',
    cue: 'Bridge · drop-weight test',
    hint: 'Type a password and submit to drop escalating weights on the bridge.',
  },
  {
    id: 'logout',
    label: 'Logout',
    category: 'auth',
    cue: 'Getaway · exit door',
    hint: 'Click Log out to swing the door open and make a getaway.',
    wide: true,
  },
  {
    id: 'sign',
    label: 'Sign',
    category: 'auth',
    cue: 'Sign & Seal · contract pen',
    hint: 'Sign on the dotted line and watch the seal lock in.',
  },

  // Delete / Revoke
  {
    id: 'delete',
    label: 'Safety Guard',
    category: 'destructive',
    cue: 'Two-step flip cover delete',
    hint: 'Flip open the safety guard before confirming deletion.',
  },
  {
    id: 'revoke',
    label: 'Ember',
    category: 'destructive',
    cue: 'Fires first letter & burns key',
    hint: 'Hold Revoke to fire the first letter and burn the key away.',
    wide: true,
  },

  // System & Controls
  {
    id: 'theme',
    label: 'Theme Switch',
    category: 'system',
    cue: 'Circuit breaker blackout',
    hint: 'Pull the circuit breaker to cut power and switch themes.',
    wide: true,
  },
  {
    id: 'mute',
    label: 'Mute (Dome)',
    category: 'system',
    cue: 'Acoustic dome over bell',
    hint: 'Drop the acoustic dome over the bell to silence pings completely.',
    wide: true,
  },
  {
    id: 'upload',
    label: 'File Upload',
    category: 'system',
    cue: 'Counterweight balance scale',
    hint: 'Drop a file onto the counterweight scale to test its weight.',
  },
  {
    id: 'time',
    label: 'Time Picker',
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
    label: 'Open Link',
    category: 'micro',
    cue: 'Rocket external-link arrow',
    hint: 'Click the external-link arrow to launch it out of its frame.',
    wide: true,
  },
  {
    id: 'refresh',
    label: 'Refresh',
    category: 'micro',
    cue: 'Spring pull plunger',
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
