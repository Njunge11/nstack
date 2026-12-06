import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import postgres from "postgres";

// Plain node runs this file (`run.ts`): the import names the full file.
import {
  checkoutKey,
  checkoutKeyOf,
  repoRoot,
  sharedOutputDir,
} from "./apps.ts";

/**
 * The database of a run: a PostgreSQL server on this machine, with its own
 * data folder and its own port. A run does not use the database of `.env`.
 *
 * Why: the database of `.env` is remote, and each statement of each request
 * of each step pays one round trip to it. Measured on one repo: 188 ms for a
 * statement there and 0.1 ms here.
 *
 * - Each run starts on a new database: the run removes the database of the
 *   run before it (`DROP DATABASE`), makes an empty one (`CREATE DATABASE`)
 *   and writes the start data (`START_DATA`). So no test meets a row of an
 *   older run, and a test that passes needs only what it makes and what the
 *   start data holds. Measured on one repo: the start data takes 8.7 s on
 *   an empty database and 9.3 s on a database that holds it, so a kept
 *   database saves no time.
 * - The data folder is in the main checkout: one server for each checkout of
 *   the repo. `initdb` makes it on the first run and refuses a folder that
 *   holds files (PostgreSQL docs, "Creating a Database Cluster").
 * - Each worktree has its own database on that server. Two builders work in
 *   two worktrees, each on a schema of its own, and a person can read the
 *   database of the last run of a checkout. A run removes the database of a
 *   worktree that git knows no more.
 * - The server listens on the loopback address only, on a port that no
 *   other server uses, and makes no socket file. Each connection gives the
 *   password of the data folder (`--auth=scram-sha-256`: the docs say not to
 *   use the default `trust` unless each local user is trusted).
 * - A run starts the server and stops it at its end. No process stays.
 * - It keeps no data that matters, so it does not wait for the disk: the
 *   settings of the docs' "Non-Durable Settings". A crash of the machine can
 *   damage the data folder: delete it, and the next run makes it again.
 * - It has the major version, the encoding, the locale (ICU, en-US) and the
 *   time zone of the remote database, so a statement answers and sorts here
 *   as it does there.
 */

/** The major version of the remote database (`select version()`): `web-scaffold-repo` writes it. */
const MAJOR = {{POSTGRES_MAJOR}};
/** Not 5432 (a server of the machine) and not 54322 (the Supabase CLI). */
const PORT = 54329;
/** The role of each connection, and the database of the main checkout. */
const BASE = "e2e";
/** The database of this checkout. */
const NAME = checkoutKey ? `${BASE}_${checkoutKey}` : BASE;

const home = path.join(sharedOutputDir, "postgres");
const dataDir = path.join(home, "data");
const passwordFile = path.join(home, "password");
const serverLog = path.join(home, "server.log");

const SETTINGS = `
# The end-to-end run (packages/e2e/support/test-database.ts).
port = ${PORT}
listen_addresses = '127.0.0.1'
unix_socket_directories = ''
timezone = 'UTC'
log_timezone = 'UTC'
# PostgreSQL docs, "Non-Durable Settings": test data only.
fsync = off
synchronous_commit = off
full_page_writes = off
`;

/** The folder of `initdb` and `pg_ctl` of the major version, or a clear refusal. */
function binDir(): string {
  const folders = [
    process.env.E2E_POSTGRES_BIN,
    `/opt/homebrew/opt/postgresql@${MAJOR}/bin`,
    `/usr/local/opt/postgresql@${MAJOR}/bin`,
    `/Library/PostgreSQL/${MAJOR}/bin`,
    `/usr/lib/postgresql/${MAJOR}/bin`,
  ];
  for (const folder of folders) {
    if (folder && existsSync(path.join(folder, "pg_ctl"))) return folder;
  }
  throw new Error(
    `e2e: PostgreSQL ${MAJOR} is not on this machine. Install it (brew install postgresql@${MAJOR}), or set E2E_POSTGRES_BIN to the folder of pg_ctl.`,
  );
}

function tool(name: string, args: string[]): void {
  execFileSync(path.join(binDir(), name), args, {
    stdio: ["ignore", "ignore", "inherit"],
  });
}

function password(): string {
  return readFileSync(passwordFile, "utf8").trim();
}

function urlOf(database: string): string {
  return `postgres://${BASE}:${password()}@127.0.0.1:${PORT}/${database}`;
}

function makeCluster(): void {
  mkdirSync(home, { recursive: true });
  writeFileSync(passwordFile, `${randomBytes(24).toString("hex")}\n`);
  chmodSync(passwordFile, 0o600);
  tool("initdb", [
    "-D",
    dataDir,
    "-U",
    BASE,
    `--pwfile=${passwordFile}`,
    "--auth=scram-sha-256",
    "--encoding=UTF8",
    "--locale=en_US.UTF-8",
    "--locale-provider=icu",
    "--icu-locale=en-US",
  ]);
  appendFileSync(path.join(dataDir, "postgresql.conf"), SETTINGS);
}

