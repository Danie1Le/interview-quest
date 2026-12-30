import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { formatReport, loadLessons, readRoadmap, type LoadResult, type SourceFile } from "../src/content/load";
import { lintLessons, lintSources } from "../src/content/lint";
import { lessonsPlugin } from "../src/content/plugin";
import { lessons, lessonById } from "../src/content/lessons";
import { splitDiagrams } from "../src/content/types";

const here = path.dirname(fileURLToPath(import.meta.url));
const contentDir = path.resolve(here, "../../content");
const fixturesDir = path.join(here, "fixtures/lessons");
const roadmap = readRoadmap(path.join(contentDir, "roadmap.json"));

const LB = "08-load-balancers.md";
const fixture = (name: string) => fs.readFileSync(path.join(fixturesDir, name), "utf8").replace(/\r\n?/g, "\n");

function lint(...files: SourceFile[]): Promise<LoadResult> {
  return lintSources(files, { roadmap, lessonsDir: fixturesDir });
}
type Edit = [from: string | RegExp, to: string];
/** valid-concept.md with each edit applied; throws if an edit misses, so a later change to the base can't make a case a silent no-op. */
const variant = (...edits: Edit[]) =>
  edits.reduce((t, [from, to]) => {
    if (!(typeof from === "string" ? t.includes(from) : from.test(t))) throw new Error(`variant edit misses: ${from}`);
    return t.replace(from, to);
  }, fixture("valid-concept.md"));
const NO_PICTURE: Edit[] = [["## Picture it\n\n", ""]];
const lintFixture = (name: string, as = LB) => lint({ name: as, text: fixture(name) });

// Cold jsdom + Mermaid import can take >10 s under parallel load; pay it once, outside any test.
beforeAll(() => lintFixture("valid-concept.md"), 60_000);
// Backstop for the Mermaid-dependent tests in this file.
vi.setConfig({ testTimeout: 20_000 });

const errors = (r: LoadResult) => r.diagnostics.filter((d) => d.level === "error").map((d) => d.message);
const warnings = (r: LoadResult) => r.diagnostics.filter((d) => d.level === "warning").map((d) => d.message);

describe("content/lessons (the real files)", () => {
  it("lints with no errors", async () => {
    const r = await lintLessons(contentDir);
    expect(errors(r), formatReport(r)).toEqual([]);
    expect(formatReport(r)).toMatch(new RegExp(`^${r.written} of 31 Lessons written\\.`, "m"));
  }, 120_000); // mermaid.parse per real Lesson; grows with content

  it("is what the app imports through virtual:lessons", () => {
    expect(lessons).toEqual(loadLessons(contentDir).lessons);
    expect(lessonById("no-such-lesson")).toBeUndefined();
  });
});

