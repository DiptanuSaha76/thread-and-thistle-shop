import { useState } from "react";
import { SlidersHorizontal, LayoutGrid, List, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Breadcrumb, CatalogueStatus, ProductGrid, Modal } from "./shared";
import {
  products,
  sizes,
  money,
  stock,
  shopSettings,
  colourHex,
  productColours,
  productSizes,
  variants,
} from "@/lib/store/catalogue";
import {
  designPairs,
  lightName,
  teeFacts,
  teeViews,
  type TeeLight,
  type TeeView,
} from "@/lib/store/tees";
import { useStore } from "@/lib/store/state";

const PAGE = 12;

export function Listing({
  collection = "All tees",
  colour,
  light,
  onLight,
}: {
  collection?: string;
  /** Colour filter to start with. */
  colour?: string;
  /** Night or day tees only; kept in the address when `onLight` is given. */
  light?: TeeLight | undefined;
  onLight?: (light: TeeLight | undefined) => void;
}) {
  const store = useStore();
  const max = shopSettings.priceMax,
    min = shopSettings.priceMin,
    on = (f: string) => shopSettings.filters.includes(f);
  const [inStock, setInStock] = useState(false),
    [topRated, setTopRated] = useState(false),
    [onSale, setOnSale] = useState(false);
  const [selectedSizes, setSizes] = useState<string[]>([]),
    [selectedColours, setColours] = useState<string[]>(colour ? [colour] : []),
    [selectedWeights, setWeights] = useState<string[]>([]),
    [categories, setCategories] = useState<string[]>([]),
    [price, setPrice] = useState(Infinity),
    [sort, setSort] = useState("Featured"),
    [list, setList] = useState(false),
    [view, setView] = useState<TeeView>("print"),
    [ownLight, setOwnLight] = useState<TeeLight>(),
    [sheet, setSheet] = useState(""),
    [page, setPage] = useState(1);
  const lit = onLight ? light : ownLight;
  const chooseLight = (next: TeeLight | undefined) => {
    (onLight ?? setOwnLight)(next);
    setPage(1);
  };
  const toggle = (value: string, values: string[], set: (v: string[]) => void) => {
    set(values.includes(value) ? values.filter((x) => x !== value) : [...values, value]);
    setPage(1);
  };
  const clear = () => {
    setSizes([]);
    setColours([]);
    setWeights([]);
    setCategories([]);
    setPrice(Infinity);
    setInStock(false);
    setTopRated(false);
    setOnSale(false);
    setPage(1);
  };
  const filtered = products
    .filter(
      (p) =>
        p.price <= price &&
        (!lit || teeFacts(p).light === lit) &&
        (!categories.length || categories.includes(p.category)) &&
        (!selectedColours.length || productColours(p).some((c) => selectedColours.includes(c))) &&
        (!selectedWeights.length || selectedWeights.includes(String(teeFacts(p).gsm))) &&
        (!selectedSizes.length ||
          selectedSizes.some((s) => productColours(p).some((c) => stock(p, c, s) > 0))) &&
        (!inStock ||
          productColours(p).some((c) => productSizes(p).some((s) => stock(p, c, s) > 0))) &&
        (!topRated || p.rating >= 4.5) &&
        (!onSale || (!!p.compareAt && p.compareAt > p.price)),
    )
    .sort((a, b) =>
      sort === "Price: Low to High"
        ? a.price - b.price
        : sort === "Price: High to Low"
          ? b.price - a.price
          : sort === "Top Rated"
            ? b.rating - a.rating
            : sort === "Newest"
              ? products.indexOf(b) - products.indexOf(a)
              : products.indexOf(a) - products.indexOf(b),
    );
  const count =
    selectedSizes.length +
    selectedColours.length +
    selectedWeights.length +
    categories.length +
    (price < max ? 1 : 0) +
    +inStock +
    +topRated +
    +onSale;

  // Only offer what the shop has: colours, weights and categories with at least one tee.
  const tally = (values: string[]) => {
    const n = new Map<string, number>();
    values.forEach((v) => n.set(v, (n.get(v) ?? 0) + 1));
    return n;
  };
  const colourCount = tally(products.flatMap(productColours));
  const weightCount = tally(products.flatMap((p) => teeFacts(p).gsm ?? []).map(String));
  const categoryCount = tally(products.map((p) => p.category));
  const hexOf = (name: string) =>
    [...variants.values()].flat().find((v) => v.colour === name)?.hex ?? colourHex(name);
  const weights = products.flatMap((p) => teeFacts(p).gsm ?? []);
  const cloth = weights.length
    ? `${Math.min(...weights)} to ${Math.max(...weights)} GSM cotton`
    : "240 GSM premium cotton";
  const paired = designPairs().length > 0;

  const checks = (
    title: string,
    entries: [value: string, amount: number][],
    values: string[],
    set: (v: string[]) => void,
    dot?: (value: string) => string | undefined,
    unit = "",
  ) => (
    <details open>
      <summary>{title}</summary>
      <div className={dot ? "check-list check-list-colours" : "check-list"}>
        {entries.map(([value, amount]) => (
          <label className="check-row" key={value}>
            <input
              type="checkbox"
              checked={values.includes(value)}
              onChange={() => toggle(value, values, set)}
              style={dot && { backgroundColor: dot(value) }}
            />
            <span>
              {value}
              {unit}
            </span>
            <small aria-label={`${amount} ${amount === 1 ? "tee" : "tees"}`}>{amount}</small>
          </label>
        ))}
      </div>
    </details>
  );
  const flag = (label: string, value: boolean, set: (v: boolean) => void) => (
    <label className="check-row">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => {
          set(e.target.checked);
          setPage(1);
        }}
      />
      {label}
    </label>
  );
  const filters = (
    <div className="filter-groups">
      <div className="filter-heading">
        <b>{count > 0 ? `${count} applied` : "None applied"}</b>
        <button type="button" className="quiet-link" onClick={clear}>
          Clear all
        </button>
      </div>
      {on("Category") &&
        categoryCount.size > 1 &&
        checks("Category", [...categoryCount], categories, setCategories)}
      {on("Size") && (
        <details open>
          <summary>Size</summary>
          <div className="size-row">
            {sizes.map((s) => (
              <button
                type="button"
                key={s}
                aria-pressed={selectedSizes.includes(s)}
                onClick={() => toggle(s, selectedSizes, setSizes)}
              >
                {s}
              </button>
            ))}
          </div>
        </details>
      )}
      {on("Color") &&
        checks(
          "Colour",
          [...colourCount].sort(([a], [b]) => a.localeCompare(b)),
          selectedColours,
          setColours,
          hexOf,
        )}
      {weightCount.size > 1 &&
        checks(
          "Weight",
          [...weightCount].sort(([a], [b]) => Number(a) - Number(b)),
          selectedWeights,
          setWeights,
          undefined,
          " GSM",
        )}
      {on("Price") && (
        <details open>
          <summary>Highest price</summary>
          <input
            className="price-range"
            aria-label="Maximum price"
            type="range"
            min={min}
            max={max}
            step="10"
            value={Math.min(price, max)}
            onChange={(e) => {
              setPrice(Number(e.target.value));
              setPage(1);
            }}
          />
          <div className="range-labels">
            <span>{money(min)}</span>
            <span>{money(Math.min(price, max))}</span>
          </div>
        </details>
      )}
      {(on("Availability") || on("Rating") || on("On Sale")) && (
        <details open>
          <summary>More filters</summary>
          {on("Availability") && flag("In stock only", inStock, setInStock)}
          {on("Rating") && flag("Rated 4.5+", topRated, setTopRated)}
          {on("On Sale") && flag("On sale", onSale, setOnSale)}
        </details>
      )}
    </div>
  );
  const only = selectedColours.length === 1 ? selectedColours[0]! : null;
  const title = only ?? (lit ? `${lightName(lit)} tees` : collection);
  const pages = Math.ceil(filtered.length / PAGE);
  const goTo = (n: number) => {
    setPage(n);
    window.scrollTo({ top: 0 });
  };
  return (
    <>
      <section className="shop-head container">
        <Breadcrumb name={title} />
        <h1>{title}</h1>
        <p>
          {store.catalogueReady
            ? `${filtered.length} ${filtered.length === 1 ? "tee" : "tees"} in ${cloth}`
            : "Cotton tees, delivered across India"}
        </p>
      </section>
      <div className="shop-bar">
        <div className="container">
          <Button variant="outline" onClick={() => setSheet("Filters")} aria-haspopup="dialog">
            <SlidersHorizontal />
            Filter{count > 0 && ` (${count})`}
          </Button>
          {paired && (
            <div className="choice-row" role="group" aria-label="Which tees">
              {([undefined, "night", "day"] as const).map((id) => (
                <button
                  key={id ?? "all"}
                  type="button"
                  aria-pressed={lit === id}
                  onClick={() => chooseLight(id)}
                >
                  {id ? lightName(id) : "All"}
                </button>
              ))}
            </div>
          )}
          {paired && (
            <div className="choice-row" role="group" aria-label="Show every tee from">
              {teeViews.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {count > 0 && (
            <button type="button" className="quiet-link" onClick={clear}>
              Clear all
            </button>
          )}
          <div className="shop-bar-end">
            <select
              className="field sort-select"
              aria-label="Sort products"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              {["Featured", "Newest", "Price: Low to High", "Price: High to Low", "Top Rated"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
            <div className="choice-row view-toggle">
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={!list}
                onClick={() => setList(false)}
              >
                <LayoutGrid />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={list}
                onClick={() => setList(true)}
              >
                <List />
              </button>
            </div>
          </div>
        </div>
      </div>
      <section className="container shop-main" aria-label="Products">
        {!products.length ? (
          <CatalogueStatus count={8} empty="No products are currently available." />
        ) : filtered.length ? (
          <ProductGrid
            items={filtered.slice((page - 1) * PAGE, page * PAGE)}
            showSwatches
            list={list}
            view={view}
            prefer={only ?? undefined}
          />
        ) : (
          <div className="empty-state">
            <span className="empty-mark" aria-hidden="true" />
            <h2>No tees match those filters</h2>
            <p>Remove one or two, or start again.</p>
            <Button onClick={clear}>Clear filters</Button>
          </div>
        )}
        {pages > 1 && (
          <nav className="pagination" aria-label="Product pages">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous page"
              disabled={page === 1}
              onClick={() => goTo(page - 1)}
            >
              <ChevronLeft />
            </Button>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <Button
                key={n}
                variant={n === page ? "default" : "outline"}
                size="icon"
                aria-label={`Page ${n}`}
                aria-current={n === page ? "page" : undefined}
                onClick={() => goTo(n)}
              >
                {n}
              </Button>
            ))}
            <Button
              variant="outline"
              size="icon"
              aria-label="Next page"
              disabled={page >= pages}
              onClick={() => goTo(page + 1)}
            >
              <ChevronRight />
            </Button>
          </nav>
        )}
      </section>
      <Modal
        open={!!sheet}
        onOpenChange={(o) => {
          if (!o) setSheet("");
        }}
        title="Filter"
        drawer
        className="filter-drawer"
      >
        {filters}
        <div className="filter-foot">
          <Button size="lg" className="full-button" onClick={() => setSheet("")}>
            Show {filtered.length} {filtered.length === 1 ? "tee" : "tees"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
