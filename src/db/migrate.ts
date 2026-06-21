import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db } from './index';
import path from 'path';
import { fileURLToPath } from 'url';

let migrationPromise: Promise<{ success: boolean; error?: string }> | null = null;

export async function runMigrations() {
  if (migrationPromise) {
    return migrationPromise;
  }

  migrationPromise = (async () => {
    console.log('Running database migrations to Supabase...');
    try {
      const migrationsFolder = path.resolve(process.cwd(), 'drizzle');
      await migrate(db, { migrationsFolder });
      console.log('Migrations completed successfully!');
      return { success: true };
    } catch (err: any) {
      console.error('Migration failed:', err);
      // Reset promise on failure so that retries are possible
      migrationPromise = null;
      return { success: false, error: err.message };
    }
  })();

  return migrationPromise;
}

// Check if this module is run directly via node/tsx
const isDirectRun = async () => {
  try {
    const currentFilePath = fileURLToPath(import.meta.url);
    const executedFilePath = process.argv[1] ? path.resolve(process.argv[1]) : '';
    return currentFilePath === executedFilePath;
  } catch {
    return false;
  }
};

isDirectRun().then(async (isMain) => {
  if (isMain) {
    const res = await runMigrations();
    if (!res.success) {
      process.exit(1);
    }
    process.exit(0);
  }
});

