import { defineConfig } from "tsup";

export default defineConfig({
    entry: ["src/index.ts"],
    format: ["esm"],
    tsconfig: "tsconfig.build.json",
    experimentalDts: true,
    clean: true,
    sourcemap: true,
    minify: true
});
