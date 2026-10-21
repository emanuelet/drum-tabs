import { expect, test } from "vitest";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { fileURLToPath } from "node:url";
import * as fs from "./fs.ts";

test("the split MCP server works over stdio through Varlock without protocol output corruption", async () => {
    const directory = await fs.makeTempDir();
    const env = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined));
    const transport = new StdioClientTransport({
        command: process.execPath,
        args: [
            fileURLToPath(new URL("../bin/cli.js", import.meta.resolve("varlock"))),
            "run", "--no-redact-stdout", "--inject", "vars", "--",
            process.execPath, "--import", "tsx", "backend/mcp.ts",
        ],
        cwd: fileURLToPath(new URL("..", import.meta.url)),
        env: { ...env, DATA_DIR: directory },
        stderr: "pipe",
    });
    const client = new Client({ name: "stdio-migration-test", version: "1.0.0" });
    try {
        await client.connect(transport);
        expect((await client.listTools()).tools.map((tool) => tool.name)).toContain("tabs_create");
        const created = await client.callTool({
            name: "tabs_create",
            arguments: { filename: "test.gp", contentBase64: "AQID", title: "SQLite tab", artist: "Test" },
        });
        expect(created.isError).not.toBe(true);
    } finally {
        await client.close();
        await fs.remove(directory, { recursive: true });
    }
});
