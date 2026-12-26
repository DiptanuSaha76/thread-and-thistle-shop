import { createFileRoute } from "@tanstack/react-router";
import { useStore } from "@/lib/store/state";
import { ProductDetail } from "@/components/store/product-detail";
import { products, pageHead } from "@/lib/store/catalogue";

export const Route = createFileRoute("/products/$slug")({
  loader: ({ params }) => {
    // This shared array can still be empty while the browser fetch is in flight.
    const product = products.find((item) => item.slug === params.slug);
    return product ? { ...product, slug: params.slug } : { slug: params.slug, missing: true as const };
  },
  head: ({ loaderData }) =>
    pageHead(
      loaderData && "name" in loaderData ? loaderData.name : "Product",
      loaderData && "name" in loaderData
        ? `${loaderData.name}: ${loaderData.description ?? "premium oversized cotton."} ₹${loaderData.price} at THE YEARTH STORE.`
        : "This YEARTH product is unavailable.",
    ),
  component: Product,
});

function Product() {
  const data = Route.useLoaderData();
  const store = useStore();
  // Re-check the shared array after StoreProvider finishes loading the catalogue.
  const product = products.find((item) => item.slug === data.slug) ?? ("name" in data ? data : undefined);

  if (!product && !store.catalogueReady) {
    // Same shape as the page that follows, so nothing jumps when the catalogue arrives.
    return (
      <div className="product-page product-loading container" role="status">
        <p className="breadcrumb">Shop</p>
        <div className="gallery">
          <div className="gallery-track" data-count="4">
            {[1, 2, 3, 4].map((n) => (
              <div className="gallery-frame" key={n} />
            ))}
          </div>
        </div>
        <div className="product-info">
          <span className="sr-only">Loading product…</span>
          {[70, 30, 90, 60].map((width) => (
            <i key={width} style={{ width: `${width}%` }} />
          ))}
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <section className="container empty-state" role="status">
        <h1>
          {store.catalogueError ? "This tee couldn’t be loaded" : "This tee isn’t available"}
        </h1>
        {store.catalogueError && <p>Please refresh the page and try again.</p>}
      </section>
    );
  }

  return <ProductDetail key={`${product.id}-${store.version}`} product={product} />;
}
