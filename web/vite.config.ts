import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { lessonsPlugin } from "./src/content/plugin.ts";

// One self-contained dist/index.html that opens from file:// (ADR-0001).
// `--mode pages` (the hosted site) builds normal multi-file output instead, with
// relative asset paths, because link scrapers stop reading a page at ~3 MB.
// lessonsPlugin compiles content/lessons/*.md into `virtual:lessons` (spec 5).
const unbundled = fileURLToPath(new URL("./src/mermaid-unbundled.ts", import.meta.url));

export default defineConfig(({ mode }) => ({
  base: mode === "pages" ? "./" : "/",
  // The app, the Office scene (three) and Mermaid's parser chunk are each ~550-630 kB.
  build: { chunkSizeWarningLimit: 700 },
  plugins: [lessonsPlugin(), react(), tailwindcss(), mode !== "pages" && viteSingleFile()],
  // Mermaid libraries for features the Lessons don't use; see src/mermaid-unbundled.ts.
  resolve: {
    alias: [
      { find: /^elkjs\/lib\/elk\.bundled\.js$/, replacement: unbundled },
      { find: /^cytoscape(-fcose|-cose-bilkent)?$/, replacement: unbundled },
      { find: /^katex$/, replacement: unbundled },
    ],
  },
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
  },
}));
