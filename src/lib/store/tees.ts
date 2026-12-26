import { products, type Product } from "./catalogue";

/**
 * What a tee's `details` column says about it: one "Label: value" per line, for example
 *
 *   Design: 03
 *   Light: Night
 *   Weight: 260 GSM
 *   Fit: Oversize
 *   Accent: #b3261e
 *
 * Design and Light pair the night tee and the day tee of the same number. Every other line except
 * Accent is shown to customers as written. A product without details simply shows none of this.
 */
export type TeeLight = "night" | "day";
export type TeeFacts = {
  design: string | null;
  light: TeeLight | null;
  /** Fabric weight in grams per square metre. */
  gsm: number | null;
  /** A colour taken from the artwork. */
  accent: string | null;
  specs: [label: string, value: string][];
};

const known = new WeakMap<Product, TeeFacts>();

export function teeFacts(product: Product): TeeFacts {
  const cached = known.get(product);
  if (cached) return cached;
  const facts: TeeFacts = { design: null, light: null, gsm: null, accent: null, specs: [] };
  for (const line of (product.details ?? "").split(/\r?\n/)) {
    const at = line.indexOf(":");
    if (at < 1) continue;
    const label = line.slice(0, at).trim();
    const value = line.slice(at + 1).trim();
    if (!value) continue;
    switch (label.toLowerCase()) {
      case "design":
        facts.design = value;
        break;
      case "light":
        if (/^(night|day)$/i.test(value)) facts.light = value.toLowerCase() as TeeLight;
        break;
      case "accent":
        if (/^#[0-9a-f]{6}$/i.test(value)) facts.accent = value;
        break;
      case "weight":
        facts.gsm = Number(/(\d{2,3})\s*gsm/i.exec(value)?.[1]) || null;
        facts.specs.push([label, value]);
        break;
      default:
        facts.specs.push([label, value]);
    }
  }
  known.set(product, facts);
  return facts;
}

export const lightName = (light: TeeLight) => (light === "night" ? "Night" : "Day");

/** "Night 03", or an empty string for products outside the numbered designs. */
export function designLabel(product: Product) {
  const { design, light } = teeFacts(product);
  return design && light ? `${lightName(light)} ${design}` : "";
}

export type DesignPair = { design: string; night: Product; day: Product };

/** Design numbers that exist as both a night tee and a day tee, in order. */
export function designPairs(): DesignPair[] {
  const found = new Map<string, Partial<Record<TeeLight, Product>>>();
  for (const product of products) {
    const { design, light } = teeFacts(product);
    if (!design || !light) continue;
    const entry = found.get(design) ?? {};
    entry[light] ??= product;
    found.set(design, entry);
  }
  return [...found]
    .flatMap(([design, { night, day }]) => (night && day ? [{ design, night, day }] : []))
    .sort((a, b) => a.design.localeCompare(b.design, "en", { numeric: true }));
}

const numberWords =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
    " ",
  );
/** 12 becomes "twelve"; larger numbers stay figures. */
export const inWords = (n: number) => numberWords[n] ?? String(n);

/** The same design number in the other light. */
export function otherLight(product: Product): Product | undefined {
  const { design, light } = teeFacts(product);
  if (!design || !light) return undefined;
  return products.find((p) => {
    const facts = teeFacts(p);
    return facts.design === design && facts.light !== null && facts.light !== light;
  });
}

export type PictureRole = "back" | "front" | "art" | "detail";
export type Picture = { src: string; small: string; role: PictureRole | null };

const roleNames: Record<PictureRole, string> = {
  back: "back view",
  front: "front view",
  art: "the print up close",
  detail: "chest and collar up close",
};
export const pictureAlt = (product: Product, picture: Picture, index: number) =>
  `${product.name} in ${product.colour}, ${picture.role ? roleNames[picture.role] : `picture ${index + 1}`}`;

/**
 * Pictures added by catalogue/upload.mjs are named "<view>-lg.webp" and have a card-sized
 * "<view>-sm.webp" beside them. A signed link opens one file only, so it is used at every size.
 */
const NAMED = /\/(back|front|art|detail)-lg\.webp(?=$|\?)/;
export function toPicture(src: string): Picture {
  const role = NAMED.exec(src)?.[1] as PictureRole | undefined;
  return {
    src,
    small: role && !src.includes("?") ? src.replace(/-lg\.webp$/, "-sm.webp") : src,
    role: role ?? null,
  };
}

/** Every picture of a product, its main one first. */
export const pictures = (product: Product): Picture[] =>
  [product.image, ...(product.images ?? [])]
    .filter((src, i, all) => src && all.indexOf(src) === i)
    .map(toPicture);

/** How the shop grid shows each tee. */
export type TeeView = "print" | "front" | "close";
export const teeViews: [TeeView, string][] = [
  ["print", "Print side"],
  ["front", "Front"],
  ["close", "Close-up"],
];

/** The picture a card shows for a view, and the one that a mouse crossing the card uncovers. */
export function cardPictures(product: Product, view: TeeView = "print") {
  const all = pictures(product);
  const of = (role: PictureRole) => all.find((p) => p.role === role);
  const print = all[0];
  const front = of("front") ?? all[1];
  const shown =
    view === "front" ? (front ?? print) : view === "close" ? (of("art") ?? print) : print;
  const under =
    view === "print"
      ? print?.role === "front"
        ? (of("back") ?? all[1])
        : front
      : print === shown
        ? all[1]
        : print;
  return { shown, under: under === shown ? undefined : under };
}
