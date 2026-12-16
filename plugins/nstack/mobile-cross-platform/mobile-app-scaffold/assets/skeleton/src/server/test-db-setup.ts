import { readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { TestProject } from "vitest/node";

// Once per run: a PGlite with every migration of drizzle/, saved to a file of this run.
// Starting PGlite is the slow part; each test loads this file instead (test-db.ts).
export default async function setup(project: TestProject) {
  await removeFilesOfStoppedRuns();
  const client = await PGlite.create();
  await migrate(drizzle({ client }), { migrationsFolder: "drizzle" });
  const file = join(tmpdir(), `test-db-${process.pid}.tar`);
  await writeFile(file, await (await client.dumpDataDir("none")).bytes());
  await client.close();
  project.provide("migratedDb", file);
  return () => rm(file);
}

// A run that was killed never deletes its file: delete each file whose process has stopped.
async function removeFilesOfStoppedRuns() {
  for (const name of await readdir(tmpdir())) {
    const pid = Number(/^test-db-(\d+)\.tar$/.exec(name)?.[1]);
    if (pid && !isRunning(pid)) await rm(join(tmpdir(), name), { force: true });
  }
}

function isRunning(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: the process runs, as another user.
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

declare module "vitest" {
  export interface ProvidedContext {
    migratedDb: string;
  }
}
