import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { CatalogueStatus, ProductGrid, SectionHeading } from "@/components/store/shared";
import { Hero, heroPreloads } from "@/components/store/home/hero";
import { Pairs } from "@/components/store/home/pairs";
import { Weights } from "@/components/store/home/weights";
import { money, pageHead, products, shopSettings } from "@/lib/store/catalogue";
import { policyContent } from "@/lib/store/policies";
import { designPairs, inWords } from "@/lib/store/tees";
import { useStore } from "@/lib/store/state";

export const Route = createFileRoute("/")({
  head: () => ({
    ...pageHead(
      "Premium Oversized T-Shirts",
      "Discover THE YEARTH STORE. Heavyweight oversized cotton t-shirts with large back prints, clean streetwear and everyday essentials. Free shipping above ₹999.",
    ),
    links: heroPreloads.map((image) => ({ rel: "preload", as: "image", ...image })),
  }),
  component: Home,
});

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Home() {
  // Subscribe to StoreProvider so this page rerenders when the async catalogue arrives.
  const store = useStore();
  const pairs = designPairs();
  const featured = pairs.length
    ? pairs.slice(0, 4).flatMap(({ night, day }) => [night, day])
    : products.slice(0, 8);
  const facts = [
    ["Cash on Delivery", "Pay when your order reaches your door."],
    [
      "Free shipping",
      `On orders above ${money(shopSettings.freeShippingThreshold)}, anywhere in India.`,
    ],
    ["7 days", "Easy returns and exchanges on unworn pieces."],
  ] as const;

  return (
    <>
      <Hero />
      <section className="container home-tees">
        <SectionHeading
          title={
            pairs.length ? `${sentence(inWords(pairs.length))} designs, made twice` : "In the shop"
          }
          link={!pairs.length}
        >
          {pairs.length > 0 && (
            <>
              Every number has a night tee and a day tee.{" "}
              <span className="for-mouse">
                Cross a picture with your mouse to see the other side of the shirt.
              </span>
            </>
          )}
        </SectionHeading>
        {featured.length > 0 ? (
          <ProductGrid key={store.version} items={featured} />
        ) : (
          <CatalogueStatus count={8} empty="New tees are coming soon." />
        )}
        {pairs.length > 0 && (
          <div className="home-more">
            <Button size="lg" asChild>
              <Link to="/shop">See all {products.length} tees</Link>
            </Button>
            <Link to="/shop" search={{ light: "night" }} className="text-link">
              Only night
            </Link>
            <Link to="/shop" search={{ light: "day" }} className="text-link">
              Only day
            </Link>
          </div>
        )}
      </section>
      <Pairs />
      <Weights />
      <section className="container home-questions" aria-labelledby="questions-title">
        <div>
          <h2 id="questions-title">Before you buy</h2>
          <dl>
            {facts.map(([title, text]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          {policyContent["help"]?.sections.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
          <Link to="/contact" className="text-link">
            Ask us something else
          </Link>
        </div>
      </section>
    </>
  );
}
