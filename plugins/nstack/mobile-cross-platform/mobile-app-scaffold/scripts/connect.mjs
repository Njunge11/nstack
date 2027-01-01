// Connects the app to its services with the tokens of ~/.config/nstack/credentials.env: the GitHub
// repo, a Supabase database, a Sentry project, the Expo project and the Cloudflare Worker; then the
// GitHub secrets and variables, the push, and the CI run of that push. Each part skips what is done,
// so a second run goes on where the first stopped. It never prints a token or a password.
// Optional lines of the credentials file: SUPABASE_ORG, SUPABASE_REGION and SENTRY_ORG (a slug each);
// with none, it takes the first org that the token sees, and the region of that org's projects.
//   bun run connect           everything (from app/)
//   bun run connect database  the database only: the migrations and the build test need it first
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const CREDENTIALS = join(homedir(), ".config/nstack/credentials.env");
const ENV_LOCAL = ".env.local";
const SUPABASE = "https://api.supabase.com/v1";
const SENTRY = "https://sentry.io/api/0";
const CLOUDFLARE = "https://api.cloudflare.com/client/v4";

// Where each token is made, once per Mac, and what it needs.
const TOKENS = {
  CLOUDFLARE_API_TOKEN:
    "https://dash.cloudflare.com/?to=/:account/api-tokens (Create Token, Custom: Edit Cloudflare Workers)",
  EXPO_TOKEN: "https://expo.dev/settings/access-tokens",
  SENTRY_AUTH_TOKEN:
    "https://sentry.io/settings/account/api/auth-tokens/ (org:read, org:write, project:read, project:write, project:releases)",
  SUPABASE_ACCESS_TOKEN:
    "https://supabase.com/dashboard/account/tokens (Organizations: read; Organization projects: read and write; Project settings: read; Connection pooling: read)",
};

function log(part, line) {
  console.log(`${part}: ${line}`);
}

function readEnv(file) {
  const env = {};
  if (!existsSync(file)) return env;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const at = line.indexOf("=");
    if (at > 0 && !line.startsWith("#"))
      env[line.slice(0, at)] = line.slice(at + 1).trim();
  }
  return env;
}

// Sets each key in a dotenv file, in place, and keeps the file readable by its owner only.
function setEnv(file, values) {
  const lines = existsSync(file)
    ? readFileSync(file, "utf8").split("\n").filter(Boolean)
    : [];
  for (const [key, value] of Object.entries(values)) {
    const at = lines.findIndex((line) => line.startsWith(`${key}=`));
    if (at >= 0) lines[at] = `${key}=${value}`;
    else lines.push(`${key}=${value}`);
  }
  writeFileSync(file, `${lines.join("\n")}\n`, { mode: 0o600 });
}

// Runs a command and returns its output; a failure stops the run with that output.
/**
 * @param {string[]} cmd
 * @param {{ env?: Record<string, string>, input?: string }} [options]
 */
