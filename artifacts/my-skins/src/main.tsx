import { createRoot } from "react-dom/client";
import App from "./App";
import { BootErrorBoundary } from "./components/BootErrorBoundary";
import "./index.css";

declare const __BUILD_ID__: string;

document.documentElement.dataset.buildId = __BUILD_ID__;

const root = document.getElementById("root");
if (!root) {
  throw new Error("My Skins could not find the page root.");
}

root.setAttribute("data-booted", "1");
createRoot(root).render(
  <BootErrorBoundary>
    <App />
  </BootErrorBoundary>,
);
