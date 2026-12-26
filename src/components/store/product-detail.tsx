import { useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Truck, Check, MapPin, LoaderCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Breadcrumb, Swatches, Quantity, Related, Modal, Price, WishButton } from "./shared";
import { useBag } from "./bag-drawer";
import { Gallery } from "./gallery";
import { LineStage } from "./line";
import { useStore } from "@/lib/store/state";
import { inBagAfter, MAX_PER_LINE, remainingFor } from "@/lib/store/bag";
import { Reviews } from "./reviews";
import { checkShippingServiceability } from "@/lib/shipping/functions";
import {
  imageFor,
  measurements,
  money,
  productColours,
  productSizes,
  shopSettings,
  sizes,
  stock,
  type Product,
} from "@/lib/store/catalogue";
import { designLabel, otherLight, pictureAlt, pictures, teeFacts } from "@/lib/store/tees";

/** The same design number in the other light, with the line between the two. */
function OtherLight({ product, other }: { product: Product; other: Product }) {
  const { design, light } = teeFacts(product);
  const night = light === "night" ? product : other;
  const day = light === "night" ? other : product;
  const side = (tee: Product) => {
    const picture = pictures(tee)[0];
    return (
      picture && (
        <img
          className="line-picture"
          src={picture.src}
          alt={pictureAlt(tee, picture, 0)}
          width={1600}
          height={2000}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      )
    );
  };
  return (
    <section className="container other-light">
      <LineStage
        label={`Compare ${night.name} and ${day.name}`}
        start={50}
        night={side(night)}
        day={side(day)}
      />
      <div>
        <h2>
          Design {design} by {light === "night" ? "day" : "night"}
        </h2>
        <p>
          Every design number has two tees. The {light === "night" ? "day" : "night"} one is called{" "}
          {other.name}. {other.description}
        </p>
        <Button size="lg" variant="outline" asChild>
          <Link to="/products/$slug" params={{ slug: other.slug }}>
            View {other.name}
          </Link>
        </Button>
      </div>
    </section>
  );
}