function run(cmd, { env = {}, input } = {}) {
  const result = spawnSync(cmd[0], cmd.slice(1), {
    env: { ...process.env, ...env },
    input,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const out = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  if (result.status !== 0)
    throw new Error(`${cmd.slice(0, 3).join(" ")} failed:\n${out}`);
  return out;
}

function succeeds(cmd) {
  return spawnSync(cmd[0], cmd.slice(1), { stdio: "ignore" }).status === 0;
}

async function api(url, token, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok)
    throw new Error(
      `${init.method ?? "GET"} ${url} answered ${res.status}: ${JSON.stringify(body)}`,
    );
  return body;
}

function credentials() {
  if (!existsSync(CREDENTIALS))
    setEnv(
      CREDENTIALS,
      Object.fromEntries(Object.keys(TOKENS).map((k) => [k, ""])),
    );
  const env = readEnv(CREDENTIALS);
  const missing = Object.keys(TOKENS).filter((key) => !env[key]);
  for (const key of missing)
    console.log(
      `YOU: make ${key} at ${TOKENS[key]}, and paste it after ${key}= in ${CREDENTIALS}`,
    );
  if (missing.length > 0) process.exit(1);
  return env;
}

function github(slug) {
  if (succeeds(["git", "remote", "get-url", "origin"]))
    return log("GitHub", "origin is set");
  run([
    "gh",
    "repo",
    "create",
    slug,
    "--private",
    "--source",
    "..",
    "--remote",
    "origin",
  ]);
  log("GitHub", `made the private repo ${slug}`);
}

async function waitHealthy(token, ref) {
  for (let i = 0; i < 60; i++) {
    const project = await api(`${SUPABASE}/projects/${ref}`, token);
    if (project.status === "ACTIVE_HEALTHY") return;
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  throw new Error(`The Supabase project ${ref} was not ready after 5 minutes.`);
}

// The org's own region for a new project, unless SUPABASE_REGION names one.
async function supabaseOrg(token, chosenOrg, chosenRegion) {
  const [org] = await api(`${SUPABASE}/organizations`, token);
  const slug = chosenOrg || org.slug || org.id;
  const listed = await api(`${SUPABASE}/organizations/${slug}/projects`, token);
  const projects = Array.isArray(listed) ? listed : (listed.projects ?? []);
  return { slug, region: chosenRegion || projects[0]?.region || "us-east-1" };
}

// The free plan has 2 active projects for each org: a third is refused with free_project_limit.
async function newSupabaseProject(token, body) {
  const res = await fetch(`${SUPABASE}/projects`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const answer = await res.json().catch(() => null);
  if (res.ok) return answer;
  if (!JSON.stringify(answer).includes("free_project_limit"))
    throw new Error(`Supabase refused the project: ${JSON.stringify(answer)}`);
  console.log(
    `YOU: the Supabase org ${body.organization_slug} has 2 active projects, the most of the free plan. Pause or delete one at https://supabase.com/dashboard/org/${body.organization_slug}, or put SUPABASE_ORG=<another org> in ${CREDENTIALS}. Then run it again.`,
  );
  process.exit(1);
}

async function supabase(token, name, chosenOrg, chosenRegion) {
  if (readEnv(ENV_LOCAL).DATABASE_URL)
    return log("Supabase", "DATABASE_URL is set");
  const org = await supabaseOrg(token, chosenOrg, chosenRegion);
  const password = randomBytes(24).toString("base64url");
  const body = {
    name,
    organization_slug: org.slug,
    db_pass: password,
    region: org.region,
  };
  const project = await newSupabaseProject(token, body);
  await waitHealthy(token, project.ref);
  const poolers = await api(
    `${SUPABASE}/projects/${project.ref}/config/database/pooler`,
    token,
  );
  const pool = poolers.find((p) => p.pool_mode === "transaction") ?? poolers[0];
  const url = `postgresql://${pool.db_user}:${password}@${pool.db_host}:${pool.db_port}/${pool.db_name}`;
  setEnv(ENV_LOCAL, { DATABASE_URL: url });
  log(
    "Supabase",
    `made the project ${name} in ${org.region}; its pooler URL is in .env.local`,
  );
}

// The project, or null on 403: an org that turns off project creation by members asks for org:write.
async function sentryProject(token, org, slug) {
  const found = await fetch(`${SENTRY}/projects/${org}/${slug}/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (found.ok) return found.json();
  const [team] = await api(`${SENTRY}/organizations/${org}/teams/`, token);
  const res = await fetch(`${SENTRY}/teams/${org}/${team.slug}/projects/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name: slug, slug, platform: "react-native" }),
  });
  if (res.status === 403) return null;
  if (!res.ok)
    throw new Error(
      `Sentry refused the project: ${res.status} ${await res.text()}`,
    );
  return res.json();
}

// With no Sentry project the app works and sends no crash report; the next run makes the project.
async function sentry(token, slug, chosenOrg) {
  if (readEnv(ENV_LOCAL).EXPO_PUBLIC_SENTRY_DSN)
    return log("Sentry", "EXPO_PUBLIC_SENTRY_DSN is set");
  const org =
    chosenOrg || (await api(`${SENTRY}/organizations/`, token))[0].slug;
  const project = await sentryProject(token, org, slug);
  if (!project) {
    console.log(
      `YOU: the Sentry org ${org} turns off project creation by members, so the token needs org:write. Make a token with it at https://sentry.io/settings/account/api/auth-tokens/ and replace SENTRY_AUTH_TOKEN in ${CREDENTIALS}. Then run it again.`,
    );
    return log("Sentry", "skipped: the app sends no crash report until then");
  }
  const [key] = await api(
    `${SENTRY}/projects/${org}/${project.slug}/keys/`,
    token,
  );
  setEnv(ENV_LOCAL, {
    EXPO_PUBLIC_SENTRY_DSN: key.dsn.public,
    SENTRY_ORG: org,
    SENTRY_PROJECT: project.slug,
    SENTRY_AUTH_TOKEN: token,
  });
  log("Sentry", `the project ${org}/${project.slug}; its DSN is in .env.local`);
}

function appConfig() {
  return JSON.parse(readFileSync("app.json", "utf8")).expo;
}

function expo(token) {
  const env = { EXPO_TOKEN: token };
  if (!appConfig().extra?.eas?.projectId)
    run(["bunx", "eas-cli@latest", "init", "--force", "--non-interactive"], {
      env,
    });
  if (!appConfig().updates?.url)
    run(["bunx", "eas-cli@latest", "update:configure", "--non-interactive"], {
      env,
    });
  log("Expo", `the project ${appConfig().extra.eas.projectId}`);
}

