import { execSync } from "child_process";

if (
  process.env.DATABASE_URL &&
  process.env.DATABASE_URL !==
    "postgresql://user:password@host:5432/dbname?schema=public"
) {
  try {
    console.log("🔄 Pushing Prisma schema to the database...");
    execSync("npx prisma db push --accept-data-loss", { stdio: "inherit" });
    console.log("✅ Prisma schema pushed successfully.");
  } catch (error) {
    console.error(
      "❌ Failed to push Prisma schema. Is your DATABASE_URL correct?",
    );
    console.error(error);
  }
} else {
  console.log(
    "⚠️ DATABASE_URL not set or default. Skipping Prisma schema push.",
  );
}

// Start the bot using tsx instead of importing so watch works
import("./bot.js").catch(console.error);
