import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts.css";
import "./styles.css";
import { App } from "./App";
import { StateProvider, browserStorage } from "./StateProvider";
import { createStore } from "./logic/store";

// Created once, outside React, so StrictMode double renders never load twice.
const store = createStore(browserStorage());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StateProvider store={store}>
      <App />
    </StateProvider>
  </StrictMode>,
);