async function waitForGreeting(url) {
  for (let i = 0; i < 20; i++) {
    const res = await fetch(`${url}/hello`).catch(() => null);
    if (res?.ok) return res.json();
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  throw new Error(`${url}/hello did not answer 200 within a minute.`);
}

async function cloudflare(token, databaseUrl) {
  const { result } = await api(`${CLOUDFLARE}/accounts`, token);
  const env = {
    CLOUDFLARE_API_TOKEN: token,
    CLOUDFLARE_ACCOUNT_ID: result[0].id,
  };
  const out = run(["bunx", "wrangler", "deploy"], { env });
  const url = out.match(/https:\/\/[\w.-]+\.workers\.dev/)?.[0];
  if (!url)
    throw new Error(`wrangler deploy printed no workers.dev URL:\n${out}`);
  run(["bunx", "wrangler", "secret", "put", "DATABASE_URL"], {
    env,
    input: databaseUrl,
  });
  const greeting = await waitForGreeting(url);
  log(
    "Cloudflare",
    `the Worker answers at ${url}/hello: ${JSON.stringify(greeting)}`,
  );
  return { accountId: result[0].id, url };
}

// gh reads the values from files that only this user can read, removed right after. An empty
// value (no Sentry project yet) is left out.
function githubValues(kind, all) {
  const values = Object.fromEntries(
    Object.entries(all).filter(([, value]) => value),
  );
  const file = join(tmpdir(), `nstack-${kind}-${process.pid}.env`);
  writeFileSync(
    file,
    Object.entries(values)
      .map(([k, v]) => `${k}=${v}`)
      .join("\n"),
    { mode: 0o600 },
  );
  try {
    run(["gh", kind, "set", "-f", file]);
  } finally {
    rmSync(file, { force: true });
  }
  log("GitHub", `${kind}s set: ${Object.keys(values).join(", ")}`);
}

function pushAndWatch() {
  run(["git", "add", "app.json"]);
  if (!succeeds(["git", "diff", "--cached", "--quiet"]))
    run(["git", "commit", "-m", "chore: link the eas project"]);
  run(["git", "push", "-u", "origin", "HEAD:main"]);
  const sha = run(["git", "rev-parse", "HEAD"]).trim();
  log("GitHub", `pushed ${sha.slice(0, 7)}; watching its CI run`);
  for (
    let i = 0;
    i < 30 &&
    !succeeds([
      "sh",
      "-c",
      `gh run list --commit ${sha} --json databaseId --jq '.[0].databaseId' | grep -q .`,
    ]);
    i++
  ) {
    spawnSync("sleep", ["2"]);
  }
  const id = run([
    "gh",
    "run",
    "list",
    "--commit",
    sha,
    "--json",
    "databaseId",
    "--jq",
    ".[0].databaseId",
  ]).trim();
  const watched = spawnSync("gh", ["run", "watch", id, "--exit-status"], {
    stdio: "inherit",
  });
  log(
    "CI",
    watched.status === 0 ? "passed" : `failed: gh run view ${id} --log-failed`,
  );
  return watched.status ?? 1;
}

async function main() {
  const creds = credentials();
  const slug = appConfig().slug;
  await supabase(
    creds.SUPABASE_ACCESS_TOKEN,
    slug,
    creds.SUPABASE_ORG,
    creds.SUPABASE_REGION,
  );
  // bun loaded .env.local before the URL was in it, and a child keeps a variable that is set.
  run(["bun", "run", "db:migrate"], {
    env: { DATABASE_URL: readEnv(ENV_LOCAL).DATABASE_URL },
  });
  log("Supabase", "migrations applied");
  if (process.argv[2] === "database") return;
  github(slug);
  await sentry(creds.SENTRY_AUTH_TOKEN, slug, creds.SENTRY_ORG);
  expo(creds.EXPO_TOKEN);
  const local = readEnv(ENV_LOCAL);
  const sentryToken = local.EXPO_PUBLIC_SENTRY_DSN
    ? creds.SENTRY_AUTH_TOKEN
    : "";
  const worker = await cloudflare(
    creds.CLOUDFLARE_API_TOKEN,
    local.DATABASE_URL,
  );
  githubValues("secret", {
    DATABASE_URL: local.DATABASE_URL,
    CLOUDFLARE_API_TOKEN: creds.CLOUDFLARE_API_TOKEN,
    CLOUDFLARE_ACCOUNT_ID: worker.accountId,
    EXPO_TOKEN: creds.EXPO_TOKEN,
    SENTRY_AUTH_TOKEN: sentryToken,
  });
  githubValues("variable", {
    EXPO_PUBLIC_API_URL: worker.url,
    EXPO_PUBLIC_SENTRY_DSN: local.EXPO_PUBLIC_SENTRY_DSN,
    SENTRY_ORG: local.SENTRY_ORG,
    SENTRY_PROJECT: local.SENTRY_PROJECT,
  });
  process.exit(pushAndWatch());
}

await main();
