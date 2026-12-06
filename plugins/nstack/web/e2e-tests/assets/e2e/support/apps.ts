import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The app one run draws: its port, its design width and where the run keeps
 * its files. `APP` picks it (the first row when unset).
 *
 * The ports are not the dev ports (3000 and up): a run starts its own
 * server from a new build and never reads a server that was already there.
 */

// One row per app: `web-scaffold-repo` writes them. The ports start at 3100.
const APPS = {
  web: { port: 3100, width: 1440, height: 900, home: "/" },
} as const;

export type AppName = keyof typeof APPS;

/**
 * The apps a flows run starts beside the app under test. A flow that starts
 * in one app and crosses a second one (a person of the second app answers a
 * step of the first) is in the folder of the first app, and names the second
 * app here.
 */
const PEERS: Record<AppName, readonly AppName[]> = {
  web: [],
};

/**
 * The parts of an app that keep the developer's look and are on each of its
 * pages: a shell. The design check leaves out each text inside them, on the
 * built page (`built`) and on the design (`design`), so a page in the shell
 * is compared in its own part. This is the `mask` of a Playwright
 * screenshot, for a check that reads values and not pixels. A selector,
 * never a text or a value. An app with no kept part has two empty lists.
 */
const KEPT: Record<AppName, { built: string[]; design: string[] }> = {
  web: { built: [], design: [] },
};

const packageDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/** The repo root, where the build command runs. */
export const repoRoot = path.resolve(packageDir, "../..");

/**
 * The CSS file that each app loads: Tailwind and the theme of the apps. The
 * design check asks Tailwind what each stock class gives with this theme.
 */
export const themeCss = path.join(
  repoRoot,
  "packages/ui/src/styles/globals.css",
);

/** Where a run writes: screenshots, the report and the server log. */
export const outputDir = path.join(packageDir, ".output");

/**
 * The Playwright output folder of a run: its traces and the saved sign-ins.
 * Playwright empties it before each run (Playwright docs, "Authentication":
 * the browser state under the output folder "is automatically cleaned up
 * before every test run").
 */
export const resultsDir = path.join(outputDir, "results");

/**
 * The main checkout of the repo. A worktree of the repo has its own
 * `.output`, and the test database server and the file store are one for
 * the machine: they are in the main checkout.
 */
function mainCheckoutOf(): string {
  try {
    const gitDir = execFileSync(
      "git",
      ["rev-parse", "--path-format=absolute", "--git-common-dir"],
      { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
    const main = path.dirname(gitDir);
    const sameSuite = path.join(main, path.relative(repoRoot, packageDir));
    return existsSync(sameSuite) ? main : repoRoot;
  } catch {
    return repoRoot;
  }
}

const mainCheckout = mainCheckoutOf();

/**
 * The files that each checkout of the repo uses: the data folder of the test
 * database server and of the file store. They are in the main checkout.
 */
export const sharedOutputDir = path.join(
  mainCheckout,
  path.relative(repoRoot, packageDir),
  ".output",
);

/** `83-add-exporter` as `83_add_exporter`: a part of a database name. */
export function checkoutKeyOf(folder: string): string {
  return path
    .basename(folder)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .slice(0, 40);
}

/**
 * What names the test databases of this checkout: empty for the main
 * checkout, the folder name for a worktree. Two builders work in two
 * worktrees at the same time, each on a schema of its own, so a worktree has
 * its own test databases.
 */
export const checkoutKey =
  mainCheckout === repoRoot ? "" : checkoutKeyOf(repoRoot);

/**
 * Where a run saves each sign-in: in the folder that Playwright empties
 * before each run. A run starts on a new database (`test-database.ts`), so a
 * sign-in of an older run opens nothing: each run signs in again.
 */
export const stateDir = path.join(resultsDir, "state");

/**
 * The browser state of a person who is signed out. The flows start signed
 * in: `test.use({ storageState: signedOut })` starts a file signed out, and
 * `browser.newContext({ storageState: signedOut })` opens a second person's
 * browser.
 */
export const signedOut = { cookies: [], origins: [] };

function isAppName(name: string): name is AppName {
  return name in APPS;
}

export function appUnderTest() {
  const name = process.env.APP ?? Object.keys(APPS)[0] ?? "";
  if (!isAppName(name)) {
    throw new Error(
      `APP is "${name}". Use one of: ${Object.keys(APPS).join(", ")}.`,
    );
  }
  return appOf(name, Number(process.env.WIDTH ?? APPS[name].width));
}

/**
 * The apps one run starts: the app under test first, then, in a flows run,
 * its peers. Each app has its own port, build, server log and session.
 */
export function appsOfRun() {
  const app = appUnderTest();
  const peers = process.env.RUN === "flows" ? PEERS[app.name] : [];
  return [app, ...peers.map((name) => appOf(name))];
}

/**
 * The kept parts of the app that serves the page at `url`. A flow of one app
 * can open a page of a second app, so the address of the page picks the app,
 * not `APP`.
 */
export function keptOf(url: string): { built: string[]; design: string[] } {
  const port = Number(new URL(url).port);
  for (const [name, app] of Object.entries(APPS)) {
    if (app.port === port && isAppName(name)) return KEPT[name];
  }
  return { built: [], design: [] };
}

/** The port, the window and the files of the app `name`. */
export function appOf(name: AppName, width: number = APPS[name].width) {
  const app = APPS[name];
  return {
    name,
    port: app.port,
    url: `http://localhost:${app.port}`,
    viewport: { width, height: app.height },
    /** The page a signed-in person lands on; a signed-out visit leaves it. */
    home: app.home,
    /** The signed-in browser state the `session` project saves. */
    statePath: path.join(stateDir, `${name}.json`),
    /** Where `next build` writes the app. */
    buildDir: path.join(repoRoot, "apps", name, ".next"),
    /** Everything the server printed, the emails of the console sender among it. */
    serverLogPath: path.join(outputDir, `server-${name}.log`),
    screensDir: path.join(outputDir, "screens", name),
    /** The page the developer opens after a run: `RUN` is `screens` or `flows`. */
    reportDir: path.join(
      outputDir,
      "report",
      `${name}-${process.env.RUN ?? "run"}`,
    ),
  };
}
