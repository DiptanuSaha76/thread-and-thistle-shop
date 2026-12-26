import {
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import { Heart, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useStore } from "@/lib/store/state";
import {
  products,
  money,
  imageFor,
  colourHex,
  productColours,
  productSizes,
  shopSettings,
  stock,
  totals,
  variants,
  type Product,
} from "@/lib/store/catalogue";
import {
  cardPictures,
  designLabel,
  pictureAlt,
  teeFacts,
  toPicture,
  type Picture,
  type TeeView,
} from "@/lib/store/tees";
import { crossIn, useMotion } from "@/lib/motion";
import { useBag } from "./bag-drawer";

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  drawer = false,
  full = false,
  closeOnLink = false,
  className = "",
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  drawer?: boolean;
  /** Fills the width from the top of the screen (menu, search, wishlist). */
  full?: boolean;
  /** Close when a link inside is followed, also when it leads to the page already open. */
  closeOnLink?: boolean;
  className?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        placement={drawer ? "drawer" : full ? "full" : "center"}
        className={`store-modal ${drawer ? "store-drawer" : ""} ${className}`}
        onClick={(e) => {
          if (closeOnLink && (e.target as HTMLElement).closest("a")) onOpenChange(false);
        }}
        onInteractOutside={(e) => {
          // "Undo" on a message is part of what the dialog is doing, so it must not close it.
          if ((e.target as Element | null)?.closest("[data-sonner-toaster]")) e.preventDefault();
        }}
      >
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className={description ? "" : "sr-only"}>
          {description ?? "THE YEARTH STORE"}
        </DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function Breadcrumb({ name }: { name: string }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      <span aria-hidden="true">/</span>
      <Link to="/shop">Shop</Link>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{name}</span>
    </nav>
  );
}

/** The exact cloth colour of a product, falling back to the shop's colour of that name. */
const clothHex = (name: string, product?: Product) =>
  (product && variants.get(product.id)?.find((v) => v.colour === name)?.hex) ?? colourHex(name);

export function Swatches({
  selected,
  onChange,
  product,
  names,
}: {
  selected: string;
  onChange: (s: string) => void;
  product?: Product;
  names: readonly string[];
}) {
  return (
    <div className="swatches">
      {names.map((name) => (
        <button
          key={name}
          type="button"
          className="swatch"
          style={{ backgroundColor: clothHex(name, product) }}
          aria-label={`Select ${name}`}
          title={name}
          aria-pressed={selected === name}
          onClick={() => onChange(name)}
        />
      ))}
    </div>
  );
}

