import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { lessonsPlugin } from "./src/content/plugin.ts";

// One self-contained dist/index.html that opens from file:// (ADR-0001).
// lessonsPlugin compiles content/lessons/*.md into `virtual:lessons` (spec 5).
const unbundled = fileURLToPath(new URL("./src/mermaid-unbundled.ts", import.meta.url));

export default defineConfig({
  plugins: [lessonsPlugin(), react(), tailwindcss(), viteSingleFile()],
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
});
