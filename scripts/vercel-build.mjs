import { execSync } from "node:child_process";

const candidates = [
  ["POSTGRES_URL", process.env.POSTGRES_URL],
  ["POSTGRES_PRISMA_URL", process.env.POSTGRES_PRISMA_URL],
  ["DATABASE_URL_UNPOOLED", process.env.DATABASE_URL_UNPOOLED],
  ["DATABASE_URL", process.env.DATABASE_URL],
];

const match = candidates.find(
  ([, val]) =>
    typeof val === "string" &&
    (val.startsWith("postgres://") || val.startsWith("postgresql://"))
);

if (!match) {
  console.error(
    "\n❌ No valid PostgreSQL connection string found (must start with postgres:// or postgresql://)."
  );
  console.error(
    "   Found env vars:",
    candidates
      .filter(([, val]) => Boolean(val))
      .map(([name, val]) => `${name}=${String(val).slice(0, 22)}...`)
      .join(", ") || "(none)"
  );
  console.error(
    "   Fix: Connect Prisma Postgres or Neon in Vercel Storage, or set POSTGRES_URL / DATABASE_URL to a postgres:// URL.\n"
  );
  process.exit(1);
}

const [sourceName, pgUrl] = match;
console.log(`✔ Using ${sourceName} for Prisma build & schema push.`);

const env = { ...process.env, DATABASE_URL: pgUrl };

execSync("npx prisma generate", { stdio: "inherit", env });
execSync("npx prisma db push", { stdio: "inherit", env });
execSync("npx next build", { stdio: "inherit", env });