describe("valid fixtures", () => {
  it("5.5 sample: no diagnostics, typed Lesson with sections split by kind", async () => {
    const r = await lintFixture("valid-concept.md");
    expect(r.diagnostics).toEqual([]);
    expect(r.written).toBe(1);
    const [l] = r.lessons;
    expect(l).toMatchObject({ id: "load-balancers", stage: 2, order: 8, kind: "concept", title: "Load balancers", minutes: 30 });
    expect(l.primer).toHaveLength(4);
    expect(l.links).toEqual([
      { label: "NGINX HTTP load balancing", url: "https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/" },
    ]);
    expect(l.recall.map((q) => q.id)).toEqual(["two-jobs", "l4-vs-l7", "lb-spof", "algorithms"]);
    expect(l.recall[0].q).toBe("What two jobs does a load balancer do?");
    expect(l.interview.points).toHaveLength(5);
    expect(l.sections.map((s) => s.key)).toEqual(["idea", "picture", "tradeoffs"]);

    const [idea, picture, tradeoffs] = l.sections;
    expect(idea.html).toMatch(/^<p>A load balancer sits in front/);
    expect(picture.diagrams).toHaveLength(1);
    expect(picture.diagrams[0]).toMatchObject({
      type: "mermaid",
      alt: expect.stringMatching(/^Three clients send requests/),
    });
    expect(picture.html).toBe("<!--diagram:0-->");
    expect(splitDiagrams(picture.html)).toEqual([0]);
    expect(tradeoffs.useWhen).toEqual([
      "Traffic is too much for one server.",
      "You need no single point of failure in the app tier.",
      "You want rolling deploys: drain one server at a time.",
    ]);
    expect(tradeoffs.avoidWhen).toHaveLength(3);
    expect(tradeoffs.html).toBe("");
  });

  it("parses with Windows line endings", async () => {
    const r = await lint({ name: LB, text: fixture("valid-concept.md").replace(/\r?\n/g, "\r\n") });
    expect(r.diagnostics).toEqual([]);
    expect(r.lessons).toHaveLength(1);
  });

  it("design: The problem, Estimates, Picture it, Trade-offs; inline Markdown rendered", async () => {
    const r = await lintFixture("valid-design.md", "23-pastebin-url-shortener.md");
    expect(r.diagnostics).toEqual([]);
    const [l] = r.lessons;
    expect(l.sections.map((s) => s.key)).toEqual(["problem", "estimates", "picture", "tradeoffs"]);
    expect(l.recall[0].q).toBe("Is the service <strong>read-heavy</strong> or write-heavy?");
    expect(l.recall[1].a).toContain("<code>base62</code>");
    expect(l.sections[1].html).toContain("<li>Writes: about 4 a second.</li>");
  });

  it("mock: no recall, Model answer section", async () => {
    const r = await lintFixture("valid-mock.md", "31-mock-interview.md");
    expect(r.diagnostics).toEqual([]);
    const [l] = r.lessons;
    expect(l.recall).toEqual([]);
    expect(l.sections.map((s) => s.key)).toEqual(["answer"]);
  });

  it("escape-hatch SVG is inlined and counts as the one diagram", async () => {
    const r = await lintFixture("valid-svg.md");
    expect(r.diagnostics).toEqual([]);
    const d = r.lessons[0].sections[1].diagrams[0];
    expect(d.type).toBe("svg");
    if (d.type !== "svg") return;
    expect(d.alt).toBe("A load balancer spreads requests across three servers");
    expect(d.svg).toMatch(/^<svg /);
    expect(d.svg).not.toContain("<?xml");
  });

  it("outbound links in Markdown open in a new tab and say so", async () => {
    const text = fixture("valid-concept.md")
      .replace("Clients talk to one address.", "Clients talk to [one address](https://example.com/a).")
      .replace("using health checks.", "using [health checks](https://example.com/b).");
    const r = await lint({ name: LB, text });
    expect(r.lessons[0].sections[0].html).toContain(
      '<a target="_blank" rel="noopener noreferrer" href="https://example.com/a">one address<span class="sr-only"> (opens in a new tab)</span></a>',
    );
    expect(r.lessons[0].recall[0].a).toContain(
      '<a target="_blank" rel="noopener noreferrer" href="https://example.com/b">health checks<span class="sr-only"> (opens in a new tab)</span></a>',
    );
  });
});

