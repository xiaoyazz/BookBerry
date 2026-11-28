import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Local development keeps one .env at the repo root. In containers the variables are injected.
config({ path: '../.env', quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL },
});
