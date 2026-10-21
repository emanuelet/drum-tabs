import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { alphaTab } from "@coderline/alphatab-vite";
import viteCompression from "vite-plugin-compression";
import { visualizer } from "rollup-plugin-visualizer";

import { readFile } from "node:fs/promises";

const viteCompressionFilter = /\.(js|mjs|json|css|html|svg)$/i;

const { version: appVersion } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));

// https://vite.dev/config/
export default defineConfig({
    define: {
        appVersion: JSON.stringify(appVersion),
    },
    build: {
        outDir: "../dist",
        emptyOutDir: true,
    },
    css: {
        preprocessorOptions: {
            scss: {
                quietDeps: true,
            },
        },
    },
    plugins: [
        vue(),
        alphaTab(),
        viteCompression({
            algorithm: "gzip",
            filter: viteCompressionFilter,
            // Cloudflare's SPA fallback serves the uncompressed index.html.
            deleteOriginFile: false,
        }),
        visualizer({
            filename: "../data/stats.html",
        }),
    ],

    server: {
        host: "0.0.0.0",
        fs: {
            // Allow shared source and workspace dependencies outside frontend/.
            allow: [".."],
        },
    },
});
