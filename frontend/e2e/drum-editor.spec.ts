// deno-lint-ignore-file no-explicit-any no-window
import { expect, test } from "@playwright/test";

test("opens the drum editor when a rendered beat is clicked", async ({ page }) => {
    await page.route("**/api/auth/get-session", async (route) => {
        await route.fulfill({ json: { user: { id: "teacher" }, session: { id: "session" } } });
    });
    await page.route("**/api/me", async (route) => {
        await route.fulfill({ json: { ok: true, user: { id: "teacher", role: "teacher" } } });
    });
    await page.route("**/api/tab/2/edit-session", async (route) => {
        if (route.request().method() === "POST") await route.fulfill({ json: { ok: true, editToken: "test-draft" } });
        else await route.fulfill({ json: { ok: true } });
    });

    await page.goto("/tab/2");
    await page.waitForFunction(() => (window as any).api?.score?.masterBars?.length > 0);
    await page.getByRole("button", { name: "Edit drums" }).click();
    await page.waitForTimeout(100);

    const clickPoint = await page.evaluate(() => {
        const api = (window as any).api;
        const beat = api.score.tracks.find((track: any) => track.isPercussion).staves[0].bars[0].voices[0].beats[0];
        const bounds = api.renderer.boundsLookup.findBeat(beat);
        const rect = api.canvasElement.element.getBoundingClientRect();
        return { x: rect.left + bounds.realBounds.x + bounds.realBounds.w / 2, y: rect.top + bounds.realBounds.y + bounds.realBounds.h / 2 };
    });

    await page.mouse.click(clickPoint.x, clickPoint.y);
    await expect(page.getByRole("complementary", { name: "Drum beat editor" })).toBeVisible();
});
