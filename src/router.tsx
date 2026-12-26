import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

// Browsers reject a view transition's promises when they skip it (for example when the window
// is resized mid-way). The navigation itself has completed, so this is not an error.
if (typeof window !== "undefined") {
  window.addEventListener("unhandledrejection", (event) => {
    const reason: unknown = event.reason;
    if (reason instanceof DOMException && /^Transition was (aborted|skipped)/.test(reason.message))
      event.preventDefault();
  });
}

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    // Animates between routes where the browser supports it; styled in styles/motion.css.
    defaultViewTransition: true,
  });

  return router;
};
