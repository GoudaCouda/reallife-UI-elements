/**
 * Real password entropy, crack-time estimation, and structural-integrity
 * truss mapping for the Structural-Integrity Password Tester.
 */

export type IntegrityTier =
  | 'empty'
  | 'critical'
  | 'weak'
  | 'moderate'
  | 'strong'
  | 'hardened';

export interface StructuralMembers {
  deck: boolean;        // Any character typed
  piers: boolean;       // Length >= 8
  truss: boolean;       // Mixed case (upper + lower)
  rivets: boolean;      // Contains digits
  cables: boolean;      // Contains symbols
  arch: boolean;        // High entropy (>= 68 bits) or length >= 14 with diversity
}

export interface PasswordAnalysis {
  password: string;
  length: number;
  entropyBits: number;
  strengthScore: number; // 0..1 normalized structural capacity
  tier: IntegrityTier;
  tierLabel: string;
  crackTimeLabel: string;
  warning: string | null;
  members: StructuralMembers;
  deflectionTarget: number; // 0 (laser flat) .. 1 (heavy dangerous sag)
  stressRatio: number; // 0 (relaxed) .. >1 (fracture threshold)
  capacityKn: number;
  testLoadKn: number;
  isBrittle: boolean;
}

const COMMON_FRAGMENTS = [
  'password', 'passw0rd', 'qwerty', 'asdfgh', 'zxcvbn', 'letmein',
  'welcome', 'admin', 'dragon', 'monkey', 'master', 'sunshine',
  'princess', 'football', 'iloveyou', 'login', 'secret', 'trustno1',
  '123456', '12345', '1234', '654321', '0000', '1111', '9999', 'abcd',
];

function formatCrackTime(seconds: number): string {
  if (seconds <= 0) return '—';
  if (seconds < 0.01) return 'Instant';
  if (seconds < 1) return '< 1 sec';
  if (seconds < 60) return `${Math.round(seconds)} sec`;
  const mins = seconds / 60;
  if (mins < 60) return `${Math.round(mins)} min`;
  const hrs = mins / 60;
  if (hrs < 24) return `${Math.round(hrs)} hr`;
  const days = hrs / 24;
  if (days < 30) return `${Math.round(days)} days`;
  const months = days / 30.4;
  if (months < 12) return `${Math.round(months)} mo`;
  const years = days / 365.25;
  if (years < 1000) return `${Math.round(years)} yr`;
  if (years < 1e6) return `${(years / 1e3).toFixed(years < 1e4 ? 1 : 0)}k yr`;
  if (years < 1e9) return `${(years / 1e6).toFixed(years < 1e7 ? 1 : 0)}M yr`;
  if (years < 1e12) return `${(years / 1e9).toFixed(years < 1e10 ? 1 : 0)}B yr`;
  return '1T+ yr';
}

function countSequentialRuns(pw: string): number {
  let penalties = 0;
  const lower = pw.toLowerCase();
  for (let i = 0; i < lower.length - 2; i++) {
    const a = lower.charCodeAt(i);
    const b = lower.charCodeAt(i + 1);
    const c = lower.charCodeAt(i + 2);
    if ((b === a + 1 && c === b + 1) || (b === a - 1 && c === b - 1)) {
      penalties++;
    }
  }
  return penalties;
}

function countRepeats(pw: string): number {
  let penalties = 0;
  for (let i = 1; i < pw.length; i++) {
    if (pw[i] === pw[i - 1]) penalties++;
  }
  // Penalize low unique character variety
  const uniqueRatio = new Set(pw).size / Math.max(1, pw.length);
  if (pw.length >= 6 && uniqueRatio < 0.5) {
    penalties += Math.round((0.5 - uniqueRatio) * pw.length * 1.4);
  }
  return penalties;
}

