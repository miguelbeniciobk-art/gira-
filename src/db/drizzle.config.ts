import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

const connectionString = process.env.DATABASE_URL;

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle", // Output directory for migrations.
  dialect: "postgresql",
  schemaFilter: ["public"],
  dbCredentials: {
    url: connectionString || `postgresql://${process.env.SQL_USER || process.env.SQL_ADMIN_USER || "postgres"}:${process.env.SQL_PASSWORD || process.env.SQL_ADMIN_PASSWORD || ""}@${process.env.SQL_HOST || "localhost"}/${process.env.SQL_DB_NAME || "postgres"}`,
  },
  verbose: true,
});
