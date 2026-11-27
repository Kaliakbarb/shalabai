/** Voice config shared by scripts/gen-audio.ts (static clips) and /api/tts (live lines). See DECISIONS.md. */
export interface VoiceCfg {
  voiceId: string
  staticModel: string
  liveModel: string
  languageCode?: string
  settings: Record<string, number | boolean>
}

const SHALABAI_VOICE = 'bIHbv24MWmeRgasZH58o'

export const VOICE: Record<'ru' | 'kk', VoiceCfg | null> = {
  ru: {
    voiceId: SHALABAI_VOICE,
    staticModel: 'eleven_multilingual_v2',
    // flash costs half a credit per character and answers faster: good for live replies
    liveModel: 'eleven_flash_v2_5',
    languageCode: undefined,
    settings: { stability: 0.38, similarity_boost: 0.75, style: 0.4, use_speaker_boost: true, speed: 1.05 },
  },
  kk: {
    voiceId: SHALABAI_VOICE,
    staticModel: 'eleven_v3',
    liveModel: 'eleven_v3',
    languageCode: 'kk',
    settings: { stability: 0.5, similarity_boost: 0.75 },
  },
}
