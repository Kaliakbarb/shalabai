import type { IncomingMessage, ServerResponse } from 'node:http'
import type { HandlerResult } from './handlers.js'

export async function readJson(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>
  const chunks: Buffer[] = []
  for await (const c of req) chunks.push(c as Buffer)
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
  } catch {
    return {}
  }
}

export function send(res: ServerResponse, r: HandlerResult) {
  res.statusCode = r.status
  res.setHeader('cache-control', 'no-store')
  if (r.body) {
    res.setHeader('content-type', r.contentType || 'application/octet-stream')
    res.end(r.body)
  } else {
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(r.json ?? {}))
  }
}

export const wrap =
  (fn: (input: Record<string, unknown>) => Promise<HandlerResult> | HandlerResult) =>
  async (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== 'POST' && req.method !== 'GET') return send(res, { status: 405, json: { error: 'method' } })
    const input = req.method === 'POST' ? await readJson(req) : {}
    send(res, await fn(input))
  }
