import { describe, expect, test } from 'bun:test'
import type { AnalyzerOutput, AnalyzerRequest } from '@twincam/core/language-analysis'

import { analyzerJsonSchema, createOpenRouterAnalyzer } from './openrouter-analyzer'

const request: AnalyzerRequest = {
  back: 'correndo',
  englishSide: null,
  forms: { back: ['correndo'], front: ['running'] },
  front: 'running',
  sentenceForms: { back: ['correndo'], front: ['running'] },
  withContext: false,
}

const output: AnalyzerOutput = {
  context: null,
  englishSide: 'front',
  words: [
    {
      form: 'running',
      forms: 'run · ran · run · running',
      inflection: { explanation: 'Forma -ing.', name: 'Present Participle' },
      ipa: '/ˈrʌnɪŋ/',
      lemma: 'run',
      meaning: 'correndo',
      partOfSpeech: 'verb',
      soundsLike: 'RÂ-nin',
      vowelSound: 'O "u" soa como /ʌ/.',
    },
  ],
}

const replying = (status: number, body: unknown) => {
  const sent: Array<{ init: RequestInit; url: string }> = []
  const fetchStub = (async (url: string, init: RequestInit) => {
    sent.push({ init, url })
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
  }) as unknown as typeof fetch
  const analyzer = createOpenRouterAnalyzer({
    apiKey: 'sk-test',
    appName: 'Twinflash',
    appUrl: 'http://localhost:3000',
    fetch: fetchStub,
    model: 'deepseek/deepseek-v4-flash',
  })
  return { analyzer, sent }
}

const completion = (content: string | null) => ({
  choices: [{ finish_reason: 'stop', message: { content } }],
})

type JsonNode = { [key: string]: unknown }

const objectsIn = (node: unknown): JsonNode[] => {
  if (Array.isArray(node)) return node.flatMap(objectsIn)
  if (node === null || typeof node !== 'object') return []
  const record = node as JsonNode
  return [record, ...Object.values(record).flatMap(objectsIn)]
}

describe('OpenRouter analyzer', () => {
  test('asks for the strict schema, only on providers that honor it, without reasoning', async () => {
    const { analyzer, sent } = replying(200, completion(JSON.stringify(output)))

    expect(await analyzer.analyze(request)).toEqual(output)

    const body = JSON.parse(String(sent[0]?.init.body))
    expect(body).toMatchObject({
      model: 'deepseek/deepseek-v4-flash',
      provider: { require_parameters: true },
      reasoning: { enabled: false },
      response_format: { json_schema: { strict: true }, type: 'json_schema' },
    })
    expect(JSON.parse(body.messages[1].content)).toEqual(request)
    expect(new Headers(sent[0]?.init.headers).get('authorization')).toBe('Bearer sk-test')
  })

  test('the schema is strict-mode ready: every object closed, every property required', () => {
    const objects = objectsIn(analyzerJsonSchema).filter((node) => node.type === 'object')
    expect(objects.length).toBeGreaterThan(0)
    for (const node of objects) {
      expect(node.additionalProperties).toBe(false)
      expect([...(node.required as string[])].sort()).toEqual(
        Object.keys(node.properties as JsonNode).sort(),
      )
    }
    expect(JSON.stringify(analyzerJsonSchema)).not.toMatch(/minLength|\$schema/)
  })

  test('throws on an error status, naming it', async () => {
    const { analyzer } = replying(402, '{"error":{"message":"Insufficient credits"}}')
    await expect(analyzer.analyze(request)).rejects.toThrow(/402.*Insufficient credits/)
  })

  test('throws when the reply does not match the schema', async () => {
    const { analyzer } = replying(200, completion('{"englishSide":"front"}'))
    await expect(analyzer.analyze(request)).rejects.toThrow()
  })

  test('throws on an empty reply', async () => {
    const { analyzer } = replying(200, completion(null))
    await expect(analyzer.analyze(request)).rejects.toThrow(/no content/)
  })
})
