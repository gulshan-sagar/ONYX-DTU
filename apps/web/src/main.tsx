import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ThemeProvider } from "./theme/ThemeContext";
import { AppearanceProvider } from "./design-system/AppearanceContext";

/* ONYX 2.0 Design System */
import "./design-system/tokens.css";
import "./design-system/animations.css";
import "./design-system/components.css";

/* Legacy + module-specific styles */
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppearanceProvider>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </AppearanceProvider>
  </React.StrictMode>
);
