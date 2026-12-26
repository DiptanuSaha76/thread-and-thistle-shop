import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Benefits, ProductThumb, Quantity, Related, Summary, WishButton } from "./shared";
import { FreeShipping } from "./bag-drawer";
import { useStore } from "@/lib/store/state";
import { products, money, lineKey, totals, stock } from "@/lib/store/catalogue";
import { lineLimit } from "@/lib/store/bag";
export function CartPage() {
  const store = useStore();
  const [code, setCode] = useState(store.promo),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const t = totals(store.cart, store.promoPercent),
    count = store.cart.reduce((n, l) => n + l.quantity, 0);
  const apply = async () => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      // Checked against the store's promo codes in the database.
      const result = await store.applyPromo(code);
      setMessage(result.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <section className="container standard-page cart-page">
        <header className="page-head">
          <h1>Your bag</h1>
          <p>
            {count
              ? `${count} ${count === 1 ? "item" : "items"}, ready when you are.`
              : "Nothing in here yet."}
          </p>
        </header>
        {!store.cart.length ? (
          <div className="empty-state">
            <span className="empty-mark" aria-hidden="true" />
            <h2>Your bag is empty</h2>
            <p>Pick a tee, pick a size, and it will show up here.</p>
            <Button size="lg" asChild>
              <Link to="/shop">Shop all tees</Link>
            </Button>
          </div>
        ) : (
          <div className="cart-layout">
            <div>
              <FreeShipping subtotal={t.subtotal} />
              <div className="cart-lines">
                {store.cart.map((l) => {
                  const p = products.find((p) => p.id === l.productId);
                  if (!p) return null;
                  const inStock = stock(p, l.colour, l.size);
                  return (
                    <article className="cart-line" key={lineKey(l)}>
                      <Link to="/products/$slug" params={{ slug: p.slug }} aria-label={p.name}>
                        <ProductThumb product={p} colour={l.colour} />
                      </Link>
                      <div className="cart-line-info">
                        <Link
                          to="/products/$slug"
                          params={{ slug: p.slug }}
                          className="product-name"
                        >
                          {p.name}
                        </Link>
                        <p>
                          {l.colour}, size {l.size}
                        </p>
                        <p>{money(p.price)} each</p>
                        {l.quantity > inStock && (
                          <p className="field-error" role="status">
                            {inStock === 0
                              ? "Out of stock. Please remove this item."
                              : `Only ${inStock} left in this size. Please reduce the quantity.`}
                          </p>
                        )}
                        <div className="cart-line-actions">
                          <Quantity
                            value={l.quantity}
                            onChange={(n) => store.quantity(lineKey(l), n)}
                            max={Math.max(1, lineLimit(inStock))}
                          />
                          <WishButton product={p} />
                          <button
                            type="button"
                            className="quiet-link"
                            aria-label={`Remove ${p.name}`}
                            onClick={() => store.remove(lineKey(l))}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      <b className="cart-line-total">{money(p.price * l.quantity)}</b>
                    </article>
                  );
                })}
              </div>
              <form
                className="promo-panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  void apply();
                }}
              >
                <label htmlFor="promo-code">Promo code</label>
                <p>YEARTH10 takes 10% off your items.</p>
                <div className="promo-entry">
                  <input
                    id="promo-code"
                    className="field"
                    placeholder="Enter promo code"
                    autoCapitalize="characters"
                    autoComplete="off"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                  <Button type="submit" variant="outline" disabled={busy}>
                    {busy ? "Applying…" : "Apply"}
                  </Button>
                </div>
                {message && (
                  <p role="status" className={store.promo ? "text-success" : "field-error"}>
                    {message}
                  </p>
                )}
              </form>
            </div>
            <div className="cart-side">
              <Summary>
                <Button size="lg" className="full-button" asChild>
                  <Link to="/checkout">Check out</Link>
                </Button>
              </Summary>
              <Benefits />
            </div>
          </div>
        )}
      </section>
      <Related />
      {count > 0 && (
        <div className="mobile-buy">
          <span>
            <b>{money(t.total)}</b>
            <small>Total</small>
          </span>
          <Button size="lg" asChild>
            <Link to="/checkout">Check out</Link>
          </Button>
        </div>
      )}
    </>
  );
}
