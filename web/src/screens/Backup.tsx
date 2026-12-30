// Backup screen (spec 4.6): export, import (v1 and v2), reset, storage and safety-copy status.
import { useId, useRef, useState } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { primary, secondary } from "../components/ui";
import { useAppState, useStore } from "../StateProvider";
import { useToday } from "../hooks/useToday";
import {
  corruptKeys,
  IMPORT_FAILED,
  IMPORT_REFUSED,
  newestSafetyCopy,
  parseImport,
  RESTORE_REFUSED,
  RESTORE_UNREADABLE,
  resultMessage,
  safetyCopyKeys,
  tooLarge,
  type ImportResult,
  type SafetyCopy,
} from "../logic/backup";
import { CORRUPT_PREFIX, type StateV2 } from "../logic/state";
import { dayOf } from "../logic/dates";
import { CAN_BE_CLEARED } from "../logic/keepData";
import { formatDay } from "../logic/today";
import { setStart, tickedSteps } from "../logic/videoPlan";
import { downloadText } from "../download";
import { useSync } from "../syncSession";
import { STATUS_TEXT } from "../logic/syncEngine";

/** `noCopyAt`: when it had to ask again, because no safety copy could be kept. */
type Pending =
  | { kind: "import"; result: Extract<ImportResult, { ok: true }>; name: string; noCopyAt?: number }
  | { kind: "restore"; copy: SafetyCopy }
  | { kind: "reset"; noCopyAt?: number };

/** The second click of a double click on the first confirm, which lands on the one that asks again. */
const isDoubleClick = (noCopyAt?: number) => noCopyAt !== undefined && Date.now() - noCopyAt < 500;

/** Steps and solved problems now, next to what would replace them. `steps` stands in for the Steps of a file that has none. */
function Compare({ now, next, source, steps }: { now: StateV2; next: StateV2; source: string; steps?: string }) {
  const solved = (s: StateV2) => Object.keys(s.solved).length;
  const cell = "border-t border-border py-2 pr-4 text-left font-normal last:pr-0";
  return (
    <table className="mt-4 w-full border-collapse tabular-nums">
      <thead>
        <tr className="text-[13px] text-muted">
          <td className="pr-4" />
          <th scope="col" className="pr-4 pb-1 text-left font-normal">
            Now
          </th>
          <th scope="col" className="pb-1 text-left font-normal">
            {source}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row" className={cell}>
            Steps ticked
          </th>
          <td className={cell}>{tickedSteps(now).length}</td>
          <td className={cell}>{steps ?? tickedSteps(next).length}</td>
        </tr>
        <tr>
          <th scope="row" className={cell}>
            Problems solved
          </th>
          <td className={cell}>{solved(now)}</td>
          <td className={cell}>{solved(next)}</td>
        </tr>
      </tbody>
    </table>
  );
}

const skippedText = (n: number) => (n > 0 ? ` ${n} invalid ${n === 1 ? "entry was" : "entries were"} skipped.` : "");

/** Text button for destructive actions: Reset progress, Delete my synced data. */
const dangerLink = "inline-flex h-10 cursor-pointer items-center border-0 bg-transparent px-2 font-medium text-danger underline";

/** Sign in with Google, or the signed-in email, sync status, Sign out and Delete (spec 4.8). Hidden where Sync is not available.
 * No sign-in while storage is unavailable: it leaves the page, and the progress is only on the page. */
