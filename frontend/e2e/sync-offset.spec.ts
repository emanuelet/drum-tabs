import { expect, test } from "@playwright/test";
import { AUDIO_FILENAME, openTab, TAB_ID, waitForDemoTab } from "./helpers.ts";

test.beforeEach(async ({ page, request }) => {
    await waitForDemoTab(request);
    await page.route("**/api/auth/get-session", async (route) => {
        await route.fulfill({ json: { session: { id: "sync-offset-session" }, user: { id: "sync-offset-user" } } });
    });
    await page.route(`**/api/tab/${TAB_ID}`, async (route) => {
        const response = await route.fetch();
        const body = await response.json();
        const audio = body.audioList.find((item: { filename: string }) => item.filename === AUDIO_FILENAME);
        audio.syncMethod = "simple";
        audio.simpleSync = 1250;
        audio.advancedSync = "";
        await route.fulfill({ response, json: body });
    });
});

test("shows the simple-sync offset by default with older saved preferences", async ({ page }) => {
    await page.addInitScript(() => {
        localStorage.setItem("userSetting", JSON.stringify({ scoreStyle: "tab", scale: 1 }));
    });
    await openTab(page, `audio-${AUDIO_FILENAME}`);
    await expect(page.getByLabel("Sync Offset:", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Sync Offset:", { exact: true })).toHaveValue("1.25");
});

test("persists the visibility preference and restores the unchanged offset when re-enabled", async ({ page }) => {
    await page.goto("/settings");
    const control = page.getByRole("group", { name: "Show Sync Offset in Tab View", exact: true });
    await expect(control.getByRole("radio", { name: "Yes", exact: true })).toBeChecked();
    await control.getByText("No", { exact: true }).click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("userSetting") ?? "{}").showSyncOffset)).toBe(false);
    await page.reload();
    await expect(control.getByRole("radio", { name: "No", exact: true })).toBeChecked();
    await openTab(page, `audio-${AUDIO_FILENAME}`);
    await expect(page.locator(".sync-offset")).toHaveCount(0);

    await page.goto("/settings");
    await control.getByText("Yes", { exact: true }).click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("userSetting") ?? "{}").showSyncOffset)).toBe(true);
    await openTab(page, `audio-${AUDIO_FILENAME}`);
    await expect(page.getByLabel("Sync Offset:", { exact: true })).toHaveValue("1.25");
});
