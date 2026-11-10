import { defineConfig } from 'drizzle-kit';

// User database (characters, inventory, notes). Run: npm run db:generate
export default defineConfig({
  dialect: 'sqlite',
  driver: 'expo',
  schema: './src/db/user/schema.ts',
  out: './drizzle/user',
});
