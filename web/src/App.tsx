import { TopBar } from "./components/TopBar";
import { BackToTop } from "./components/BackToTop";
import { Rewards } from "./components/Rewards";
import { useRoute, type Route } from "./router";
import { Today } from "./screens/Today";
import { Lesson } from "./screens/Lesson";
import { Warmup } from "./screens/Warmup";
import { Roadmap } from "./screens/Roadmap";
import { NeetCode } from "./screens/NeetCode";
import { Backup } from "./screens/Backup";
import { Whiteboard } from "./screens/Whiteboard";
import { isHostedCopy } from "./logic/hosted";
import { syncShown } from "./syncSession";

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case "lesson":
      return <Lesson id={route.id} />;
    case "warmup":
      return <Warmup />;
    case "roadmap":
      return <Roadmap />;
    case "neetcode":
      return <NeetCode />;
    case "backup":
      return <Backup />;
    case "whiteboard":
      return <Whiteboard key={route.id} id={route.id} />;
    case "today":
      return <Today />;
  }
}

export function App() {
  const route = useRoute();
  const board = route.name === "whiteboard";
  return (
    // The whiteboard fills the window below the top bar (however tall it wraps), so it drops the bottom space other screens keep.
    <div className={`mx-auto max-w-[1100px] px-4 pt-7 ${board ? "flex min-h-dvh flex-col pb-6" : "pb-[120px]"}`}>
      <TopBar route={route} />
      <main className={board ? "flex flex-1 flex-col" : undefined}>
        <Screen route={route} />
      </main>
      {isHostedCopy(window.location) && (
        <footer className="mt-16 text-center text-[12px] text-muted">
          {syncShown()
            ? "Counts anonymous visits with GoatCounter. Progress stays in this browser unless you sign in to sync; then your email and progress are stored with Supabase."
            : "Counts anonymous visits with GoatCounter. Your progress never leaves this browser."}
        </footer>
      )}
      {!board && <BackToTop />}
      <Rewards quiet={route.name === "backup"} />
    </div>
  );
}
