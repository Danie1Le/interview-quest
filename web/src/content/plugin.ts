// Vite plugin: compiles content/lessons/*.md into the virtual module
// `virtual:lessons` at build time, so the app needs no fetch and the parsers
// (yaml, marked) never reach the bundle. Errors from the 5.4 rules fail the
// build; warnings and the Mermaid parse check are reported by `npm run lint:lessons`.

import path from "node:path";
import type { Plugin } from "vite";
import { formatReport, loadLessons } from "./load.ts";

const VIRTUAL_ID = "virtual:lessons";
const RESOLVED_ID = "\0" + VIRTUAL_ID;

export function lessonsPlugin(options: { contentDir?: string } = {}): Plugin {
  let contentDir = "";
  return {
    name: "interview-quest-lessons",
    configResolved(config) {
      contentDir = options.contentDir ?? path.resolve(config.root, "../content");
    },
    buildStart() {
      // Fail the build on lint errors even when nothing imports virtual:lessons.
      const r = loadLessons(contentDir);
      const errors = r.diagnostics.filter((d) => d.level === "error");
      if (errors.length > 0) this.error(`Lesson lint failed:\n${formatReport({ ...r, diagnostics: errors })}`);
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const r = loadLessons(contentDir);
      this.addWatchFile(path.join(contentDir, "roadmap.json"));
      const errors = r.diagnostics.filter((d) => d.level === "error");
      if (errors.length > 0) this.error(`Lesson lint failed:\n${formatReport({ ...r, diagnostics: errors })}`);
      return `export default ${JSON.stringify(r.lessons)};`;
    },
    configureServer(server) {
      // Rebuild the module and reload the page when any Lesson, diagram or the roadmap changes.
      server.watcher.add(contentDir);
      const onChange = (file: string) => {
        if (!path.resolve(file).startsWith(path.resolve(contentDir) + path.sep)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", onChange);
      server.watcher.on("change", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}
