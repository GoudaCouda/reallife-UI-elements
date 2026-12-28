import {structuralAudio} from './structuralAudio';
import {deleteAudio} from './deleteAudio';
import {scaleAudio} from './scaleAudio';
import {documentAudio} from './documentAudio';
import {breakerAudio} from './breakerAudio';
import {plotClockAudio} from './plotClockAudio';
import {muteAudio} from './muteAudio';
import {getawayAudio} from './getawayAudio';
import {tearAudio} from './tearAudio';
import {launchAudio} from './launchAudio';
import {plungerAudio} from './plungerAudio';
import {burnAudio} from './burnAudio';
import {strutAudio} from './strutAudio';
import {comboAudio} from './comboAudio';
import {batAudio} from './batAudio';
import {headphoneAudio} from './headphoneAudio';

const ALL_ENGINES = [
  structuralAudio,
  deleteAudio,
  scaleAudio,
  documentAudio,
  breakerAudio,
  plotClockAudio,
  muteAudio,
  getawayAudio,
  tearAudio,
  launchAudio,
  plungerAudio,
  burnAudio,
  strutAudio,
  comboAudio,
  batAudio,
  headphoneAudio,
];

export function setAllSoundEnabled(enabled: boolean): void {
  for (const engine of ALL_ENGINES) {
    engine.setEnabled(enabled);
  }
}

export function unlockAllAudio(): void {
  for (const engine of ALL_ENGINES) {
    engine.unlock();
  }
}

export function playSoundToggleFeedback(): void {
  structuralAudio.playMemberLock(false);
}
