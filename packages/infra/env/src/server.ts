import { z } from 'zod'

import { type RuntimeEnv, readRuntimeEnv } from './runtime'

const originSchema = z
  .url()
  .refine(
    (value) => {
      const url = new URL(value)
      return url.pathname === '/' && url.search === '' && url.hash === ''
    },
    { message: 'Expected an origin without path, query, or hash.' },
  )
  .transform((value) => new URL(value).origin)

const csvOriginsSchema = z.preprocess(
  (value) =>
    typeof value === 'string'
      ? value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : value,
  z.array(originSchema).default([]),
)

export const serverEnvSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
  APP_NAME: z.string().min(1).default('Twinflash'),
  APP_URL: originSchema,
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url().min(1),
  BETTER_AUTH_TRUSTED_ORIGINS: csvOriginsSchema,
  DATABASE_URL: z.string().min(1).startsWith('postgresql://'),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(20).default(5),
  ELEVENLABS_API_KEY: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
  ELEVENLABS_VOICE_ID: z.string().min(1).default('JBFqnCBsd6RMkjVDRZzb'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** Absent until someone sets it: the analysis worker refuses to start without it. */
  OPENROUTER_API_KEY: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
  OPENROUTER_MODEL: z.string().min(1).default('deepseek/deepseek-v4-flash'),
  ANALYSIS_WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(2),
})

export const createServerEnv = (runtimeEnv: RuntimeEnv = readRuntimeEnv()) =>
  serverEnvSchema.parse(runtimeEnv)

export const serverEnv = createServerEnv()
export type ServerEnv = z.infer<typeof serverEnvSchema>
