import { chromium } from 'playwright'
const b = await chromium.launch()
for (const s of [192, 512]) {
  const p = await b.newPage({ viewport: { width: s, height: s } })
  await p.setContent(`<body style="margin:0;background:#1D3BB3;display:grid;place-items:center;height:100vh"><img src="data:image/svg+xml;base64,${Buffer.from(await (await import('node:fs')).promises.readFile('public/favicon.svg')).toString('base64')}" style="width:72%"></body>`)
  await p.screenshot({ path: `public/icon-${s}.png` })
}
await b.close()
