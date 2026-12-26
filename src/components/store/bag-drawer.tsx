import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { throwToCart } from "@/components/ui/throw-to-cart";
import { useStore } from "@/lib/store/state";
import { addMessage, inBagAfter, lineLimit, type AddOutcome } from "@/lib/store/bag";
import {
  lineKey,
  money,
  products,
  shopSettings,
  stock,
  totals,
  type CartLine,
} from "@/lib/store/catalogue";
import { Modal, ProductThumb, Quantity } from "./shared";

type BagUi = {
  openBag: () => void;
  /**
   * Adds to the bag and shows the bag, or explains why the item could not be added. With `from`,
   * that picture is thrown into the bag button first.
   */
  addAndShow: (line: CartLine, options?: { from?: HTMLElement | null | undefined }) => AddOutcome;
};
const BagContext = createContext<BagUi | undefined>(undefined);

export function useBag() {
  const value = useContext(BagContext);
  if (!value) throw new Error("useBag must be used inside BagProvider");
  return value;
}

/** How far the bag is from free shipping, using the store's own threshold. */
export function FreeShipping({ subtotal }: { subtotal: number }) {
  const goal = shopSettings.freeShippingThreshold;
  const reached = subtotal > goal;
  return (
    <div className="free-shipping" role="status">
      <p>
        {reached
          ? "Your order ships free."
          : `Add ${money(goal + 1 - subtotal)} more for free shipping.`}
      </p>
      <span className="free-shipping-track" aria-hidden="true">
        <span style={{ transform: `scaleX(${Math.min(1, subtotal / (goal + 1))})` }} />
      </span>
    </div>
  );
}

export function BagProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const { add } = store;
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const show = useCallback((visible: boolean) => {
    setOpen(visible);
    if (!visible) setNote("");
  }, []);
  const addAndShow = useCallback<BagUi["addAndShow"]>(
    (line, { from } = {}) => {
      const outcome = add(line, { quiet: true });
      const message = addMessage(outcome).text;
      if (!inBagAfter(outcome)) {
        toast.error(message);
        return outcome;
      }
      setNote(message);
      document.querySelector(".site-header")?.removeAttribute("data-away");
      const bag = document.querySelector<HTMLElement>("[data-bag-target]");
      void throwToCart(from, bag, { size: 84 }).then(() => setOpen(true));
      return outcome;
    },
    [add],
  );
  const value = useMemo(() => ({ openBag: () => show(true), addAndShow }), [show, addAndShow]);
  const count = store.cart.reduce((n, l) => n + l.quantity, 0);
  const t = totals(store.cart, store.promoPercent);
  const close = () => show(false);

  return (
    <BagContext.Provider value={value}>
      {children}
      <Modal
        open={open}
        onOpenChange={show}
        title={`Your bag (${count})`}
        description={
          note || (count ? "Review your items, then check out." : "Nothing in here yet.")
        }
        drawer
        className="bag-drawer"
      >
        {store.cart.length ? (
          <>
            <FreeShipping subtotal={t.subtotal} />
            <ul className="bag-lines">
              {store.cart.map((l) => {
                const p = products.find((item) => item.id === l.productId);
                if (!p) return null;
                const inStock = stock(p, l.colour, l.size);
                return (
                  <li key={lineKey(l)}>
                    {/* The name beside it is the same link, so this one is only for the pointer. */}
                    <Link
                      to="/products/$slug"
                      params={{ slug: p.slug }}
                      onClick={close}
                      tabIndex={-1}
                      aria-hidden="true"
                    >
                      <ProductThumb product={p} colour={l.colour} />
                    </Link>
                    <div>
                      <Link
                        to="/products/$slug"
                        params={{ slug: p.slug }}
                        className="bag-line-name"
                        onClick={close}
                      >
                        {p.name}
                      </Link>
                      <p>
                        {l.colour}, size {l.size}
                      </p>
                      <div className="bag-line-controls">
                        <Quantity
                          value={l.quantity}
                          onChange={(n) => store.quantity(lineKey(l), n)}
                          max={Math.max(1, lineLimit(inStock))}
                        />
                        <button
                          type="button"
                          className="quiet-link"
                          aria-label={`Remove ${p.name}, ${l.colour}, size ${l.size}`}
                          onClick={() => store.remove(lineKey(l))}
                        >
                          Remove
                        </button>
                      </div>
                      {l.quantity > inStock && (
                        <p className="field-error" role="status">
                          {inStock === 0
                            ? "Out of stock. Please remove this item."
                            : `Only ${inStock} left in this size. Please reduce the quantity.`}
                        </p>
                      )}
                    </div>
                    <b>{money(p.price * l.quantity)}</b>
                  </li>
                );
              })}
            </ul>
            <div className="bag-foot">
              <p className="bag-total">
                <span>Total{t.shipping ? " with shipping" : ""}</span>
                <b key={t.total}>{money(t.total)}</b>
              </p>
              <Button size="lg" asChild>
                <Link to="/checkout" onClick={close}>
                  Check out
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/cart" onClick={close}>
                  View bag
                </Link>
              </Button>
            </div>
          </>
        ) : (
          <div className="empty-state">
            <span className="empty-mark" aria-hidden="true" />
            <h2>Your bag is empty</h2>
            <p>Pick a tee, pick a size, and it will show up here.</p>
            <Button size="lg" asChild>
              <Link to="/shop" onClick={close}>
                Shop all tees
              </Link>
            </Button>
          </div>
        )}
      </Modal>
    </BagContext.Provider>
  );
}