/** `pg_ctl status` answers 0 for a server that runs in the data folder. */
function runs(): boolean {
  const status = spawnSync(
    path.join(binDir(), "pg_ctl"),
    ["status", "-D", dataDir],
    { stdio: "ignore" },
  );
  return status.status === 0;
}

/** `a"b` as `"a""b"`: a name in a statement. */
const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`;

/** The key of each worktree that git knows, the main checkout among them. */
function worktreeKeys(): Set<string> {
  const list = execFileSync("git", ["worktree", "list", "--porcelain"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return new Set(
    list
      .split("\n")
      .filter((line) => line.startsWith("worktree "))
      .map((line) => checkoutKeyOf(line.slice("worktree ".length))),
  );
}

/**
 * Makes the empty database of this run. The database of the run before it
 * goes first, with each connection that a person left open on it
 * (PostgreSQL docs, `DROP DATABASE`, `FORCE`). The database of a worktree
 * that is gone is removed too.
 */
async function makeDatabase(): Promise<void> {
  const sql = postgres(urlOf("postgres"), { max: 1, onnotice: () => {} });
  try {
    const rows = await sql<{ name: string }[]>`
      select datname as name from pg_database`;
    const live = worktreeKeys();
    for (const { name } of rows) {
      if (!name.startsWith(`${BASE}_`)) continue;
      if (live.has(name.slice(BASE.length + 1))) continue;
      await sql.unsafe(`drop database if exists ${quoted(name)} with (force)`);
    }
    await sql.unsafe(`drop database if exists ${quoted(NAME)} with (force)`);
    await sql.unsafe(`create database ${quoted(NAME)}`);
  } finally {
    await sql.end();
  }
}

/**
 * What each flow finds on file, in the order of the commands. A run writes
 * it one time, on its empty database.
 *
 * - `db:push`: the schema of this checkout.
 *
 * The repo adds one row for each seed command: the account that the session
 * setup signs in as, each row that a screen reads and no flow makes (a
 * setting, a rate, a bank account), and each person that more than one flow
 * uses or that a flow signs in and cannot make. A flow that fails on an
 * empty database and passes on the remote one names such a row.
 */
const START_DATA: readonly (readonly [workspace: string, script: string])[] = [
  ["{{SCOPE}}/db", "db:push"],
];

/**
 * Builds each package that a command of the start data imports. A new
 * worktree has no `dist` folder, and a command then fails on its first
 * import. turbo builds nothing that is built.
 */
function buildForStartData(): void {
  const filters = new Set(
    START_DATA.map(([workspace]) => `--filter=${workspace}^...`),
  );
  execFileSync("pnpm", ["exec", "turbo", "run", "build", ...filters], {
    cwd: repoRoot,
    stdio: ["ignore", "ignore", "inherit"],
  });
}

/**
 * What `drizzle-kit push` prints when it has a question and no terminal. It
 * then writes nothing and ends with code 0, so the exit code proves nothing.
 * It asks when the database holds a table that the checkout does not know:
 * an empty database gives it no question.
 */
const PUSH_ASKED = "Interactive prompts require a TTY";

/** Runs one command of the start data on `url`, and answers what it printed. */
function runStartCommand(workspace: string, script: string, url: string) {
  const run = spawnSync("pnpm", ["--filter", workspace, script], {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, DATABASE_URL: url },
  });
  if (run.error) throw run.error;
  process.stderr.write(run.stderr);
  if (run.status !== 0) {
    throw new Error(`${workspace} ${script} ended with code ${run.status}.`);
  }
  return run.stdout + run.stderr;
}

/** Writes the start data on the empty database `url`. */
function writeStartData(url: string): void {
  buildForStartData();
  for (const [workspace, script] of START_DATA) {
    const output = runStartCommand(workspace, script, url);
    if (output.includes(PUSH_ASKED)) {
      throw new Error(
        `${workspace} ${script} did not write the schema of this checkout to the empty test database ${NAME}: drizzle-kit had a question and no terminal.`,
      );
    }
  }
}

/**
 * Starts the server, makes the new database of the run and writes the start
 * data. Answers the URL of that database.
 */
export async function startTestDatabase(): Promise<string> {
  if (!existsSync(path.join(dataDir, "PG_VERSION"))) makeCluster();
  if (!runs()) tool("pg_ctl", ["start", "-w", "-D", dataDir, "-l", serverLog]);
  await makeDatabase();
  const url = urlOf(NAME);
  writeStartData(url);
  return url;
}

/** Stops the server. Each connection ends: the run is over. */
export function stopTestDatabase(): void {
  if (runs()) tool("pg_ctl", ["stop", "-m", "fast", "-D", dataDir]);
}
