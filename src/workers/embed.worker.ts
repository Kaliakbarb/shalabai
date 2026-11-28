/// <reference lib="webworker" />
import { pipeline, env, type FeatureExtractionPipeline } from '@huggingface/transformers'

env.allowLocalModels = false
env.useBrowserCache = true

const MODEL = 'Xenova/multilingual-e5-small'
let extractor: Promise<FeatureExtractionPipeline> | null = null

function load() {
  if (!extractor) {
    extractor = pipeline('feature-extraction', MODEL, {
      dtype: 'q8',
      progress_callback: (p: { status?: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status === 'progress') postMessage({ type: 'progress', file: p.file, loaded: p.loaded, total: p.total })
      },
    }) as Promise<FeatureExtractionPipeline>
    extractor.then(
      () => postMessage({ type: 'ready' }),
      (e) => {
        extractor = null
        postMessage({ type: 'error', error: String(e) })
      },
    )
  }
  return extractor
}

async function embed(texts: string[]): Promise<number[][]> {
  const ex = await load()
  const out = await ex(texts, { pooling: 'mean', normalize: true })
  return out.tolist() as number[][]
}

self.onmessage = async (e: MessageEvent) => {
  const { id, type, texts } = e.data || {}
  try {
    if (type === 'load') {
      await load()
      return
    }
    if (type === 'embed') {
      const vecs = await embed(texts)
      postMessage({ id, type: 'result', vecs })
    }
  } catch (err) {
    postMessage({ id, type: 'error', error: String(err) })
  }
}
