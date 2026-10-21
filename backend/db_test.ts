import { afterAll, expect, test } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { serialize } from "node:v8";
import * as fs from "./fs.ts";
import { join } from "node:path";
import { LocalStore } from "./local-store.ts";

const dataDir = await fs.makeTempDir();
process.env.DATA_DIR = dataDir;
await fs.copyFile(new URL("../extra/config-template.db", import.meta.url), join(dataDir, "config.db"));
await fs.ensureDir(join(dataDir, "tabs", "7"));
await fs.writeFile(join(dataDir, "tabs", "7", "tab.gp"), new Uint8Array([1, 2, 3]));

// Golden key bytes from the old Deno KV SQLite format (string tuples and numeric id 7).
// Values use V8 serialization or little-endian u64, as in existing installations.
const legacy = new DatabaseSync(join(dataDir, "config.db"));
legacy.exec("CREATE TABLE kv (k BLOB PRIMARY KEY, v BLOB NOT NULL, v_encoding INTEGER NOT NULL, version INTEGER NOT NULL, expiration_ms INTEGER NOT NULL DEFAULT -1) WITHOUT ROWID");
const insert = legacy.prepare("INSERT INTO kv (k, v, v_encoding, version) VALUES (?, ?, ?, 1)");
insert.run(Buffer.from("02636f756e74657200027461625f696400", "hex"), Buffer.from("2900000000000000", "hex"), 2);
insert.run(Buffer.from("027461620021c01c000000000000", "hex"), serialize({ title: "Existing tab", filename: "tab.gp", fav: true }), 1);
insert.run(Buffer.from("02796f75747562650021c01c00000000000002766964656f00", "hex"), serialize({ videoID: "video", simpleSync: 250 }), 1);
insert.run(Buffer.from("02617564696f0021c01c0000000000000267756964652e6d703300", "hex"), serialize({ filename: "guide.mp3", simpleSync: 500 }), 1);
insert.run(Buffer.from("02757365725f73657474696e6700027573657200", "hex"), serialize({ theme: "dark" }), 1);
legacy.close();

const { db, localStore, getNextTabID, migrate, isInitDB } = await import("./db.ts");

test("imports an existing KV library into SQLite without resetting counters or settings", async () => {
    expect(isInitDB()).toBe(false);
    expect(localStore.getUserSetting("user")).toEqual({ theme: "dark" });
    await migrate();
    const config = JSON.parse(await fs.readTextFile(join(dataDir, "tabs", "7", "config.json")));
    expect(config.tab).toMatchObject({ id: "7", title: "Existing tab", fav: true });
    expect(config.youtube[0]).toMatchObject({ videoID: "video", simpleSync: 250 });
    expect(config.audio[0]).toMatchObject({ filename: "guide.mp3", simpleSync: 500 });
    expect(await getNextTabID()).toBe(42);
    localStore.setUserSetting("user", { theme: "light" });
    const reopenedStore = new LocalStore(db);
    expect(reopenedStore.getUserSetting("user")).toEqual({ theme: "light" });
    expect(reopenedStore.nextTabID()).toBe(43);
    await migrate();
    expect(await fs.readFile(join(dataDir, "tabs", "7", "tab.gp"))).toEqual(new Uint8Array([1, 2, 3]));
    expect(db.prepare("SELECT COUNT(*) AS count FROM kv").get()!.count).toBe(5);
});

afterAll(async () => {
    db.close();
    await fs.remove(dataDir, { recursive: true });
});
