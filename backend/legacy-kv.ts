import type { DatabaseSync } from "node:sqlite";
import { deserialize } from "node:v8";

export interface LegacyEntry {
    key: (string | number)[];
    value: unknown;
}

// Read only the key types used by this app in the old FoundationDB tuple codec.
// The original KV tables are retained as a backup; no Deno runtime/client is needed.
function decodeKey(bytes: Uint8Array): (string | number)[] {
    const key: (string | number)[] = [];
    for (let index = 0; index < bytes.length;) {
        const type = bytes[index++];
        if (type === 2) {
            const text: number[] = [];
            let terminated = false;
            while (index < bytes.length) {
                const byte = bytes[index++];
                if (byte === 0 && bytes[index] === 255) index++;
                else if (byte === 0) { terminated = true; break; }
                text.push(byte);
            }
            if (!terminated) throw new Error("Truncated legacy KV string key");
            key.push(new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(text)));
            if (key.length === 1 && !["counter", "user_setting", "tab", "audio", "youtube"].includes(key[0] as string)) return [];
        } else if (type === 33 && index + 8 <= bytes.length) {
            const encoded = Buffer.from(bytes.subarray(index, index + 8));
            const negative = encoded[0] < 128;
            if (negative) for (let i = 0; i < 8; i++) encoded[i] ^= 255;
            const number = -encoded.readDoubleBE();
            key.push(negative ? -number : number);
            index += 8;
        } else {
            throw new Error(`Unsupported legacy KV key type ${type}`);
        }
    }
    return key;
}

export function readLegacyEntries(db: DatabaseSync): LegacyEntry[] {
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'kv'").get()) return [];
    const rows = db.prepare("SELECT k, v, v_encoding FROM kv WHERE expiration_ms = -1 OR expiration_ms > ?").all(Date.now());
    const entries: LegacyEntry[] = [];
    for (const row of rows) {
        const key = decodeKey(row.k as Uint8Array);
        if (key.length === 0) continue;
        const bytes = Buffer.from(row.v as Uint8Array);
        let value: unknown;
        if (row.v_encoding === 1) value = deserialize(bytes);
        else if (row.v_encoding === 2 && bytes.length === 8) value = bytes.readBigUInt64LE();
        else throw new Error(`Unsupported legacy KV value encoding for ${JSON.stringify(key)}`);
        entries.push({ key, value });
    }
    return entries;
}
