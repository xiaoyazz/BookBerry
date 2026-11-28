import { config } from 'dotenv';

// Tests run against the local Docker Postgres. CI provides DATABASE_URL directly.
config({ path: '../.env', quiet: true });
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
