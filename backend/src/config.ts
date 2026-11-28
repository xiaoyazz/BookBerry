import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  ML_SERVICE_URL: z.url().default('http://localhost:8001'),
  GCP_PROJECT_ID: z.string().min(1).default('bookberry-local'),
  PUBSUB_TOPIC: z.string().min(1).default('review-analysis'),
  // Local only: when set, the backend creates topics and a push subscription in the emulator.
  PUBSUB_EMULATOR_HOST: z.string().optional(),
  PUBSUB_PUSH_ENDPOINT: z.url().optional(),
  // Production: push requests must carry a Google-signed token for this audience and account.
  PUBSUB_PUSH_AUDIENCE: z.string().min(1).optional(),
  PUBSUB_PUSH_SERVICE_ACCOUNT: z.email().optional(),
  // Production: call the private ML service with a Google identity token.
  ML_SERVICE_AUTH: z.stringbool().default(false),
});

const parsed = envSchema
  .superRefine((env, ctx) => {
    // Fail closed: production must never accept unauthenticated analysis jobs. The one
    // exception is the local Pub/Sub emulator (Docker Compose), which cannot sign tokens.
    if (env.NODE_ENV === 'production' && !env.PUBSUB_EMULATOR_HOST) {
      for (const key of ['PUBSUB_PUSH_AUDIENCE', 'PUBSUB_PUSH_SERVICE_ACCOUNT'] as const) {
        if (!env[key])
          ctx.addIssue({ code: 'custom', path: [key], message: 'Required in production' });
      }
    }
  })
  .safeParse(process.env);

if (!parsed.success) {
  console.error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

export const config = parsed.data;