export function Quantity({
  value,
  onChange,
  max = 10,
}: {
  value: number;
  onChange: (n: number) => void;
  /** Highest value the + button allows (e.g. the stock left). */
  max?: number;
}) {
  const previous = useRef(value);
  const direction = value >= previous.current ? "up" : "down";
  previous.current = value;
  return (
    <div className="quantity">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </button>
      <span aria-live="polite" className="quantity-value">
        <span key={value} data-direction={direction}>
          {value}
        </span>
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}

/** Small product picture for the bag, the summary and past orders. */
export function ProductThumb({
  product,
  colour,
  fallback,
}: {
  product: Product | undefined;
  colour: string;
  /** Used when the product is no longer in the shop. */
  fallback?: string | undefined;
}) {
  const src = product ? toPicture(imageFor(product, colour)).small : fallback;
  return (
    <span className="product-thumb">
      {src && <img src={src} alt="" width={96} height={120} loading="lazy" />}
    </span>
  );
}

/** Lets the pressed card's picture grow into the product page's first picture (View Transitions). */
function shareStage(e: MouseEvent<HTMLElement>) {
  const card = e.currentTarget.closest(".tee-card")?.querySelector<HTMLElement>(".tee-frame");
  if (!card) return;
  document.querySelectorAll<HTMLElement>("[data-stage]").forEach((el) => {
    el.style.viewTransitionName = "none";
  });
  card.style.viewTransitionName = "product-stage";
}

export function WishButton({ product }: { product: Product }) {
  const store = useStore();
  const saved = store.wishlist.includes(product.id);
  return (
    <button
      type="button"
      className="wish-control"
      aria-label={`${saved ? "Remove from" : "Add to"} wishlist: ${product.name}`}
      aria-pressed={saved}
      onClick={() => store.wish(product.id)}
    >
      <Heart />
    </button>
  );
}

export function Price({ product }: { product: Product }) {
  const sale = !!product.compareAt && product.compareAt > product.price;
  return (
    <span className="price">
      {money(product.price)}
      {sale && (
        <s>
          <span className="sr-only">Usual price </span>
          {money(product.compareAt!)}
        </s>
      )}
    </span>
  );
}

const cardSizes = "(max-width: 767px) 50vw, (max-width: 1279px) 33vw, 25vw";
function CardPicture({
  picture,
  alt,
  eager = false,
  className,
}: {
  picture: Picture;
  alt: string;
  eager?: boolean;
  className: string;
}) {
  const sized = picture.small !== picture.src;
  return (
    <img
      className={className}
      src={sized ? picture.small : picture.src}
      {...(sized
        ? { srcSet: `${picture.small} 640w, ${picture.src} 1600w`, sizes: cardSizes }
        : {})}
      alt={alt}
      width={640}
      height={800}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
    />
  );
}

/**
 * A mouse crossing the card draws the line across it: the other side of the tee is uncovered
 * between the edge where the mouse came in and where it is now.
 */
function crossCard(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const el = e.currentTarget;
  const box = el.getBoundingClientRect();
  const x = Math.max(0, Math.min(100, ((e.clientX - box.left) / box.width) * 100));
  if (e.type === "pointerenter") {
    const from = x < 50 ? "left" : "right";
    el.dataset["from"] = from;
    el.style.setProperty("--l", from === "left" ? "0%" : "100%");
    el.style.setProperty("--r", from === "left" ? "100%" : "0%");
    void el.offsetWidth; // start from the edge the mouse came in at
    el.dataset["cross"] = "";
  }
  if (e.type === "pointerleave") {
    delete el.dataset["cross"];
    el.style.setProperty(el.dataset["from"] === "left" ? "--r" : "--l", "100%");
    return;
  }
  // Past two thirds of the way the other side is shown whole.
  const seen = el.dataset["from"] === "left" ? x : 100 - x;
  const rest = seen > 66 ? 0 : 100 - seen;
  el.style.setProperty("--x", `${x}%`);
  el.toggleAttribute("data-whole", rest === 0);
  el.style.setProperty(el.dataset["from"] === "left" ? "--r" : "--l", `${rest}%`);
}

export function ProductCard({
  product,
  showSwatches = false,
  prefer,
  view = "print",
  index = 0,
  eager = false,
}: {
  product: Product;
  showSwatches?: boolean;
  /** Show this colour first if the product comes in it (e.g. the colour being filtered by). */
  prefer?: string | undefined;
  view?: TeeView;
  index?: number;
  eager?: boolean;
}) {
  const { addAndShow } = useBag();
  const frame = useRef<HTMLDivElement>(null);
  const names = productColours(product);
  const [colour, setColour] = useState(prefer && names.includes(prefer) ? prefer : product.colour);
  const [quick, setQuick] = useState(false);
  const base = cardPictures(product, view);
  // Another colour of the same product has its own single picture.
  const own = imageFor(product, colour);
  const shown = colour === product.colour ? base.shown : toPicture(own);
  const under = colour === product.colour ? base.under : undefined;
  // The picture shown before this one stays underneath while the new one crosses it.
  const past = useRef<{ now: Picture | undefined; was: Picture | undefined }>({
    now: shown,
    was: undefined,
  });
  if (past.current.now?.src !== shown?.src) past.current = { now: shown, was: past.current.now };
  const was = past.current.was;
  const sizeList = productSizes(product);
  const soldOut = !names.some((c) => sizeList.some((s) => stock(product, c, s) > 0));
  const { light, gsm } = teeFacts(product);
  const label = designLabel(product);
  return (
    <article className="tee-card" data-tee={light ?? undefined}>
      <div className="tee-frame" ref={frame}>
        <Link
          to="/products/$slug"
          params={{ slug: product.slug }}
          onClick={shareStage}
          className="tee-link"
          style={{ "--i": index } as CSSProperties}
          {...(under
            ? { onPointerEnter: crossCard, onPointerMove: crossCard, onPointerLeave: crossCard }
            : {})}
        >
          {was && <CardPicture className="tee-was" picture={was} alt="" />}
          {shown && (
            <CardPicture
              key={shown.src}
              className={was ? "tee-picture is-crossing" : "tee-picture"}
              picture={shown}
              alt={pictureAlt(product, shown, 0)}
              eager={eager}
            />
          )}
          {under && <CardPicture className="tee-under" picture={under} alt="" />}
        </Link>
        {(product.badge || soldOut) && (
          <span className="tee-badge">{soldOut ? "Sold out" : product.badge}</span>
        )}
        <WishButton product={product} />
        {!soldOut && (
          <div
            className="quick-add"
            data-open={quick || undefined}
            onKeyDown={(e) => e.key === "Escape" && setQuick(false)}
          >
            <button
              type="button"
              className="quick-toggle"
              aria-expanded={quick}
              aria-label={`Quick add ${product.name}`}
              onClick={() => setQuick(!quick)}
            >
              <Plus />
            </button>
            <div className="quick-sizes" role="group" aria-label={`Add ${product.name} in size`}>
              {sizeList.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={stock(product, colour, s) === 0}
                  aria-label={`Add size ${s} to bag`}
                  onClick={() => {
                    setQuick(false);
                    addAndShow(
                      { productId: product.id, colour, size: s, quantity: 1 },
                      { from: frame.current?.querySelector("img") },
                    );
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="tee-meta">
        <Link
          className="product-name"
          to="/products/$slug"
          params={{ slug: product.slug }}
          onClick={shareStage}
        >
          {product.name}
        </Link>
        <Price product={product} />
        {(label || gsm) && (
          <p className="tee-facts">{[label, gsm && `${gsm} GSM`].filter(Boolean).join(", ")}</p>
        )}
        {product.reviews > 0 && (
          <p className="rating">
            {product.rating} out of 5 <span>({product.reviews})</span>
          </p>
        )}
        {showSwatches && names.length > 1 && (
          <Swatches selected={colour} onChange={setColour} product={product} names={names} />
        )}
      </div>
    </article>
  );
}

export function ProductGrid({
  items,
  showSwatches = false,
  list = false,
  prefer,
  view = "print",
  className = "",
}: {
  items: Product[];
  prefer?: string | undefined;
  showSwatches?: boolean;
  list?: boolean;
  view?: TeeView;
  className?: string;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const ids = items.map((p) => p.id).join("|");
  // Night tees open towards the left and day tees towards the right, so a pair opens from the
  // line between them.
  useMotion(
    grid,
    (root) => {
      const first = root.getBoundingClientRect().top < window.innerHeight * 0.9;
      if (root.closest("[role=dialog]") || first) return;
      crossIn(root.querySelectorAll(".tee-frame"), (el) =>
        el.closest<HTMLElement>(".tee-card")?.dataset["tee"] === "night" ? "left" : "right",
      );
    },
    [ids, list],
  );
  return (
    <div ref={grid} className={`product-grid ${list ? "list-view" : ""} ${className}`}>
      {items.map((p, i) => (
        <ProductCard
          key={`${p.id}-${prefer ?? ""}`}
          product={p}
          showSwatches={showSwatches}
          prefer={prefer}
          view={view}
          index={i}
          eager={i < 2}
        />
      ))}
    </div>
  );
}

/** Placeholder cards while the catalogue loads, or a message when there is nothing to show. */
export function CatalogueStatus({ count = 4, empty }: { count?: number; empty: string }) {
  const store = useStore();
  if (!store.catalogueReady)
    return (
      <div className="product-grid" role="status">
        <span className="sr-only">Loading products…</span>
        {Array.from({ length: count }, (_, i) => (
          <div className="card-skeleton" key={i} aria-hidden="true">
            <span />
            <i />
            <i />
          </div>
        ))}
      </div>
    );
  return (
    <p className="info-note" role="status">
      {store.catalogueError
        ? "We couldn't load products right now. Please refresh the page."
        : empty}
    </p>
  );
}

export function SectionHeading({
  title,
  children,
  link = true,
}: {
  title: string;
  children?: ReactNode;
  link?: boolean;
}) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {link && (
        <Link to="/shop" className="text-link">
          See all {products.length || ""} tees
        </Link>
      )}
    </div>
  );
}

/** More tees, those from the same light first. */
export function Related({ exclude }: { exclude?: string }) {
  const current = products.find((p) => p.id === exclude);
  const light = current && teeFacts(current).light;
  const start = current ? products.indexOf(current) : -1;
  const after = [...products.slice(start + 1), ...products.slice(0, Math.max(0, start))];
  const items = [
    ...after.filter((p) => light && teeFacts(p).light === light),
    ...after.filter((p) => !light || teeFacts(p).light !== light),
  ].slice(0, 4);
  if (!items.length) return null;
  return (
    <section className="container related">
      <SectionHeading title={light ? `More ${light} tees` : "More tees"} />
      <ProductGrid items={items} />
    </section>
  );
}

/** Store promises that already appear in the store's policies. */
export function Benefits() {
  return (
    <ul className="benefits">
      <li>Cash on Delivery</li>
      <li>Delivery across India</li>
      <li>7 days easy returns and exchanges</li>
      <li>Free shipping above {money(shopSettings.freeShippingThreshold)}</li>
    </ul>
  );
}

export function Summary({ children, items = false }: { children?: ReactNode; items?: boolean }) {
  const { cart, promoPercent } = useStore();
  const t = totals(cart, promoPercent);
  return (
    <aside className="summary" aria-label="Order summary">
      <div className="summary-head">
        <h2>Order summary</h2>
        {items && <Link to="/cart">Edit bag</Link>}
      </div>
      {items && (
        <ul className="summary-items">
          {cart.map((l, i) => {
            const p = products.find((item) => item.id === l.productId);
            return (
              p && (
                <li key={i}>
                  <ProductThumb product={p} colour={l.colour} />
                  <div>
                    <b>{p.name}</b>
                    <small>
                      {l.colour}, size {l.size}, qty {l.quantity}
                    </small>
                  </div>
                  <span>{money(p.price * l.quantity)}</span>
                </li>
              )
            );
          })}
        </ul>
      )}
      <dl>
        <div>
          <dt>Subtotal</dt>
          <dd>{money(t.subtotal)}</dd>
        </div>
        <div>
          <dt>Shipping</dt>
          <dd>{t.shipping ? money(t.shipping) : "Free"}</dd>
        </div>
        {t.discount > 0 && (
          <div>
            <dt>Discount ({promoPercent}%)</dt>
            <dd>−{money(t.discount)}</dd>
          </div>
        )}
        <div className="summary-total">
          <dt>Total</dt>
          <dd key={t.total}>{money(t.total)}</dd>
        </div>
      </dl>
      {children}
    </aside>
  );
}
