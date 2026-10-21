import type { DatabaseSync } from "node:sqlite";
import { readLegacyEntries } from "./legacy-kv.ts";

export class LocalStore {
    constructor(private db: DatabaseSync, private now: () => number = Date.now) {
        db.exec(`
            CREATE TABLE IF NOT EXISTS local_counter (name TEXT PRIMARY KEY, value INTEGER NOT NULL CHECK (value >= 0 AND value <= 9007199254740991));
            CREATE TABLE IF NOT EXISTS local_user_setting (user_id TEXT PRIMARY KEY, value TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS local_temp_token (token TEXT PRIMARY KEY, tab_id TEXT NOT NULL, expires_at INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS local_temp_token_expiry ON local_temp_token(expires_at);
            CREATE TABLE IF NOT EXISTS local_migration (name TEXT PRIMARY KEY);
        `);
        if (!db.prepare("SELECT 1 FROM local_migration WHERE name = 'legacy_kv_settings'").get()) {
            const entries = readLegacyEntries(db);
            db.exec("BEGIN IMMEDIATE");
            try {
                for (const { key, value } of entries) {
                    if (key.length === 2 && key[0] === "counter" && key[1] === "tab_id") {
                        if (typeof value !== "bigint" || value < 0n || value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Invalid legacy tab counter");
                        db.prepare("INSERT INTO local_counter (name, value) VALUES ('tab_id', ?) ON CONFLICT(name) DO UPDATE SET value = MAX(value, excluded.value)").run(value);
                    } else if (key.length === 2 && key[0] === "user_setting" && typeof key[1] === "string") {
                        db.prepare("INSERT OR IGNORE INTO local_user_setting (user_id, value) VALUES (?, ?)").run(key[1], JSON.stringify(value));
                    }
                }
                db.prepare("INSERT OR IGNORE INTO local_migration (name) VALUES ('legacy_kv_settings')").run();
                db.exec("COMMIT");
            } catch (error) {
                db.exec("ROLLBACK");
                throw error;
            }
        }
    }

    nextTabID(): number {
        const row = this.db.prepare("INSERT INTO local_counter (name, value) VALUES ('tab_id', 1) ON CONFLICT(name) DO UPDATE SET value = value + 1 RETURNING value").get();
        return row!.value as number;
    }

    getUserSetting(userId: string): unknown {
        const row = this.db.prepare("SELECT value FROM local_user_setting WHERE user_id = ?").get(userId);
        return row ? JSON.parse(row.value as string) : undefined;
    }

    setUserSetting(userId: string, value: unknown): void {
        this.db.prepare("INSERT INTO local_user_setting (user_id, value) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET value = excluded.value").run(userId, JSON.stringify(value));
    }

    createTempToken(token: string, tabId: string, ttlMilliseconds = 20_000): void {
        const now = this.now();
        this.db.prepare("DELETE FROM local_temp_token WHERE expires_at <= ?").run(now);
        this.db.prepare("INSERT INTO local_temp_token (token, tab_id, expires_at) VALUES (?, ?, ?)").run(token, tabId, now + ttlMilliseconds);
    }

    consumeTempToken(token: string, tabId: string): boolean {
        return !!this.db.prepare("DELETE FROM local_temp_token WHERE token = ? AND tab_id = ? AND expires_at > ? RETURNING token").get(token, tabId, this.now());
    }
}
