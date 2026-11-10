import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts.css";
import "./styles.css";
import { App } from "./App";
import { StateProvider, browserStorage } from "./StateProvider";
import { createStore } from "./logic/store";

// Created once, outside React, so StrictMode double renders never load twice.
const store = createStore(browserStorage());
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
