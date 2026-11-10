import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// One self-contained dist/index.html that opens from file:// (ADR-0001).
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
  },
});
