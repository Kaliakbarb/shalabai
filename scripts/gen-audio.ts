/**
 * Generates static mp3 clips for every scripted Shalabai line → public/audio/{lang}/{id}.mp3
 * and writes public/audio/manifest.json (which clips exist, so the client knows what is offline).
 *
 *   npx tsx scripts/gen-audio.ts --lang ru            # generate missing RU clips
 *   npx tsx scripts/gen-audio.ts --lang kk --only greet,t1.shalabai
 *   npx tsx scripts/gen-audio.ts --dry                # just count characters (ElevenLabs quota)
 *
 * Key: $ELEVENLABS_API_KEY or ~/.config/elevenlabs. Never shipped to the client.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { TASKS, LINES, clipId, type Lang, type LineField } from '../src/content/tasks'
import { VOICE } from '../server/voice'
import { BANK, VOICED_KEYS } from '../src/offline-brain/replies'

const args = process.argv.slice(2)
const arg = (k: string) => {
  const i = args.indexOf(k)
  return i >= 0 ? args[i + 1] : undefined
}
const dry = args.includes('--dry')
const langs = (arg('--lang') ? [arg('--lang')] : ['ru', 'kk']) as Lang[]
const only = arg('--only')?.split(',')
const bank = args.includes('--bank')

function key(): string {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY
  const txt = readFileSync(join(homedir(), '.config/elevenlabs'), 'utf8')
  const m = txt.match(/([A-Za-z0-9_]{20,})/g)
  if (!m) throw new Error('no ElevenLabs key')
  return m[m.length - 1]
}

export function allLines(lang: Lang): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = []
  if (bank) {
    // offline-brain reply bank (no substitutions) — cheaper flash model, see DECISIONS.md
    for (const k of VOICED_KEYS) BANK[k][lang].forEach((text, i) => out.push({ id: `bank.${k}.${i}`, text }))
    return out
  }
  for (const k of Object.keys(LINES[lang]) as (keyof (typeof LINES)['ru'])[]) out.push({ id: k, text: LINES[lang][k] })
  const fields: LineField[] = ['shalabai', 'argue', 'hint', 'concede']
  for (const t of TASKS) for (const f of fields) out.push({ id: clipId(t.id, f), text: t[lang][f] })
  return out
}

async function tts(text: string, lang: Lang): Promise<Buffer> {
  const v = VOICE[lang]
  if (!v) throw new Error('no voice for ' + lang)
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.voiceId}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': key(), 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: bank ? v.liveModel : v.staticModel, voice_settings: v.settings, language_code: v.languageCode }),
  })
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return Buffer.from(await res.arrayBuffer())
}

async function main() {
  let chars = 0
  for (const lang of langs) {
    const dir = join('public/audio', lang)
    mkdirSync(dir, { recursive: true })
    for (const { id, text } of allLines(lang)) {
      if (only && !only.includes(id)) continue
      const file = join(dir, `${id}.mp3`)
      if (existsSync(file)) continue
      chars += text.length
      if (dry) {
        console.log(`[dry] ${lang}/${id} (${text.length})`)
        continue
      }
      const buf = await tts(text, lang)
      writeFileSync(file, buf)
      console.log(`✓ ${lang}/${id}  ${text.length} chars  ${(buf.length / 1024).toFixed(0)} KB`)
    }
  }
  console.log(`${dry ? 'would spend' : 'spent'} ${chars} characters`)
  const manifest: Record<string, string[]> = {}
  for (const lang of ['ru', 'kk']) {
    const dir = join('public/audio', lang)
    manifest[lang] = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.mp3')).map((f) => f.replace(/\.mp3$/, '')).sort() : []
  }
  writeFileSync('public/audio/manifest.json', JSON.stringify(manifest, null, 1))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
