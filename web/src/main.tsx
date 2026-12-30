import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts.css";
import "./styles.css";
import { App } from "./App";
import { StateProvider, browserStorage } from "./StateProvider";
import { createStore } from "./logic/store";
import { GOATCOUNTER_CODE, countUrl, countVisit } from "./logic/counter";
import { dayOf } from "./logic/dates";
import { askToKeepData } from "./logic/keepData";
import { startSyncSession } from "./syncSession";

// Created once, outside React, so StrictMode double renders never load twice.
const storage = browserStorage();
const store = createStore(storage);
startSyncSession(store);
void askToKeepData(store.getSnapshot().state, dayOf(new Date()), storage, navigator.storage);

// Once per page load. A plain image request: no GoatCounter script, no Referer.
countVisit(location.href, dayOf(new Date()), storage, (name) => {
  const img = new Image();
  img.referrerPolicy = "no-referrer";
  img.src = countUrl(GOATCOUNTER_CODE, name);
});
const root = createRoot(document.getElementById("root")!);

// Dev only: /?office=1 shows the office scene preview. import.meta.env.DEV is
// false in production builds, so this branch and the preview module are dropped.
if (import.meta.env.DEV && new URLSearchParams(location.search).has("office")) {
  import("./office/Preview").then(({ OfficePreview }) =>
    root.render(
      <StrictMode>
        <OfficePreview />
      </StrictMode>,
    ),
  );
} else {
  root.render(
    <StrictMode>
      <StateProvider store={store}>
        <App />
      </StateProvider>
    </StrictMode>,
  );
}
