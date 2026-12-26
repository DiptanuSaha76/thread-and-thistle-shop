import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { LineStage } from "../line";
import { setLight } from "@/lib/light";
import { money, products } from "@/lib/store/catalogue";
import { designPairs, teeFacts, type TeeLight } from "@/lib/store/tees";
import { useStore } from "@/lib/store/state";
import nightWide from "@/assets/hero/night.webp";
import nightPhone from "@/assets/hero/night-phone.webp";
import nightFigure from "@/assets/hero/night-figure.webp";
import nightFigurePhone from "@/assets/hero/night-figure-phone.webp";
import dayWide from "@/assets/hero/day.webp";
import dayPhone from "@/assets/hero/day-phone.webp";
import dayFigure from "@/assets/hero/day-figure.webp";
import dayFigurePhone from "@/assets/hero/day-figure-phone.webp";

/** Keeps the line's height until the catalogue arrives. */
const HOLD = "\u00a0";
const PHONE = "(max-width: 767px)";
/** Fetched early by the homepage route: these are the first thing a visitor sees. */
export const heroPreloads = [
  { href: nightPhone, media: PHONE },
  { href: dayPhone, media: PHONE },
  { href: nightWide, media: "(min-width: 768px)" },
  { href: dayWide, media: "(min-width: 768px)" },
];

const sides = {
  night: {
    wide: nightWide,
    phone: nightPhone,
    figure: nightFigure,
    figurePhone: nightFigurePhone,
    alt: "Seen from behind in a dark concrete studio: the Dark Matter tee, black, with an eclipse over stone monoliths",
    slug: "dark-matter",
    name: "Dark Matter",
    by: "by night",
  },
  day: {
    wide: dayWide,
    phone: dayPhone,
    figure: dayFigure,
    figurePhone: dayFigurePhone,
    alt: "Seen from behind in full sun against a concrete wall: the Solar Drift 1994 tee, faded charcoal, with a desert sunrise",
    slug: "solar-drift-1994",
    name: "Solar Drift",
    by: "by day",
  },
} as const;

/** One half of the hero, drawn in full: the line decides how much of it is seen. */
function Side({ light }: { light: TeeLight }) {
  const side = sides[light];
  const product = products.find((p) => p.slug === side.slug);
  const gsm = product && teeFacts(product).gsm;
  const tee = (
    <div className="hero-tee">
      <p className="hero-name">
        {side.name}
        <br />
        {side.by}
      </p>
      <p className="hero-price">
        {product ? [money(product.price), gsm && `${gsm} GSM`].filter(Boolean).join(", ") : HOLD}
      </p>
      <Button size="lg" asChild>
        {product ? (
          <Link to="/products/$slug" params={{ slug: product.slug }}>
            View tee
          </Link>
        ) : (
          <Link to="/shop">Shop tees</Link>
        )}
      </Button>
    </div>
  );
  const set = (
    <div className="hero-tee hero-set">
      <p className="hero-name">
        All the
        <br />
        {light} tees
      </p>
      <p className="hero-price">
        {designPairs().length ? `${designPairs().length} designs` : HOLD}
      </p>
      <Button size="lg" variant="outline" asChild>
        <Link to="/shop" search={designPairs().length ? { light } : {}}>
          Shop {light}
        </Link>
      </Button>
    </div>
  );
  return (
    <div className="hero-side">
      <div className="hero-photo">
        <picture className="hero-plate">
          <source media={PHONE} srcSet={side.phone} width={900} height={1454} />
          <img
            src={side.wide}
            alt={side.alt}
            width={2560}
            height={1440}
            fetchPriority="high"
            draggable={false}
          />
        </picture>
        <p className="hero-word" aria-hidden="true">
          <span>
            <i>Y</i>
            <i>E</i>
            <i>A</i>
          </span>
          <span>
            <i>R</i>
            <i>T</i>
            <i>H</i>
          </span>
        </p>
        <picture className="hero-plate hero-figure">
          <source media={PHONE} srcSet={side.figurePhone} width={720} height={600} />
          <img src={side.figure} alt="" width={1200} height={1000} draggable={false} />
        </picture>
      </div>
      <div className="hero-copy">
        {light === "night" ? tee : set}
        {light === "night" ? set : tee}
      </div>
    </div>
  );
}

/**
 * One figure, two tees: design 03 on either side of the line. Pulled all the way across, the line
 * changes the light of the whole shop.
 */
export function Hero() {
  useStore(); // draws again when the catalogue arrives
  return (
    <section className="hero" aria-label="Design 03, by night and by day">
      <h1 className="sr-only">
        YEARTH: heavyweight graphic tees, every design made once for night and once for day
      </h1>
      <LineStage
        className="hero-stage"
        label="Move between night and day"
        night={<Side light="night" />}
        day={<Side light="day" />}
        intro
        lean
        onRest={(p) => {
          if (p === 100) setLight("night", { sweep: false });
          if (p === 0) setLight("day", { sweep: false });
        }}
      />
    </section>
  );
}
