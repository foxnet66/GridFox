import { foxMark } from "../shared/brand.mjs";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

const icon = document.createElement("link");
icon.rel = "icon";
icon.href = "data:image/svg+xml," + encodeURIComponent(foxMark);
document.head.appendChild(icon);

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