function SyncPanel({ storageOk }: { storageOk: boolean }) {
  const sync = useSync();
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState("");
  const deleteRef = useRef<HTMLButtonElement>(null);
  if (!sync) return null;
  const { session, view } = sync;
  const focusDelete = () => setTimeout(() => deleteRef.current?.focus(), 0);

  const confirmDelete = async () => {
    setConfirming(false);
    setNote("");
    if (await session.deleteData()) setNote("Your synced data and sign-in are deleted. Progress in this browser stays.");
    else focusDelete();
  };

  return (
    <section aria-labelledby="sync-h2" className="mt-6 rounded-panel bg-surface p-6">
      <h2 id="sync-h2" className="m-0 text-[18px] font-semibold">
        Sync
      </h2>
      {view.email === null && !storageOk ? (
        <p className="mt-2 mb-0 text-[13px] text-muted">
          You can't sign in while storage is unavailable: it would lose the progress on this page.
        </p>
      ) : view.email === null ? (
        <>
          <p className="mt-2 mb-0 text-[13px] text-muted">
            Sign in to keep your progress in step across your devices. Your email and a copy of your progress are then
            stored with Supabase.
          </p>
          <button type="button" className={`${primary} mt-4`} onClick={() => void session.signIn()}>
            Sign in with Google
          </button>
        </>
      ) : (
        <>
          <p className="mt-2 mb-0">
            Signed in as <span className="break-all">{view.email}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span role="status">{view.status && STATUS_TEXT[view.status]}</span>
            {view.status === "error" && (
              <button type="button" className={secondary} onClick={session.retry}>
                Retry
              </button>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className={secondary} onClick={() => void session.signOut()}>
              Sign out
            </button>
            <button type="button" ref={deleteRef} className={dangerLink} onClick={() => setConfirming(true)}>
              Delete my synced data
            </button>
          </div>
        </>
      )}
      {view.error && (
        <p role="alert" className="mt-3 mb-0 text-danger">
          {view.error}
        </p>
      )}
      {note && (
        <p role="status" className="mt-3 mb-0">
          {note}
        </p>
      )}
      {confirming && (
        <ConfirmDialog
          title="Delete synced data"
          body="Delete your synced progress and your sign-in, with your email, from the sync service? Progress in this browser stays."
          confirmLabel="Delete"
          onConfirm={() => void confirmDelete()}
          onCancel={() => {
            setConfirming(false);
            focusDelete();
          }}
        />
      )}
    </section>
  );
}

/** Where the progress is kept, or that it isn't, and, signed out, what can happen to it and how to keep a copy (spec 4.6). */
function WhereKept({ storageOk }: { storageOk: boolean }) {
  const view = useSync()?.view; // undefined where Sync is not available
  if (!storageOk) return "Storage is unavailable, so progress will not be saved. Export it below before closing.";
  if (view && view.email !== null) return "Your progress lives in this browser and syncs across your devices.";
  if (view?.restoring) return "Your progress lives in this browser."; // probably signed in: no warning until that is known
  return `Your progress lives only in this browser. ${CAN_BE_CLEARED} To keep a copy, ${view ? "sign in to Sync" : "export it"} below.`;
}

export function Backup() {
  const store = useStore();
  const { state, storageOk } = useAppState();
  const today = useToday();
  const start = state.start ?? today;
  const signedIn = (useSync()?.view.email ?? null) !== null;
  // Sync carries Import, Restore and Reset, removals included, to every device signed in to the same account.
  const everywhere = signedIn ? " The change reaches every signed-in device." : "";
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const importBtnRef = useRef<HTMLButtonElement>(null);
  const resetBtnRef = useRef<HTMLButtonElement>(null);
  const restoreBtnRef = useRef<HTMLButtonElement>(null);
  const fileId = useId();
  const startId = useId();

  const say = (text: string, error = false) => {
    setMessage(text);
    setIsError(error);
  };
  const closeDialog = (returnTo: React.RefObject<HTMLButtonElement | null>) => {
    setPending(null);
    setTimeout(() => returnTo.current?.focus(), 0);
  };

  const doExport = () => {
    const file = store.exportNow(dayOf(new Date()));
    downloadText(file.filename, file.text);
    say(`Exported ${file.filename}.`);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (tooLarge(file.size)) {
      input.value = "";
      say(IMPORT_FAILED, true);
      importBtnRef.current?.focus();
      return;
    }
    let text: string | null = null;
    try {
      text = await file.text();
    } catch {
      text = null;
    }
    input.value = ""; // allow choosing the same file again
    const result = text === null ? null : parseImport(text, store.getSnapshot().state);
    if (!result || !result.ok) {
      say(result ? result.error : IMPORT_FAILED, true);
      importBtnRef.current?.focus();
      return;
    }
    say("");
    setPending({ kind: "import", result, name: file.name });
  };

  const confirmImport = (p: Extract<Pending, { kind: "import" }>) => {
    if (isDoubleClick(p.noCopyAt)) return;
    const asked = p.noCopyAt !== undefined;
    const { safetyCopy, refused } = store.applyImport(p.result, asked);
    if (refused) {
      say(IMPORT_REFUSED, true);
      return closeDialog(importBtnRef);
    }
    if (!safetyCopy && !asked) return setPending({ ...p, noCopyAt: Date.now() });
    const what =
      p.result.kind === "v1"
        ? "Imported NeetCode progress from the v1 file. Lesson progress kept."
        : "Imported progress from the v2 file.";
    const r = resultMessage(what + skippedText(p.result.dropped), safetyCopy, store.getSnapshot().storageOk);
    say(r.text, r.error);
    closeDialog(importBtnRef);
  };

  const confirmReset = ({ noCopyAt }: Extract<Pending, { kind: "reset" }>) => {
    if (isDoubleClick(noCopyAt)) return;
    const asked = noCopyAt !== undefined;
    const { safetyCopy } = store.reset(asked);
    if (!safetyCopy && !asked) return setPending({ kind: "reset", noCopyAt: Date.now() });
    const r = resultMessage("Progress reset.", safetyCopy, store.getSnapshot().storageOk);
    say(r.text, r.error);
    closeDialog(resetBtnRef);
  };

  const askRestore = () => {
    const copy = newestSafetyCopy(store.storage);
    if (!copy) return say(RESTORE_UNREADABLE, true);
    say("");
    setPending({ kind: "restore", copy });
  };

  const confirmRestore = (copy: SafetyCopy) => {
    const { safetyCopy } = store.restore(copy);
    if (!safetyCopy) say(RESTORE_REFUSED, true);
    else say("Restored the safety copy. What was here before is now the safety copy." + skippedText(copy.dropped));
    closeDialog(restoreBtnRef);
  };

  const hasDrawings = (r: Extract<ImportResult, { ok: true }>) => r.kind === "v2" && Object.keys(r.boards ?? {}).length > 0;
  /** Added to the Import confirm when the file holds drawings. */
  const drawings = (r: Extract<ImportResult, { ok: true }>) =>
    hasDrawings(r)
      ? " Drawings in the file replace yours on the same Boards, and the safety copy doesn't include drawings."
      : "";

  const corrupt = corruptKeys(store.storage);
  const safety = safetyCopyKeys(store.storage);

  return (
    <section aria-labelledby="backup-h1" className="max-w-[680px]">
      <h1 id="backup-h1" className="text-[28px] leading-[1.2] font-semibold">
        Backup
      </h1>
      <p className="mt-3 mb-0">
        <WhereKept storageOk={storageOk} />
      </p>
      <p className="mt-1 text-[13px] text-muted tabular-nums">Last backup: {state.lastExport ?? "Never"}</p>

      <SyncPanel storageOk={storageOk} />

      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          const raw = String(new FormData(e.currentTarget).get("start") ?? "");
          const next = setStart(store.getSnapshot().state, raw, Date.now());
          if (!next) return say("Enter a full date, for example 2027-01-04.", true);
          store.update(() => next);
          say(`Start date set to ${formatDay(raw)}. Every Step is re-dated; ticks are kept.`);
        }}
      >
        <label htmlFor={startId} className="block font-medium">
          Start date
        </label>
        <p id={`${startId}-hint`} className="m-0 text-[13px] text-muted">
          Day 1 of your Video plan. Steps fall on study days, Monday to Saturday.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {/* Uncontrolled, so a half-typed date is not saved; `key` reloads it when the state changes. */}
          <input
            key={start}
            id={startId}
            name="start"
            type="date"
            defaultValue={start}
            aria-describedby={`${startId}-hint`}
            className="h-10 rounded-card border border-control-border bg-ground px-3 text-text tabular-nums"
          />
          <button type="submit" className={secondary}>
            Set start date
          </button>
        </div>
      </form>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" className={primary} onClick={doExport}>
          Export
        </button>
        <button type="button" ref={importBtnRef} className={secondary} onClick={() => fileRef.current?.click()}>
          Import
        </button>
        <label htmlFor={fileId} className="sr-only">
          Import progress file (.json)
        </label>
        <input
          id={fileId}
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          onChange={onFile}
        />
        <button type="button" ref={resetBtnRef} className={dangerLink} onClick={() => setPending({ kind: "reset" })}>
          Reset progress
        </button>
      </div>

      <div role={isError ? "alert" : "status"} className={`mt-4 min-h-[1.55em] ${isError ? "text-danger" : ""}`}>
        {message}
      </div>

      <div className="mt-6 rounded-panel bg-surface p-6">
        <p className="m-0">{storageOk ? "Saved in this browser" : "Storage unavailable"}</p>
        {corrupt.length > 0 && (
          <p className="mt-3 mb-0 text-[13px] text-muted">
            {corrupt.length} unreadable {corrupt.length === 1 ? "backup" : "backups"} kept in browser storage under{" "}
            <code className="break-all">{CORRUPT_PREFIX}…</code>
          </p>
        )}
        {safety.length > 0 && (
          <>
            <p className="mt-3 mb-0 text-[13px] text-muted">
              Before your last import, reset or restore a safety copy was kept under <code className="break-all">{safety[0]}</code>.
              {safety.length > 1 &&
                ` ${safety.length - 1} older ${safety.length === 2 ? "copy is" : "copies are"} also kept.`}
            </p>
            <button type="button" ref={restoreBtnRef} className={`${secondary} mt-3`} onClick={askRestore}>
              Restore safety copy
            </button>
          </>
        )}
        <p className="mt-3 mb-0 text-[13px] text-muted">Your v1 data (interview-quest-v1) is kept untouched.</p>
      </div>

      {pending?.kind === "import" && pending.noCopyAt === undefined && (
        <ConfirmDialog
          title="Import progress"
          body={`${pending.result.confirm} (${pending.name})${everywhere}${drawings(pending.result)}`}
          confirmLabel="Import"
          onConfirm={() => confirmImport(pending)}
          onCancel={() => closeDialog(importBtnRef)}
        >
          <Compare
            now={state}
            next={pending.result.state}
            source="In the file"
            steps={pending.result.kind === "v1" ? "None, yours stay" : undefined}
          />
        </ConfirmDialog>
      )}
      {pending?.kind === "import" && pending.noCopyAt !== undefined && (
        <ConfirmDialog
          title="No safety copy could be kept"
          body={`Nothing is imported yet. If you go on, the file replaces your ${pending.result.kind === "v1" ? "NeetCode progress" : "progress"}${hasDrawings(pending.result) ? ", and your drawings on the same Boards," : ""} without a safety copy.${everywhere} This can't be undone. To keep what you have, cancel and export first.`}
          confirmLabel="Import without a copy"
          onConfirm={() => confirmImport(pending)}
          onCancel={() => closeDialog(importBtnRef)}
        />
      )}
      {pending?.kind === "restore" && (
        <ConfirmDialog
          title="Restore safety copy"
          body={`Replace your current progress with the ${pending.copy.day > today ? "newest safety copy" : `safety copy from ${formatDay(pending.copy.day)}`}?${everywhere} Your current progress is kept as a safety copy first. Drawings aren't in safety copies: the ones you have now stay.`}
          confirmLabel="Restore"
          onConfirm={() => confirmRestore(pending.copy)}
          onCancel={() => closeDialog(restoreBtnRef)}
        >
          <Compare now={state} next={pending.copy.state} source="In the copy" />
        </ConfirmDialog>
      )}
      {pending?.kind === "reset" && pending.noCopyAt === undefined && (
        <ConfirmDialog
          title="Reset progress"
          body={`Reset all progress and delete all your drawings?${everywhere} A safety copy of your progress is kept, but it doesn't include drawings. Export first to keep them.`}
          confirmLabel="Reset"
          onConfirm={() => confirmReset(pending)}
          onCancel={() => closeDialog(resetBtnRef)}
        />
      )}
      {pending?.kind === "reset" && pending.noCopyAt !== undefined && (
        <ConfirmDialog
          title="No safety copy could be kept"
          body={`Nothing is reset yet. If you go on, your progress and all your drawings are deleted without a safety copy.${everywhere} This can't be undone. To keep them, cancel and export first.`}
          confirmLabel="Reset without a copy"
          onConfirm={() => confirmReset(pending)}
          onCancel={() => closeDialog(resetBtnRef)}
        />
      )}
    </section>
  );
}
