import { TopBar } from "./components/TopBar";
import { Rewards } from "./components/Rewards";
import { useRoute, type Route } from "./router";
import { Today } from "./screens/Today";
import { Lesson } from "./screens/Lesson";
import { Warmup } from "./screens/Warmup";
import { Roadmap } from "./screens/Roadmap";
import { NeetCode } from "./screens/NeetCode";
import { Backup } from "./screens/Backup";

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
    case "today":
      return <Today />;
  }
}

export function App() {
  const route = useRoute();
  return (
    <div className="mx-auto max-w-[1100px] px-4 pt-10 pb-[120px]">
      <TopBar route={route} />
      <main>
        <Screen route={route} />
      </main>
      <Rewards quiet={route.name === "backup"} />
    </div>
  );
}
