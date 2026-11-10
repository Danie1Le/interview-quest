// Dev-only preview of the office scene: `npm run dev`, then open /?office=1.
// main.tsx imports this behind import.meta.env.DEV, so production builds drop it.
import { useState } from "react";
import { OfficeScene } from "./OfficeScene";
import { STATIONS, STATION_IDS, type StationId } from "./path";

export function OfficePreview() {
  const [level, setLevel] = useState(2);
  const [badges, setBadges] = useState(1);
  const [active, setActive] = useState<StationId | null>("neetcode");
  const [done, setDone] = useState<Partial<Record<StationId, boolean>>>({});
  const [mounted, setMounted] = useState(true);
  const [log, setLog] = useState<string[]>([]);

  return (
    <div className="mx-auto max-w-[760px] px-4 py-8">
      <h1 className="m-0 mb-4 font-serif text-[28px]">Office scene preview</h1>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-[14px]">
        <label>
          Level {level}{" "}
          <input id="office-level" type="range" min={1} max={12} value={level} onChange={(e) => setLevel(+e.target.value)} />
        </label>
        <label>
          Badges {badges}{" "}
          <input id="office-badges" type="range" min={0} max={10} value={badges} onChange={(e) => setBadges(+e.target.value)} />
        </label>
        <label>
          Active{" "}
          <select
            id="office-active"
            value={active ?? ""}
            onChange={(e) => setActive((e.target.value || null) as StationId | null)}
          >
            <option value="">none</option>
            {STATION_IDS.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        {STATION_IDS.map((id) => (
          <label key={id}>
            <input type="checkbox" checked={!!done[id]} onChange={(e) => setDone({ ...done, [id]: e.target.checked })} /> {id}{" "}
            done
          </label>
        ))}
        <button id="office-remount" type="button" onClick={() => setMounted((m) => !m)}>
          {mounted ? "Unmount" : "Mount"}
        </button>
      </div>
      {mounted && (
        <OfficeScene
          level={level}
          badges={badges}
          active={active}
          doneToday={done}
          onArrive={(s) => setLog((l) => [...l, `Arrived at ${STATIONS[s].label}`])}
        />
      )}
      <ol id="office-log" className="mt-4 text-[13px] text-muted">
        {log.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ol>
    </div>
  );
}
