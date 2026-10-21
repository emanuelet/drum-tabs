// Node-backed filesystem helpers shared by the local server and its tests.
import * as fs from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export { copyFile, mkdir, rename, stat, writeFile } from "node:fs/promises";
export { existsSync };

export async function exists(path: string | URL) {
    try {
        await fs.access(path);
        return true;
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
        throw error;
    }
}

export async function ensureDir(path: string) {
    await fs.mkdir(path, { recursive: true });
}

export async function readTextFile(path: string | URL) {
    return await fs.readFile(path, "utf8");
}

export async function readFile(path: string | URL) {
    return new Uint8Array(await fs.readFile(path));
}

export async function writeTextFile(path: string | URL, data: string) {
    await fs.writeFile(path, data, "utf8");
}

export async function* readDir(path: string) {
    for (const entry of await fs.readdir(path, { withFileTypes: true })) {
        yield { name: entry.name, isFile: entry.isFile(), isDirectory: entry.isDirectory() };
    }
}

export async function remove(path: string, options: { recursive?: boolean } = {}) {
    if (!options.recursive && (await fs.lstat(path)).isDirectory()) {
        await fs.rmdir(path);
    } else {
        await fs.rm(path, options);
    }
}

export async function makeTempDir(options: { prefix?: string } = {}) {
    return await fs.mkdtemp(join(tmpdir(), options.prefix ?? "drum-tabs-"));
}

export async function emptyDir(path: string) {
    for (const entry of await fs.readdir(path)) {
        await fs.rm(join(path, entry), { recursive: true, force: true });
    }
}
