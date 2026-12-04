/* eslint-disable @typescript-eslint/no-require-imports -- the module is loaded on demand */
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';

export type SpeechModule = typeof ExpoSpeechRecognitionModule;

/**
 * Android's speech recognition through the expo-speech-recognition module, or null when this build
 * does not have it (Expo Go has no such native module) or the phone cannot recognise speech. Loaded
 * on demand so a missing module only hides the microphone button.
 */
export function loadSpeech(): SpeechModule | null {
  try {
    const loaded = require('expo-speech-recognition') as {
      ExpoSpeechRecognitionModule: SpeechModule;
    };
    const mod = loaded.ExpoSpeechRecognitionModule;
    return mod.isRecognitionAvailable() ? mod : null;
  } catch {
    return null;
  }
}

/** Words the recogniser should expect, so "AoO" and "grappled" are not heard as something else. */
export const RULES_VOCABULARY = [
  'grappled',
  'grappling',
  'prone',
  'opportunity attack',
  'AoO',
  'concentration',
  'saving throw',
  'spell slot',
  'bonus action',
  'cantrip',
  'attunement',
  'advantage',
  'disadvantage',
  'short rest',
  'long rest',
  'death saves',
  'temp HP',
  'difficulty class',
  'proficiency bonus',
  'Armor Class',
];
