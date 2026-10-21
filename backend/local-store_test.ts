import { expect, test } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { LocalStore } from "./local-store.ts";
import * as fs from "./fs.ts";
import { join } from "node:path";

test("SQLite counters and per-user settings persist across connections", async () => {
    const directory = await fs.makeTempDir();
    const filename = join(directory, "store.db");
    const first = new DatabaseSync(filename);
    const second = new DatabaseSync(filename);
    try {
        const a = new LocalStore(first);
        const b = new LocalStore(second);
        expect(a.nextTabID()).toBe(1);
        expect(b.nextTabID()).toBe(2);
        a.setUserSetting("user", { volume: 75, tracks: [true, false] });
        expect(b.getUserSetting("user")).toEqual({ volume: 75, tracks: [true, false] });
        expect(b.getUserSetting("other")).toBeUndefined();
    } finally {
        first.close();
        second.close();
    }
    const reopened = new DatabaseSync(filename);
    try {
        const store = new LocalStore(reopened);
        expect(store.nextTabID()).toBe(3);
        expect(store.getUserSetting("user")).toEqual({ volume: 75, tracks: [true, false] });
    } finally {
        reopened.close();
        await fs.remove(directory, { recursive: true });
    }
});

test("temporary tokens are tab-bound, single-use, and expire after twenty seconds", () => {
    const db = new DatabaseSync(":memory:");
    let now = 1000;
    try {
        const store = new LocalStore(db, () => now);
        store.createTempToken("one-use", "tab-1");
        expect(store.consumeTempToken("one-use", "tab-2")).toBe(false);
        expect(store.consumeTempToken("one-use", "tab-1")).toBe(true);
        expect(store.consumeTempToken("one-use", "tab-1")).toBe(false);
        store.createTempToken("expires", "tab-1");
        now += 19_999;
        expect(store.consumeTempToken("expires", "tab-2")).toBe(false);
        now++;
        expect(store.consumeTempToken("expires", "tab-1")).toBe(false);
        store.createTempToken("fresh", "tab-1");
        expect(db.prepare("SELECT COUNT(*) AS count FROM local_temp_token").get()!.count).toBe(1);
    } finally {
        db.close();
    }
});
