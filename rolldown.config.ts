import { defineConfig } from "rolldown";

export default defineConfig({
  input: "./src/bin/lifi.ts",
  platform: "node",
  // Bundle and tree-shake dependencies so Node doesn't traverse the SDKs on every invocation.
  output: { dir: "dist", format: "esm", cleanDir: true, minify: true },
});