describe("error rules (5.4): the build fails and the Lesson is dropped", () => {
  // name, a fixture file or edits to valid-concept.md, expected messages, file name
  const cases: [name: string, source: string | Edit[], expected: RegExp[], as?: string][] = [
    ["missing `summary`, wrongly typed `minutes`", [[/minutes: 30\nsummary: .*\n/, "minutes: thirty\n"]], [/Missing required field `summary`/, /`minutes` must be an integer/]],
    [
      "`stage` and `title` differ from roadmap.json",
      [["stage: 2", "stage: 3"], ["title: Load balancers", "title: Load balancing"]],
      [/`stage` is 3 but roadmap\.json says 2/, /`title` is "Load balancing" but roadmap\.json says "Load balancers"/],
    ],
    ["missing `## Picture it`", NO_PICTURE, [/Missing heading "## Picture it"/]],
    ["err-heading-order.md", "err-heading-order.md", [/Headings out of order/]],
    ["`### Avoid when` missing", [[/\n\n### Avoid when[\s\S]*$/, "\n"]], [/"## Trade-offs" is missing "### Avoid when"/]],
    [
      "duplicate question id and a question id not matching the regex",
      [["id: l4-vs-l7", "id: two-jobs"], ["id: lb-spof", "id: LB_SPOF"]],
      [/Duplicate question id "two-jobs"/, /Question id "LB_SPOF" must match/],
    ],
    ["err-empty-recall.md", "err-empty-recall.md", [/`recall` must not be empty on a concept Lesson/]],
    ["err-mock-recall.md", "err-mock-recall.md", [/`recall` must be absent or empty on a mock Lesson/], "31-mock-interview.md"],
    ["Mermaid block that fails mermaid.parse", [["LB e1@--> S1[server]", "LB e1@--> --> S1[server]]"]], [/Mermaid block does not parse/]],
    ["err-unbundled-mermaid.md", "err-unbundled-mermaid.md", [/Mermaid block uses a mindmap diagram \(cytoscape\), which the app does not bundle\. Use a flowchart\/sequence\/class\/state diagram, or the SVG escape hatch/]],
    ["err-missing-svg.md", "err-missing-svg.md", [/Diagram file not found: \.\.\/diagrams\/missing\.svg/]],
  ];
  for (const [name, source, expected, as] of cases) {
    it(name, async () => {
      const r = typeof source === "string" ? await lintFixture(source, as) : await lint({ name: as ?? LB, text: variant(...source) });
      const errs = errors(r);
      for (const re of expected) expect(errs.some((m) => re.test(m)), `${re} in ${JSON.stringify(errs)}`).toBe(true);
      expect(errs).toHaveLength(expected.length);
      expect(r.lessons).toEqual([]);
    });
  }

  it("id must match the file name slug and order the NN prefix", async () => {
    const text = fixture("valid-concept.md");
    expect(errors(await lint({ name: "08-load-balancer.md", text }))).toEqual([
      '`id` "load-balancers" does not match the file name slug "load-balancer"',
    ]);
    expect(errors(await lint({ name: "09-load-balancers.md", text }))).toEqual([
      '`order` 8 does not match the file name prefix "09"',
    ]);
    expect(errors(await lint({ name: "load-balancers.md", text }))).toEqual([
      "File name must be NN-slug.md, for example 08-load-balancers.md",
    ]);
  });

  it("id must be in roadmap.json", async () => {
    const text = fixture("valid-concept.md").replace("id: load-balancers", "id: load-balancing");
    expect(errors(await lint({ name: "08-load-balancing.md", text }))).toEqual([
      '`id` "load-balancing" is not in content/roadmap.json',
    ]);
  });

  it("two files with the same id or order", async () => {
    const text = fixture("valid-concept.md");
    const r = await lint({ name: LB, text }, { name: LB, text });
    expect(errors(r)).toEqual([`Duplicate id "load-balancers" (also in ${LB})`, `Duplicate order 8 (also in ${LB})`]);
  });

  it("missing frontmatter or broken YAML", async () => {
    expect(errors(await lint({ name: LB, text: "## Idea\n" }))[0]).toMatch(/Missing YAML frontmatter/);
    expect(errors(await lint({ name: LB, text: "---\nid: [\n---\n" }))[0]).toMatch(/Frontmatter is not valid YAML/);
  });

  it("primer and links URL rules", async () => {
    const text = fixture("valid-concept.md")
      .replace("url: https://github.com/donnemartin/system-design-primer#load-balancer\n", "url: https://example.com/\n")
      .replace("url: https://docs.nginx.com", "url: http://docs.nginx.com");
    expect(errors(await lint({ name: LB, text }))).toEqual([
      "`primer[0].url` must start with https://github.com/donnemartin/system-design-primer",
      "`links[0].url` must start with https://",
    ]);
  });
});

describe("warning rules (5.4): reported, Lesson still built", () => {
  const AVOID_LAST = "- Servers keep session state locally: sticky sessions hide the problem.";
  const UNKNOWN_HEADING: Edit[] = [[AVOID_LAST + "\n", AVOID_LAST + "\n\n## Further notes\n\nNot shown.\n"]];
  const cases: [name: string, edits: Edit[], expected: RegExp[]][] = [
    [
      "`## Idea` longer than 250 words",
      [["\n\n## Picture it", "\n\n" + Array(20).fill("This sentence pads the Idea section well past the limit of words.").join(" ") + "\n\n## Picture it"]],
      [/"## Idea" is \d+ words \(limit 250\)/],
    ],
    ["2 recall questions", [[/  - id: lb-spof[\s\S]*?(?=interview:)/, ""]], [/`recall` has 2 questions \(want 3-5\)/]],
    ["2 interview points", [[/    - Choose layer 4[^\n]*\n[^\n]*\n[^\n]*\n/, ""]], [/`interview\.points` has 2 points \(want 3-6\)/]],
    ["Mermaid block without `%% alt:` line", [[/%% alt: .*\n/, ""]], [/Mermaid block has no `%% alt: \.\.\.` first line/]],
    ["unknown H2 heading", UNKNOWN_HEADING, [/Unknown heading "## Further notes" is not shown/]],
    [
      "Use when has 1 bullet, Avoid when has 5",
      [[/- You need no single.*\n- You want rolling.*\n/, ""], [AVOID_LAST, AVOID_LAST + "\n- Extra bullet one.\n- Extra bullet two."]],
      [/"### Use when" has 1 bullets \(want 2-4\)/, /"### Avoid when" has 5 bullets \(want 2-4\)/],
    ],
  ];
  for (const [name, edits, expected] of cases) {
    it(name, async () => {
      const r = await lint({ name: LB, text: variant(...edits) });
      expect(errors(r)).toEqual([]);
      expect(warnings(r)).toHaveLength(expected.length);
      expected.forEach((re, i) => expect(warnings(r)[i]).toMatch(re));
      expect(r.lessons).toHaveLength(1);
    });
  }

  it("warn-no-diagram.md", async () => {
    const r = await lintFixture("warn-no-diagram.md");
    expect(errors(r)).toEqual([]);
    expect(warnings(r)).toHaveLength(1);
    expect(warnings(r)[0]).toMatch(/Found 0 diagrams \(want exactly 1\)/);
    expect(r.lessons).toHaveLength(1);
  });

  it("mermaid fence nested in a blockquote or list: counted, parse-checked, warned", async () => {
    const base = fixture("valid-concept.md");
    const fence = /```mermaid\n[\s\S]*?\n```/.exec(base)![0];
    const quoted = fence.split("\n").map((l) => "> " + l).join("\n");
    const listed = fence.split("\n").map((l, i) => (i === 0 ? "- " : "  ") + l).join("\n");
    for (const nested of [quoted, listed]) {
      const r = await lint({ name: LB, text: base.replace(fence, nested) });
      expect(errors(r)).toEqual([]);
      expect(r.mermaid).toHaveLength(1);
      expect(warnings(r)).toEqual(["Mermaid block inside a quote or list is shown as code, not a diagram"]);
    }
  });

  it("diagram outside ## Picture it warns", async () => {
    const base = fixture("valid-concept.md");
    const fence = /```mermaid\n[\s\S]*?\n```/.exec(base)![0];
    const text = base.replace(fence, "Nothing here.").replace("## Idea\n", "## Idea\n\n" + fence + "\n");
    const r = await lint({ name: LB, text });
    expect(errors(r)).toEqual([]);
    expect(warnings(r)).toEqual(['Diagram in "## Idea": diagrams belong under "## Picture it"']);
  });

  it("unknown headings are dropped from the Lesson", async () => {
    const r = await lint({ name: LB, text: variant(...UNKNOWN_HEADING) });
    expect(r.lessons[0].sections.map((s) => s.title)).toEqual(["Idea", "Picture it", "Trade-offs"]);
  });
});

describe("empty and missing content", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "iq-lessons-"));
  fs.copyFileSync(path.join(contentDir, "roadmap.json"), path.join(tmp, "roadmap.json"));
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it("no lessons folder: 0 of 31 written, no diagnostics", async () => {
    const r = await lintLessons(tmp);
    expect(r).toMatchObject({ lessons: [], diagnostics: [], written: 0, total: 31 });
    expect(formatReport(r)).toBe("0 of 31 Lessons written. 0 errors, 0 warnings.");
  });

  it("empty lessons folder; non-.md files ignored", async () => {
    fs.mkdirSync(path.join(tmp, "lessons"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "lessons", ".gitkeep"), "");
    const r = await lintLessons(tmp);
    expect(r).toMatchObject({ lessons: [], diagnostics: [], written: 0 });
  });
});

