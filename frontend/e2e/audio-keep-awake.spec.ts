import { expect, type Page, test } from "@playwright/test";
import { openTab, waitForDemoTab } from "./helpers.ts";

// The keep-awake tone is the only code in the app that creates an oscillator with this gain.
async function trackSilentTones(page: Page, userAgent?: string) {
    await page.addInitScript((userAgent) => {
        if (userAgent) Object.defineProperty(navigator, "userAgent", { get: () => userAgent });
        const contexts: AudioContext[] = (window as any).__toneContexts = [];
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (...args) {
            contexts.push(this.context as AudioContext);
            return start.apply(this, args);
        };
    }, userAgent);
}

const toneStates = (page: Page) => page.evaluate(() => (window as any).__toneContexts.map((context: AudioContext) => context.state));

test.beforeEach(async ({ request }) => {
    await waitForDemoTab(request);
});

test("keeps the audio device awake on Firefox and releases it on leave", async ({ page }) => {
    await trackSilentTones(page, "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0");
    await openTab(page);
    await page.getByRole("button", { name: "Play" }).click();
    await expect.poll(() => toneStates(page)).toEqual(["running"]);

    await page.evaluate(() => {
        history.pushState({}, "", "/settings");
        dispatchEvent(new PopStateEvent("popstate"));
    });
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect.poll(() => toneStates(page)).toEqual(["closed"]);
});

test("does not open an extra audio context in other browsers", async ({ page }) => {
    await trackSilentTones(page);
    await openTab(page);
    await page.getByRole("button", { name: "Play" }).click();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    expect(await toneStates(page)).toEqual([]);
});
