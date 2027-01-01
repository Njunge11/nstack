// Deletes an app that this skill made: the hourly phone job and its cache, the app on each paired
// phone, the GitHub repo, the Cloudflare Worker, the Expo project, the Sentry project and the
// Supabase project. Run from app/. It keeps the local folder. It never prints a token.
//   bun teardown.mjs          lists what is there; deletes nothing
//   bun teardown.mjs <slug>   deletes it; <slug> must be the slug of app.json
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const CREDENTIALS = join(homedir(), ".config/nstack/credentials.env");
const SUPABASE = "https://api.supabase.com/v1";
const SENTRY = "https://sentry.io/api/0";
const CLOUDFLARE = "https://api.cloudflare.com/client/v4";
const EXPO = "https://api.expo.dev/graphql";

function readEnv(file) {
  const env = {};
  if (!existsSync(file)) return env;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const at = line.indexOf("=");
    if (at > 0 && !line.startsWith("#")) env[line.slice(0, at)] = line.slice(at + 1).trim();
  }
  return env;
}

function sh(cmd, env = {}) {
  const r = spawnSync(cmd[0], cmd.slice(1), { env: { ...process.env, ...env }, encoding: "utf8" });
  return { ok: r.status === 0, out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() };
}

async function http(url, token, method = "GET", body) {
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

// The Supabase project ref, from the database URL of .env.local.
function supabaseRef(local) {
  const url = local.DATABASE_URL ?? "";
  const ref = url.match(/\/\/postgres\.([a-z0-9]+):/)?.[1] ?? url.match(/@db\.([a-z0-9]+)\.supabase\.co/)?.[1];
  return ref;
}

function names() {
  const expo = JSON.parse(readFileSync("app.json", "utf8")).expo;
  const wrangler = readFileSync("wrangler.jsonc", "utf8").match(/"name"\s*:\s*"([^"]+)"/)?.[1];
  const local = readEnv(".env.local");
  const ref = supabaseRef(local);
  const repo = sh(["gh", "repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]);
  const root = sh(["git", "rev-parse", "--show-toplevel"]).out;
  return {
    slug: expo.slug,
    appId: expo.ios?.bundleIdentifier ?? expo.android?.package,
    expoProject: expo.extra?.eas?.projectId,
    worker: wrangler,
    supabaseRef: ref,
    sentry: local.SENTRY_ORG && local.SENTRY_PROJECT ? `${local.SENTRY_ORG}/${local.SENTRY_PROJECT}` : undefined,
    github: repo.ok ? repo.out : undefined,
    job: `local.phone-sync.${basename(root)}`,
    cache: join(homedir(), "Library/Caches/phone-sync", basename(root)),
  };
}

function phones() {
  const lib = `. "${here}/env.sh"; . "${here}/phones.sh"`;
  const list = (fn) => sh(["bash", "-c", `${lib}; ${fn}`]).out.split("\n").filter(Boolean);
  return { iphones: list("paired_iphones"), androids: list("paired_androids"), lib };
}

const expoQuery = (token, id) =>
  http(EXPO, token, "POST", { query: `{ app { byId(appId: "${id}") { fullName } } }` });

// Each part: whether it is there, and how to delete it. A delete is confirmed by a read after it.
function parts(n, creds) {
  const job = join(homedir(), "Library/LaunchAgents", `${n.job}.plist`);
  let account;
  const accountId = async () =>
    (account ??= (await http(`${CLOUDFLARE}/accounts`, creds.CLOUDFLARE_API_TOKEN)).body?.result?.[0]?.id);
  const workerUrl = async () => `${CLOUDFLARE}/accounts/${await accountId()}/workers/scripts/${n.worker}`;
  return [
    {
      name: "Phone job",
      what: `${n.job} and ${n.cache}`,
      there: async () => existsSync(job) || existsSync(n.cache),
      remove: async () => {
        sh(["launchctl", "bootout", `gui/${process.getuid()}/${n.job}`]);
        rmSync(job, { force: true });
        rmSync(n.cache, { recursive: true, force: true });
        sh(["git", "worktree", "prune"]);
      },
    },
    {
      name: "Phones",
      what: `${n.appId} on each paired phone`,
      there: async () => true,
      remove: async () => {
        const { iphones, androids, lib } = phones();
        for (const id of iphones) {
          const r = sh(["xcrun", "devicectl", "device", "uninstall", "app", "--device", id, n.appId]);
          console.log(`Phones: iPhone ${id}: ${r.ok ? "removed" : "not removed (off the Wi-Fi, locked, or not installed)"}`);
        }
        for (const id of androids) {
          const r = sh(["bash", "-c", `${lib}; s=$(android_serial ${id}) && adb -s "$s" uninstall ${n.appId}`]);
          console.log(`Phones: Android ${id}: ${r.ok ? "removed" : "not removed (off the Wi-Fi, or not installed)"}`);
        }
      },
      confirm: false,
    },
    {
      name: "GitHub",
      what: n.github,
      there: async () => Boolean(n.github) && sh(["gh", "repo", "view", n.github]).ok,
      remove: async () => {
        const r = sh(["gh", "repo", "delete", n.github, "--yes"]);
        if (!r.ok && r.out.includes("delete_repo"))
          return `YOU: run \`gh auth refresh -h github.com -s delete_repo\`, then run it again.`;
      },
    },
    {
      name: "Cloudflare",
      what: `the Worker ${n.worker}`,
      there: async () => Boolean(n.worker) && (await http(await workerUrl(), creds.CLOUDFLARE_API_TOKEN)).status === 200,
      remove: async () => {
        await http(`${await workerUrl()}?force=true`, creds.CLOUDFLARE_API_TOKEN, "DELETE");
      },
    },
    {
      name: "Expo",
      what: `the project ${n.expoProject}`,
      there: async () =>
        Boolean(n.expoProject) && Boolean((await expoQuery(creds.EXPO_TOKEN, n.expoProject)).body?.data?.app?.byId),
      remove: async () => {
        const full = (await expoQuery(creds.EXPO_TOKEN, n.expoProject)).body.data.app.byId.fullName;
        const flags = ["--dangerously-confirm-deletion", full, "--non-interactive"];
        const r = sh(["bunx", "eas-cli@latest", "project:delete", full, ...flags], { EXPO_TOKEN: creds.EXPO_TOKEN });
        if (r.out.includes("sudo mode"))
          return `YOU: in a terminal, run \`bunx eas-cli@latest project:delete ${full}\` and type your Expo password: the token cannot.`;
      },
    },
    {
      name: "Sentry",
      what: `the project ${n.sentry}`,
      there: async () => {
        if (!n.sentry) return false;
        const r = await http(`${SENTRY}/projects/${n.sentry}/`, creds.SENTRY_AUTH_TOKEN);
        return r.status === 200 && r.body?.status !== "pending_deletion";
      },
      remove: async () => {
        await http(`${SENTRY}/projects/${n.sentry}/`, creds.SENTRY_AUTH_TOKEN, "DELETE");
      },
    },
    {
      name: "Supabase",
      what: `the project ${n.supabaseRef}`,
      there: async () =>
        Boolean(n.supabaseRef) &&
        (await http(`${SUPABASE}/projects/${n.supabaseRef}`, creds.SUPABASE_ACCESS_TOKEN)).status === 200,
      remove: async () => {
        const r = await http(`${SUPABASE}/projects/${n.supabaseRef}`, creds.SUPABASE_ACCESS_TOKEN, "DELETE");
        if (r.status === 403)
          return `YOU: delete it at https://supabase.com/dashboard/project/${n.supabaseRef}/settings/general (Delete project): the token cannot.`;
      },
    },
  ];
}

// Stops when the slug given is not the slug of this app.
function checkSlug(go, n) {
  if (go && go !== n.slug) {
    console.log(`FAILED: the slug of this app is ${n.slug}, not ${go}. Nothing deleted.`);
    process.exit(1);
  }
}

// Prints the last line and exits: 1 when a part is left, 0 when none is.
function finish(go, n, open) {
  if (!go) console.log(`To delete all of this: bun ${here}/teardown.mjs ${n.slug}`);
  else console.log(open ? `NOT DONE: ${open} part(s) left` : `OK: ${n.slug} deleted; the local folder stays`);
  process.exit(open ? 1 : 0);
}

async function main() {
  const creds = readEnv(CREDENTIALS);
  const n = names();
  const go = process.argv[2];
  checkSlug(go, n);
  let open = 0;
  for (const part of parts(n, creds)) {
    if (!(await part.there())) {
      console.log(`${part.name}: none`);
      continue;
    }
    if (!go) {
      console.log(`${part.name}: ${part.what}`);
      continue;
    }
    const you = await part.remove();
    if (you) {
      console.log(`${part.name}: ${you}`);
      open++;
    } else if (part.confirm !== false) {
      const left = await part.there();
      console.log(`${part.name}: ${left ? `FAILED: ${part.what} is still there` : `deleted ${part.what}`}`);
      if (left) open++;
    }
  }
  finish(go, n, open);
}

await main();
