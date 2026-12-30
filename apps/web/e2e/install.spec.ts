import { expect } from "@playwright/test";
import { mine, test } from "./booth";

test("Chromium can install the booth as an app", async ({ playwright }, testInfo) => {
  // Chromium never installs from the private window that tests normally get.
  const context = await playwright.chromium.launchPersistentContext(
    testInfo.outputPath("profile"),
    {
      channel: "chromium",
    },
  );
  const page = await context.newPage();
  await page.goto(mine().web);
  const browser = await context.newCDPSession(page);
  const { url, errors } = await browser.send("Page.getAppManifest");
  expect(new URL(url).pathname).toBe("/manifest.webmanifest");
  expect(errors).toEqual([]);
  const { installabilityErrors } = await browser.send("Page.getInstallabilityErrors");
  expect(installabilityErrors).toEqual([]);
  await context.close();
});
