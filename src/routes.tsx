import type { RouteObject } from "react-router";
import App from "./App";
import Home from "./pages/Home";
import CalendarPage from "./pages/Calendar";
import EconomyPage from "./pages/Economy";
import BudgetPage from "./pages/Budget";
import HistoryPage from "./pages/History";
import ArchivePage from "./pages/Archive";

// Every page of the app is listed here, and only here. main.tsx builds the router from this
// array and exposes it as window.__baze.routes so the BAZE preview can list the pages.
// App (src/App.tsx) is the shell around every page; it renders the current page in <Outlet />.
// A page only the owner opens carries handle: { owner: true }: the preview's page list groups it
// apart from the visitor pages. The owner layer is in src/owner/ (src/owner/OWNER.md).
export const routes: RouteObject[] = [
  {
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: "calendar", element: <CalendarPage /> },
      { path: "economy", element: <EconomyPage /> },
      { path: "budget", element: <BudgetPage /> },
      { path: "history", element: <HistoryPage /> },
      { path: "archive", element: <ArchivePage /> },
      { path: "*", element: <Home /> },
    ],
  },
];
