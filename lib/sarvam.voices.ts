// Sarvam AI Voice Mapping
// Maps mentor voice/style preferences to Sarvam Bulbul V4 Flash speaker IDs
// Requirements: 15.1-15.8

export const SARVAM_VOICES = {
  'en-IN': {
    male: {
      casual: 'dev_en_conversational',
      formal: 'shubh_en_narration'
    },
    female: {
      casual: 'simran_en_customer',
      formal: 'ishita_en_customer'
    }
  },
  'hi-IN': {
    male: {
      casual: 'mani_hi_conversational',
      formal: 'shubh_hi_customer'
    },
    female: {
      casual: 'ritu_hi_conversation',
      formal: 'ishita_hi_banking'
    }
  }
} as const;

export type Language = 'en-IN' | 'hi-IN';
export type Voice = 'male' | 'female';
export type Style = 'casual' | 'formal';

export function getSarvamVoice(
  language: Language,
  voice: Voice,
  style: Style
): string {
  return SARVAM_VOICES[language][voice][style];
}