describe("Vite plugin", () => {
  type Hook = (this: unknown, ...args: unknown[]) => unknown;
  function runPlugin(dir: string): unknown {
    const p = lessonsPlugin({ contentDir: dir });
    (p.configResolved as Hook).call({}, { root: dir });
    const ctx = {
      addWatchFile() {},
      error(m: string): never {
        throw new Error(m);
      },
    };
    return (p.load as Hook).call(ctx, "\0virtual:lessons");
  }

  it("emits an empty module when no Lessons are written", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "iq-plugin-"));
    try {
      fs.copyFileSync(path.join(contentDir, "roadmap.json"), path.join(tmp, "roadmap.json"));
      expect(runPlugin(tmp)).toBe("export default [];");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("buildStart fails on a lint error even when nothing imports the module", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "iq-plugin-"));
    try {
      fs.copyFileSync(path.join(contentDir, "roadmap.json"), path.join(tmp, "roadmap.json"));
      fs.mkdirSync(path.join(tmp, "lessons"));
      fs.writeFileSync(path.join(tmp, "lessons", LB), variant(...NO_PICTURE));
      const p = lessonsPlugin({ contentDir: tmp });
      (p.configResolved as Hook).call({}, { root: tmp });
      const ctx = {
        error(m: string): never {
          throw new Error(m);
        },
      };
      expect(() => (p.buildStart as Hook).call(ctx)).toThrow(/Lesson lint failed/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("loadLessons reads CRLF lesson files from disk", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "iq-crlf-"));
    try {
      fs.copyFileSync(path.join(contentDir, "roadmap.json"), path.join(tmp, "roadmap.json"));
      fs.mkdirSync(path.join(tmp, "lessons"));
      fs.writeFileSync(path.join(tmp, "lessons", LB), fixture("valid-concept.md").replace(/\n/g, "\r\n"));
      const r = loadLessons(tmp);
      expect(r.diagnostics).toEqual([]);
      expect(r.lessons).toHaveLength(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("fails the build on a lint error", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "iq-plugin-"));
    try {
      fs.copyFileSync(path.join(contentDir, "roadmap.json"), path.join(tmp, "roadmap.json"));
      fs.mkdirSync(path.join(tmp, "lessons"));
      fs.writeFileSync(path.join(tmp, "lessons", LB), variant(...NO_PICTURE));
      expect(() => runPlugin(tmp)).toThrow(/Lesson lint failed:[\s\S]*Missing heading "## Picture it"/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
