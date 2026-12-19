import { createBrowserRouter, RouterProvider } from "react-router-dom";

import { AppShell } from "@/layouts/AppShell";
import DesignSystemPage from "@/pages/DesignSystemPage";
import ModulePlaceholderPage from "@/pages/ModulePlaceholderPage";

// Phase 1.3 deviation (documented in docs/progress.md): minimal routing so
// the shell can show active navigation. Phase 1.4 replaces this with real
// module routes, a 404 page and a dev-only design preview route.
const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <DesignSystemPage /> },
      { path: "*", element: <ModulePlaceholderPage /> },
    ],
  },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
