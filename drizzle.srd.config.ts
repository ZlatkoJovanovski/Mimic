import { defineConfig } from 'drizzle-kit';

// SRD content database, built offline by scripts/srd. Run: npm run db:generate:srd
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/srd/schema.ts',
  out: './drizzle/srd',
});
