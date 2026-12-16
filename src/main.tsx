import { render } from "preact";
import "./index.css";
import { App } from "./app.tsx";
import { initStore, initThemeListener } from "./state/store";

initThemeListener();

initStore().finally(() => {
  render(<App />, document.getElementById("app")!);
});
