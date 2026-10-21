import * as fs from "./fs.ts";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import childProcess from "node:child_process";
import { supportedAudioFormatList } from "./common.ts";

const packageJSON = JSON.parse(await fs.readTextFile(path.join(getSourceDir(), "package.json")));
export const isDemoMode = process.env.MYTABS_DEMO_MODE === "true";
export const appVersion: string = packageJSON.version;

export const host = process.env.MYTABS_HOST;
export const port = process.env.MYTABS_PORT ? parseInt(process.env.MYTABS_PORT) : 47777;

export async function getDataDir() {
    let dataDir = process.env.DATA_DIR || "./data";
    await fs.ensureDir(dataDir);
    return dataDir;
}

export const dataDir = await getDataDir();

export async function getTabDir() {
    let dir = path.join(dataDir, "tabs");
    await fs.ensureDir(dir);
    return dir;
}

export const tabDir = await getTabDir();

export function isDev() {
    return process.env.NODE_ENV === "development";
}

export const devOriginList = [
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
    "http://127.0.0.1:5175",
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
];

export function getFrontendDir(): string {
    return path.join(getSourceDir(), "./dist");
}

export function getSourceDir(): string {
    return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
}

/**
 * For cmd.exe's start command, escape the string
 * @param str
 */
export function escapeString(str: string) {
    return `"${str.replace(/"/g, '""')}"`;
}

export function start(path: string) {
    if (process.platform === "win32") {
        const escapedPath = escapeString(path);
        childProcess.exec(`start "" ${escapedPath}`);
    }
}

/**
 * Check if filename has supported audio format, throw error if not
 */
export function checkAudioFormat(filename: string): void {
    const ext = path.extname(filename).slice(1).toLowerCase();
    if (!supportedAudioFormatList.includes(ext)) {
        throw new Error("Unsupported audio format");
    }
}

export function checkFilename(filename: string): void {
    // No path traversal
    if (filename.includes("..") || filename.includes("/") || filename.includes("\\") || filename.trim() === "") {
        throw new Error("Invalid filename");
    }
}
