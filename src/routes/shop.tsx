import { createFileRoute } from "@tanstack/react-router";
import { Listing } from "@/components/store/listing";
import { pageHead } from "@/lib/store/catalogue";
import type { TeeLight } from "@/lib/store/tees";

type ShopSearch = { colour?: string; light?: TeeLight };

export const Route = createFileRoute("/shop")({
  // Optional starting point, e.g. /shop?light=night or /shop?colour=Black.
  validateSearch: ({ colour, light }: Record<string, unknown>): ShopSearch => ({
    ...(typeof colour === "string" && colour ? { colour } : {}),
    ...(light === "night" || light === "day" ? { light } : {}),
  }),
  head: () =>
    pageHead("Shop", "Shop the full YEARTH collection of premium oversized cotton t-shirts."),
  component: Shop,
});

function Shop() {
  const { colour, light } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <Listing
      key={colour ?? "all"}
      {...(colour ? { colour } : {})}
      light={light}
      onLight={(next) =>
        void navigate({
          search: { ...(colour ? { colour } : {}), ...(next ? { light: next } : {}) },
          resetScroll: false,
          viewTransition: false,
        })
      }
    />
  );
}
