import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        include: ["backend/**/*_test.ts", "test/**/*_test.ts", "cloud/**/*.test.ts"],
        fileParallelism: false,
        testTimeout: 30_000,
        hookTimeout: 30_000,
    },
});
