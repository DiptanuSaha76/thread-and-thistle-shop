import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { type ReactNode } from "react";

import appCss from "../styles.css?url";
import displayFont from "@/assets/fonts/saira.woff2?url";
import textFont from "@/assets/fonts/familjen.woff2?url";
import { Button } from "@/components/ui/button";
import { StoreProvider } from "@/lib/store/state";
import { StoreShell } from "@/components/store/shell";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/auth";
import { useIsMobile } from "@/hooks/use-mobile";
import { lightScript } from "@/lib/light";

/** Short messages keep clear of the buy button: bottom left on a desk, under the header on a phone. */
function Messages() {
  const phone = useIsMobile();
  return (
    <Toaster
      position={phone ? "top-center" : "bottom-left"}
      mobileOffset={{ top: "6rem" }}
      toastOptions={{ className: "store-toast" }}
    />
  );
}

function NotFoundComponent() {
  return (
    <section className="lost-page">
      <p className="lost-word" aria-hidden="true">
        404
      </p>
      <h1>This page doesn’t exist</h1>
      <p>It may have moved, or the link may be wrong.</p>
      <Button size="lg" asChild>
        <Link to="/shop">Shop all tees</Link>
      </Button>
      <Link to="/" className="text-link">
        Go to the homepage
      </Link>
    </section>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <section className="lost-page">
      <h1>This page didn’t load</h1>
      <p>Something went wrong on our side. Try again, or go back to the homepage.</p>
      <Button
        size="lg"
        onClick={() => {
          router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
      <a href="/" className="text-link">
        Go to the homepage
      </a>
    </section>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "THE YEARTH STORE" },
      {
        name: "description",
        content: "Premium oversized cotton essentials, made for the everyday.",
      },
      { property: "og:title", content: "THE YEARTH STORE" },
      {
        property: "og:description",
        content: "Premium oversized cotton essentials, made for the everyday.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#e3e7e5" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      ...[displayFont, textFont].map((href) => ({
        rel: "preload",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous" as const,
        href,
      })),
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    // The light is set on this element before React starts, so its attributes may differ.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: lightScript }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <AuthProvider>
      <StoreProvider>
        <StoreShell>
          <Outlet />
        </StoreShell>
        <Messages />
      </StoreProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
