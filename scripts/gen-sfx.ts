/**
 * Desk sound effects via the ElevenLabs Sound Effects API → public/sfx/{name}.mp3 (served as static files, work offline).
 *   npx tsx scripts/gen-sfx.ts [--only scratch,stamp]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const SFX: Record<string, { text: string; seconds: number }> = {
  scratch: { text: 'ballpoint pen quickly scribbling on notebook paper, close up, dry, quiet room', seconds: 1 },
  stamp: { text: 'single rubber stamp thud on a paper notebook on a wooden desk, short, muffled', seconds: 0.5 },
  page: { text: 'single notebook page turning, soft paper rustle, close up', seconds: 0.8 },
  lift: { text: 'plastic pen picked up from a desk, soft light rustle', seconds: 0.5 },
}

const key = () =>
  process.env.ELEVENLABS_API_KEY || (readFileSync(join(homedir(), '.config/elevenlabs'), 'utf8').match(/([A-Za-z0-9_]{20,})/g) || []).pop()!
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null

mkdirSync('public/sfx', { recursive: true })
for (const [name, s] of Object.entries(SFX)) {
  if (only && !only.includes(name)) continue
  const file = `public/sfx/${name}.mp3`
  if (existsSync(file)) continue
  const r = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_64', {
    method: 'POST',
    headers: { 'xi-api-key': key(), 'content-type': 'application/json' },
    body: JSON.stringify({ text: s.text, duration_seconds: s.seconds, prompt_influence: 0.6 }),
  })
  if (!r.ok) {
    console.error(name, r.status, (await r.text()).slice(0, 300))
    continue
  }
  const buf = Buffer.from(await r.arrayBuffer())
  writeFileSync(file, buf)
  console.log(`✓ sfx/${name} ${s.seconds}s ${(buf.length / 1024).toFixed(0)} KB`)
}