export function analyzePassword(password: string): PasswordAnalysis {
  const length = password.length;

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);

  if (length === 0) {
    return {
      password,
      length: 0,
      entropyBits: 0,
      strengthScore: 0,
      tier: 'empty',
      tierLabel: 'Unloaded',
      crackTimeLabel: '—',
      warning: null,
      members: {
        deck: false,
        piers: false,
        truss: false,
        rivets: false,
        cables: false,
        arch: false,
      },
      deflectionTarget: 0,
      stressRatio: 0,
      capacityKn: 0,
      testLoadKn: 42,
      isBrittle: false,
    };
  }

  // Character pool size estimation
  let pool = 0;
  if (hasLower) pool += 26;
  if (hasUpper) pool += 26;
  if (hasDigit) pool += 10;
  if (hasSymbol) pool += 33;
  if (pool === 0) pool = 10;

  let rawEntropy = length * Math.log2(pool);

  // Detect real structural weaknesses
  const lowerPw = password.toLowerCase();
  let warning: string | null = null;
  let penaltyBits = 0;

  const matchedFragment = COMMON_FRAGMENTS.find((frag) => lowerPw.includes(frag));
  if (matchedFragment) {
    penaltyBits += Math.min(rawEntropy * 0.65, 14 + matchedFragment.length * 2.8);
    warning = `Common sequence “${matchedFragment}” — shear weakness at center span`;
  }

  const seqRuns = countSequentialRuns(password);
  if (seqRuns > 0) {
    penaltyBits += seqRuns * 4.5;
    if (!warning && seqRuns >= 2) {
      warning = 'Sequential run weakens diagonal bracing';
    }
  }

  const repeats = countRepeats(password);
  if (repeats > 0) {
    penaltyBits += repeats * 3.8;
    if (!warning && repeats >= 2) {
      warning = 'Repeated characters reduce effective span density';
    }
  }

  // Date/year suffix penalty (e.g. 1998, 2024, 2025)
  if (/(19|20)\d{2}/.test(password)) {
    penaltyBits += 5.5;
    if (!warning) {
      warning = 'Calendar year pattern lowers fracture resistance';
    }
  }

  if (!warning && length < 8) {
    warning = 'Span shorter than 8 characters cannot seat end piers';
  }

  const entropyBits = Math.max(2, Math.round(rawEntropy - penaltyBits));

  // Offline fast GPU attack model: 10 billion guesses/sec (average half keyspace)
  const guesses = Math.pow(2, Math.min(120, entropyBits)) * 0.5;
  const crackSeconds = guesses / 1e10;
  const crackTimeLabel = formatCrackTime(crackSeconds);

  // Tier classification
  let tier: IntegrityTier;
  let tierLabel: string;
  if (entropyBits < 26) {
    tier = 'critical';
    tierLabel = 'Critical';
  } else if (entropyBits < 44) {
    tier = 'weak';
    tierLabel = 'Weak';
  } else if (entropyBits < 62) {
    tier = 'moderate';
    tierLabel = 'Moderate';
  } else if (entropyBits < 82) {
    tier = 'strong';
    tierLabel = 'Strong';
  } else {
    tier = 'hardened';
    tierLabel = 'Hardened';
  }

  // Structural capacity & reference hydraulic test load (42 kN)
  const testLoadKn = 42;
  const capacityKn = Math.round(
    Math.max(4, Math.min(140, Math.pow(entropyBits / 62, 1.65) * 62))
  );
  const strengthScore = Math.max(0.03, Math.min(1, entropyBits / 92));
  const stressRatio = testLoadKn / capacityKn;

  // Visible continuous vertical sag curve (weak = scary deep bow, hardened = razor flat)
  const deflectionTarget =
    tier === 'critical'
      ? 0.88
      : tier === 'weak'
        ? 0.54 - ((entropyBits - 26) / 18) * 0.18
        : tier === 'moderate'
          ? 0.28 - ((entropyBits - 44) / 18) * 0.12
          : tier === 'strong'
            ? 0.11 - ((entropyBits - 62) / 20) * 0.05
            : 0.025;

  const isBrittle = Boolean(matchedFragment && entropyBits < 36) || entropyBits < 22;

  const members: StructuralMembers = {
    deck: length >= 1,
    piers: length >= 8,
    truss: hasUpper && hasLower,
    rivets: hasDigit,
    cables: hasSymbol,
    arch: entropyBits >= 72 || (length >= 14 && hasUpper && hasDigit && hasSymbol),
  };

  return {
    password,
    length,
    entropyBits,
    strengthScore,
    tier,
    tierLabel,
    crackTimeLabel,
    warning,
    members,
    deflectionTarget,
    stressRatio,
    capacityKn,
    testLoadKn,
    isBrittle,
  };
}
