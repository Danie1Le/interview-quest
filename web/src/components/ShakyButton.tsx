/** Shaky toggle for one NeetCode problem (spec 4.5). Disabled until solved in either Phase, unless already on, so it can be cleared. */
export function ShakyButton({ name, shaky, canShaky, onShaky }: { name: string; shaky: boolean; canShaky: boolean; onShaky: (shaky: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={shaky}
      disabled={!canShaky && !shaky}
      onClick={() => onShaky(!shaky)}
      aria-label={`Shaky: ${name}`}
      className={
        "h-10 cursor-pointer rounded-full border px-5 font-medium disabled:cursor-not-allowed disabled:opacity-50 " +
        (shaky ? "border-text bg-text text-on-ink" : "border-control-border bg-ground text-text")
      }
    >
      Shaky
    </button>
  );
}
