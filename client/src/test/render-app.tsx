import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { TooltipProvider } from "@/components/ui/tooltip";
import { resetLaunchSync } from "@/features/account/use-launch-sync";
import { routes } from "@/router";

/** Renders the full application at `path` with a fresh query cache, as a new page load. */
export function renderApp(path: string) {
  resetLaunchSync();

  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>
  );

  return { router, queryClient, ...view };
}
