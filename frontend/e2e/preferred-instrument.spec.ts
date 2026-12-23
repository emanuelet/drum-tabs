import { expect, type Page, test } from "@playwright/test";
import { openTab, TAB_ID, waitForDemoTab } from "./helpers.ts";

// Demo tab tracks: 0 and 1 guitar, 2 bass, 3 drums
async function openWithPreference(page: Page, preferredInstrument?: string, savedTrackID?: number) {
    await page.addInitScript(({ preferredInstrument, savedTrackID, tabID }) => {
        if (preferredInstrument) localStorage.setItem("userSetting", JSON.stringify({ preferredInstrument }));
        if (savedTrackID !== undefined) localStorage.setItem(`tab-${tabID}-trackID`, String(savedTrackID));
    }, { preferredInstrument, savedTrackID, tabID: TAB_ID });
    await openTab(page);
}

async function expectTrack(page: Page, index: number) {
    await expect.poll(() => page.evaluate(() => (window as any).api.tracks.map((track: any) => track.index))).toEqual([index]);
    await expect.poll(() => page.evaluate((tabID) => localStorage.getItem(`tab-${tabID}-trackID`), TAB_ID)).toBe(String(index));
    await expect(page.locator(".at-surface svg, .at-surface canvas").first()).toBeVisible();
}

test.beforeEach(async ({ request }) => {
    await waitForDemoTab(request);
});

for (const [preference, index] of [["drums", 3], ["bass", 2], ["guitar", 0]] as const) {
    test(`opens the ${preference} track when it is preferred`, async ({ page }) => {
        await openWithPreference(page, preference);
        await expectTrack(page, index);
    });
}

test("keeps the track already picked for a tab", async ({ page }) => {
    await openWithPreference(page, "drums", 1);
    await expectTrack(page, 1);
});

test("opens the first track without a preference", async ({ page }) => {
    await openWithPreference(page);
    await expectTrack(page, 0);
});

test("saves the preference from the settings page", async ({ page }) => {
    await page.goto("/settings");
    await page.getByLabel("Preferred Instrument").selectOption("drums");
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("userSetting") ?? "{}").preferredInstrument)).toBe("drums");
    await page.reload();
    await expect(page.getByLabel("Preferred Instrument")).toHaveValue("drums");
});
