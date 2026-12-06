import { test as setup, type Page } from "@playwright/test";

import { appUnderTest, type AppName } from "./apps";

/**
 * Signs in once and saves the browser state that the other projects start
 * from. Each run signs in: a run starts on a new database, and Playwright
 * empties the folder of the saved state before each run (Playwright docs,
 * "Authentication").
 */

const app = appUnderTest();

/**
 * Who signs in to each app, through the real sign-in screens: the repo
 * writes one function per app (the seeded account, its password, the code
 * or the link from `inbox.ts`). An app with no sign-in yet has an empty one.
 */
const SIGN_IN: Record<AppName, (page: Page) => Promise<void>> = {
  web: async () => {},
};

setup(`sign in to ${app.name}`, async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await SIGN_IN[app.name](page);
  // An app with no sign-in yet still needs the file: the projects read it.
  await context.storageState({ path: app.statePath });
  await context.close();
});
