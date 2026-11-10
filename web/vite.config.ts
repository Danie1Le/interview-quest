import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { lessonsPlugin } from "./src/content/plugin.ts";

// One self-contained dist/index.html that opens from file:// (ADR-0001).
// lessonsPlugin compiles content/lessons/*.md into `virtual:lessons` (spec 5).
export default defineConfig({
  plugins: [lessonsPlugin(), react(), tailwindcss(), viteSingleFile()],
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
  },
});
