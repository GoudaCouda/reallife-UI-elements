/**
 * Ensures Web Audio Foley plays on iOS Safari even when the physical Silent/Mute switch is on.
 * 1. Sets `navigator.audioSession.type = 'playback'` (iOS 17+ Web Audio Session API).
 * 2. Plays a tiny silent WAV once on the first user gesture as a fallback for older iOS versions.
 */

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sessionConfigured = false;
let gestureInstalled = false;

export function enableMobilePlaybackAudio(): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

  // Modern iOS 17+ audioSession API
  try {
    const nav = navigator as unknown as {audioSession?: {type: string}};
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore on browsers that disallow or do not implement audioSession
  }

  // Legacy iOS fallback: play a tiny silent <audio> element once inside a user gesture
  if (sessionConfigured) return;
  sessionConfigured = true;
  try {
    const el = new Audio(SILENT_WAV_DATA_URI);
    el.setAttribute('playsinline', '');
    el.volume = 0.001;
    const promise = el.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        // Retry on the next gesture if blocked
        sessionConfigured = false;
      });
    }
  } catch {
    sessionConfigured = false;
  }
}

export function installMobileAudioUnlock(): void {
  if (typeof window === 'undefined' || gestureInstalled) return;
  gestureInstalled = true;

  // Eagerly hint playback mode if supported before first tap
  try {
    const nav = navigator as unknown as {audioSession?: {type: string}};
    if (nav.audioSession) {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore
  }

  const onFirstGesture = () => {
    enableMobilePlaybackAudio();
    if (sessionConfigured) {
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('touchstart', onFirstGesture, true);
      window.removeEventListener('click', onFirstGesture, true);
    }
  };

  window.addEventListener('pointerdown', onFirstGesture, {capture: true, passive: true});
  window.addEventListener('touchstart', onFirstGesture, {capture: true, passive: true});
  window.addEventListener('click', onFirstGesture, {capture: true, passive: true});
}
