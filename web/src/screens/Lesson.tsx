export function Lesson({ id }: { id: string }) {
  return (
    <section aria-labelledby="lesson-h1" className="mx-auto max-w-[680px]">
      <p className="mb-6">
        <a href="#/" className="rounded-sm text-muted">
          ← Today
        </a>
      </p>
      <h1 id="lesson-h1" className="font-serif text-[34px] leading-[1.15] font-normal tracking-[-0.01em] min-[820px]:text-[40px]">
        Lesson
      </h1>
      <p className="text-muted">
        <span className="tabular-nums">{id}</span>: this Lesson isn't written yet.{" "}
        <a href="#/roadmap" className="rounded-sm text-text underline">
          Roadmap
        </a>
      </p>
    </section>
  );
}
