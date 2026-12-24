import { createRoot } from "react-dom/client";
import App from "./App";
import { BootErrorBoundary } from "./components/BootErrorBoundary";
import "./index.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("My Skins could not find the page root.");
}

createRoot(root).render(
  <BootErrorBoundary>
    <App />
  </BootErrorBoundary>,
);
