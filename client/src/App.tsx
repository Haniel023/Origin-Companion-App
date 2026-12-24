import { lazy, Suspense } from "react";
import { RouterProvider } from "react-router/dom";

import { router } from "@/router";

// The service worker exists in production builds only (vite-plugin-pwa).
const PwaUpdatePrompt = import.meta.env.PROD ? lazy(() => import("@/features/pwa/PwaUpdatePrompt")) : null;

function App() {
  return (
    <>
      <RouterProvider router={router} />
      {PwaUpdatePrompt && (
        <Suspense fallback={null}>
          <PwaUpdatePrompt />
        </Suspense>
      )}
    </>
  );
}

export default App;
