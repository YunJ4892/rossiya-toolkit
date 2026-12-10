import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, RouterProvider } from "react-router";
import { routes } from "./routes";
import "./styles.css";

const router = createHashRouter(routes);
// Keep this line for the project preview's page list; add pages in routes.tsx.
(window as any).__baze = { ...(window as any).__baze, routes: router.routes };

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
