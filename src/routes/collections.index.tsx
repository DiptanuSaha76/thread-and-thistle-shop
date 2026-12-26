import { createFileRoute, Link } from "@tanstack/react-router";
import { CatalogueStatus } from "@/components/store/shared";
import { colourHex, pageHead, productColours, products, variants } from "@/lib/store/catalogue";
import { designPairs, pictures, teeFacts, type TeeLight } from "@/lib/store/tees";
import { useStore } from "@/lib/store/state";

export const Route = createFileRoute("/collections/")({
  head: () =>
    pageHead(
      "Collections",
      "Explore THE YEARTH STORE collections. Premium oversized tees and considered everyday streetwear.",
    ),
  component: CollectionsIndex,
});

/** Cloth colours in the shop with how many tees come in each. */
function clothColours() {
  const found = new Map<string, { hex: string; count: number }>();
  for (const product of products)
    for (const name of productColours(product)) {
      const hex =
        variants.get(product.id)?.find((v) => v.colour === name)?.hex ??
        colourHex(name) ??
        "#777777";
      found.set(name, { hex, count: (found.get(name)?.count ?? 0) + 1 });
    }
  return [...found].sort(([a], [b]) => a.localeCompare(b));
}

function CollectionsIndex() {
  const store = useStore();
  const pairs = designPairs();
  // The two doors keep their place while the catalogue loads.
  const paired = !store.catalogueReady || pairs.length > 0;
  const door = (light: TeeLight, title: string, text: string) => {
    const tee = pairs[8]?.[light] ?? pairs[0]?.[light];
    const picture = tee && pictures(tee)[0];
    const count = products.filter((p) => teeFacts(p).light === light).length;
    return (
      <Link to="/shop" search={{ light }} className="light-door" data-light={light}>
        {picture && <img src={picture.src} alt="" width={1600} height={2000} />}
        <span>
          <b>{title}</b>
          {text} {count > 0 && `${count} tees.`}
        </span>
      </Link>
    );
  };

  return (
    <section className="collections-page">
      <div className="container page-head">
        <h1>Collections</h1>
        <p>
          {paired
            ? "Two sets of the same design numbers. One was shot in the studio, one in daylight."
            : "Every tee we make, by the colour of its cloth."}
        </p>
      </div>
      {paired && (
        <div className="light-doors">
          {door("night", "Night", "Dark concrete and one lamp.")}
          {door("day", "Day", "Sun, plaster and open air.")}
        </div>
      )}
      <div className="container cloth-colours">
        <h2>By colour</h2>
        {products.length ? (
          <ul>
            {clothColours().map(([name, { hex, count }]) => (
              <li key={name}>
                <Link to="/shop" search={{ colour: name }}>
                  <i style={{ backgroundColor: hex }} />
                  {name}
                  <small>{count}</small>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <CatalogueStatus empty="No products are currently available." />
        )}
        <Link to="/collections/$slug" params={{ slug: "t-shirts" }} className="text-link">
          All t-shirts
        </Link>
      </div>
    </section>
  );
}