export function ProductDetail({ product }: { product: Product }) {
  const store = useStore(),
    navigate = useNavigate();
  const [colour, setColour] = useState(product.colour),
    [size, setSize] = useState(""),
    [quantity, setQuantity] = useState(1),
    [error, setError] = useState(""),
    [guide, setGuide] = useState(false);

  const checkServiceability = useServerFn(checkShippingServiceability);
  const [pin, setPin] = useState(""),
    [pinError, setPinError] = useState(""),
    [checkingPin, setCheckingPin] = useState(false),
    [pinQuotes, setPinQuotes] = useState<{
      pickupPincode: string;
      deliveryPincode: string;
      weightKg: number;
      parcelEstimate: { weightKg: number; lengthCm: number; breadthCm: number; heightCm: number };
      couriers: Array<{
        courierId: number;
        courierName: string;
        rate: number | null;
        estimatedDays: string | null;
        etd: string | null;
        codAvailable: boolean;
      }>;
    } | null>(null);

  const productSizeList = productSizes(product);
  const colourNames = productColours(product);
  const inStock = size ? stock(product, colour, size) : 0;
  // Before a size is chosen, the tee counts as available if any size of this colour is.
  const available = size ? inStock > 0 : productSizeList.some((s) => stock(product, colour, s) > 0);
  const facts = teeFacts(product);
  const other = otherLight(product);
  const fit = facts.specs.find(([label]) => label.toLowerCase() === "fit")?.[1];

  const { addAndShow } = useBag();
  const page = useRef<HTMLDivElement>(null);
  const sizePicker = useRef<HTMLDivElement>(null);

  const checkPin = async () => {
    if (!/^[1-9]\d{5}$/.test(pin)) {
      setPinError("Please enter a valid 6-digit PIN code.");
      setPinQuotes(null);
      return;
    }

    setPinError("");
    setPinQuotes(null);
    setCheckingPin(true);
    try {
      const result = await checkServiceability({
        data: {
          deliveryPincode: pin,
          cod: true,
          items: [{ productId: product.id, quantity: pick }],
          declaredValue: product.price * pick,
        },
      });
      setPinQuotes(result);
      if (!result.couriers.length)
        setPinError(
          "No Shiprocket courier is currently available for this PIN code and parcel estimate.",
        );
    } catch (error) {
      setPinError(
        error instanceof Error ? error.message : "Delivery availability could not be checked.",
      );
    } finally {
      setCheckingPin(false);
    }
  };

  // How many more of this colour/size can go in the bag (stock and the per-item limit,
  // minus what is already there). The picker never offers more than that.
  const left = size
    ? remainingFor(
        store.cart,
        { productId: product.id, colour, size },
        stock(product, colour, size),
      )
    : MAX_PER_LINE;
  const pick = Math.max(1, Math.min(quantity, left));
  /** The gallery picture on screen, which is the one thrown into the bag. */
  const pictureInView = () =>
    [...(page.current?.querySelectorAll<HTMLElement>(".gallery-frame img") ?? [])].find((el) => {
      const box = el.getBoundingClientRect();
      return box.right > 40 && box.left < window.innerWidth / 2 && box.bottom > 120;
    });
  const add = (buy = false) => {
    if (!size) {
      setError("Choose a size first.");
      sizePicker.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      sizePicker.current
        ?.querySelector<HTMLElement>("button:not(:disabled)")
        ?.focus({ preventScroll: true });
      return;
    }
    if (!available) return;
    const line = { productId: product.id, colour, size, quantity: pick };
    // Buy now makes sure the item is in the bag; it does not add a second one.
    setError("");
    if (!buy) {
      addAndShow(line, { from: pictureInView() });
      return;
    }
    const outcome = store.add(line, { mode: "ensure" });
    if (inBagAfter(outcome)) navigate({ to: "/checkout" });
  };

  const saving =
    product.compareAt && product.compareAt > product.price
      ? Math.round((1 - product.price / product.compareAt) * 100)
      : 0;
  const shipsFree = product.price > shopSettings.freeShippingThreshold;
  const notes: [title: string, text: string][] = [
    ...(facts.specs.length
      ? []
      : ([
          [
            "Fabric and make",
            "100% premium cotton. 240 GSM heavyweight fabric with a clean crew neck and dropped shoulders.",
          ],
        ] as [string, string][])),
    [
      "Size and fit",
      fit
        ? /regular/i.test(fit)
          ? `${fit} fit. Choose your usual size.`
          : `${fit}. Choose your usual size for this fit, or size down for a closer one.`
        : "Relaxed oversized silhouette. Choose your usual size for an oversized fit, or size down for a closer fit.",
    ],
    [
      "Shipping and returns",
      `Ships in 1–2 days. ${
        shipsFree
          ? "This tee ships free, anywhere in India."
          : `Free shipping on orders above ${money(shopSettings.freeShippingThreshold)}; ${money(shopSettings.shippingFee)} otherwise.`
      } 7 days easy returns and exchanges.`,
    ],
    [
      "Care",
      "Machine wash cold, inside out with similar colours. Do not bleach. Dry in shade. Iron on low heat.",
    ],
  ];

  return (
    <>
      <div
        className="product-page container"
        ref={page}
        style={facts.accent ? ({ "--accent-tee": facts.accent } as CSSProperties) : undefined}
      >
        <Breadcrumb name={product.name} />
        <Gallery
          product={product}
          {...(colour === product.colour ? {} : { colourImage: imageFor(product, colour) })}
        />

        <div className="product-info">
          {product.badge && <p className="info-badge">{product.badge}</p>}
          <div className="product-title">
            <h1>{product.name}</h1>
            <WishButton product={product} />
          </div>
          {facts.design && (
            <p className="product-design">
              <i aria-hidden="true" />
              {designLabel(product)}
              {other && (
                <Link className="quiet-link" to="/products/$slug" params={{ slug: other.slug }}>
                  See {designLabel(other)}
                </Link>
              )}
            </p>
          )}
          {product.reviews > 0 && (
            <p className="detail-rating">
              <a href="#reviews-heading">
                Rated {product.rating} out of 5 from {product.reviews} reviews
              </a>
            </p>
          )}
          <div className="detail-price">
            <Price product={product} />
            {saving > 0 && <span className="saving">{saving}% off</span>}
            <small>Inclusive of all taxes</small>
          </div>
          <p className="product-description">
            {product.description ||
              "Premium oversized t-shirt made with 240 GSM cotton. Designed for everyday comfort with a relaxed fit."}
          </p>

          <div className="variant-group">
            <p>
              Colour <b>{colour}</b>
            </p>
            {colourNames.length > 1 && (
              <Swatches
                product={product}
                names={colourNames}
                selected={colour}
                onChange={setColour}
              />
            )}
          </div>

          <div className="variant-group" ref={sizePicker}>
            <div className="size-label">
              <p>
                Size <b>{size}</b>
              </p>
              <button type="button" className="quiet-link" onClick={() => setGuide(true)}>
                Size guide
              </button>
            </div>
            <div className="size-row" data-error={error ? "" : undefined}>
              {productSizeList.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={stock(product, colour, s) === 0}
                  aria-label={stock(product, colour, s) === 0 ? `${s}, out of stock` : s}
                  aria-pressed={s === size}
                  onClick={() => {
                    setSize(s);
                    setError("");
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="purchase">
            <Quantity value={pick} onChange={setQuantity} max={Math.max(1, left)} />
            <Button size="lg" disabled={!available} onClick={() => add()}>
              {available ? "Add to bag" : "Out of stock"}
            </Button>
            <Button size="lg" variant="outline" disabled={!available} onClick={() => add(true)}>
              Buy now
            </Button>
            <p className="stock" role="status">
              {!available
                ? size
                  ? "This size is out of stock."
                  : "This colour is out of stock."
                : size && inStock <= 5
                  ? `Only ${inStock} left in this size.`
                  : size
                    ? "In stock."
                    : ""}
            </p>
          </div>

          {facts.specs.length > 0 && (
            <dl className="tee-specs">
              {facts.specs.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}

          {/* Live Shiprocket courier serviceability lookup; credentials stay on the server. */}
          <section className="pin-checker" aria-labelledby="pin-checker-title">
            <label id="pin-checker-title" className="pin-checker-label" htmlFor="delivery-pin">
              Check delivery availability
            </label>
            <div className="pin-checker-row">
              <div className={`pin-checker-input-wrap${pinError ? " has-error" : ""}`}>
                <MapPin size={17} aria-hidden="true" />
                <input
                  id="delivery-pin"
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  placeholder="Enter 6-digit PIN code"
                  value={pin}
                  aria-invalid={Boolean(pinError)}
                  aria-describedby={pinError ? "pin-error" : "pin-note"}
                  onChange={(event) => {
                    setPin(event.target.value.replace(/\D/g, "").slice(0, 6));
                    setPinError("");
                    setPinQuotes(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void checkPin();
                    }
                  }}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="pin-check-button"
                disabled={checkingPin}
                onClick={() => void checkPin()}
              >
                {checkingPin ? <LoaderCircle className="pin-spinner" size={16} /> : null}
                {checkingPin ? "Checking…" : "Check PIN"}
              </Button>
            </div>

            {pinError ? (
              <p className="pin-feedback pin-feedback-error" id="pin-error" role="alert">
                <AlertCircle size={15} /> {pinError}
              </p>
            ) : checkingPin ? (
              <div className="pin-loading" role="status" aria-live="polite">
                <span className="pin-loading-track">
                  <span />
                </span>
                <span>Checking courier availability…</span>
              </div>
            ) : pinQuotes ? (
              <div className="pin-result" role="status" aria-live="polite">
                <p className="pin-feedback pin-feedback-success">
                  <Check size={15} /> Delivery serviceability checked for PIN {pin}.
                </p>
                <p className="pin-demo-note" id="pin-note">
                  Pickup PIN {pinQuotes.pickupPincode}. Estimated parcel weight{" "}
                  {pinQuotes.weightKg.toFixed(3)} kg.
                </p>
                {pinQuotes.couriers.slice(0, 3).map((courier) => (
                  <p className="delivery pin-shipping-text" key={courier.courierId}>
                    <Truck size={17} /> {courier.courierName}
                    {courier.estimatedDays ? `, ${courier.estimatedDays} days` : ""}
                    {courier.rate !== null ? `, ₹${courier.rate.toFixed(2)}` : ""}
                  </p>
                ))}
              </div>
            ) : (
              <p className="pin-demo-note" id="pin-note">
                Enter your PIN to check live courier availability and indicative shipping rates.
              </p>
            )}
          </section>

          <div className="product-accordions">
            {notes.map(([title, text]) => (
              <details key={title}>
                <summary>{title}</summary>
                <p>{text}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
      {available && (
        <div className="mobile-buy">
          <span>
            <b>{money(product.price * pick)}</b>
            <small>{size ? `${colour}, ${size}` : colour}</small>
          </span>
          <Button size="lg" onClick={() => add()}>
            {size ? "Add to bag" : "Choose a size"}
          </Button>
        </div>
      )}
      {other && <OtherLight product={product} other={other} />}
      <Reviews product={product} />
      <Related exclude={product.id} />
      <Modal
        open={guide}
        onOpenChange={setGuide}
        title="Size guide"
        description="Measurements in inches."
      >
        <table className="size-table">
          <thead>
            <tr>
              <th>Size</th>
              <th>Chest</th>
              <th>Length</th>
              <th>Shoulder</th>
            </tr>
          </thead>
          <tbody>
            {sizes.map((s, i) => {
              const m = measurements(i);
              return (
                <tr key={s} aria-current={s === size || undefined}>
                  <th scope="row">{s}</th>
                  <td>{m.chest}</td>
                  <td>{m.length}</td>
                  <td>{m.shoulder}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p>
          Most of our tees are cut oversized, so choose your usual size. Measurements are approximate and
          may vary by up to 1 inch.
        </p>
      </Modal>
    </>
  );
}
