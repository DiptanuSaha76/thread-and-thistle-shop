// Hairline UI · add-to-cart · MIT License
// Copyright (c) 2026 Hairline UI · https://hairlineui.com/license#components
// Adapted for THE YEARTH STORE: no sound.

/* ─────────────────────────────────────────────────────────
 * ADD TO CART: throw it in
 *
 * One call: `await throwToCart(productImage, cartButton)`. A
 * copy of the image lifts off as a small rounded print and is
 * tossed on a real arc (even sideways speed, gravity on the way
 * down), tilting with its speed. Over the cart it drops in
 * below the rim, as into a bag, and the cart takes the weight:
 * it dips the way it was hit and springs back. The promise
 * resolves as the print disappears into it, while the cart is
 * still dipping, so your count goes up as the item lands.
 *
 * Your page is untouched: the product stays where it is, the
 * cart's state and badge are yours, and quick repeat throws
 * just stack (each dip adds to the last). Works for anything
 * thrown somewhere: save to a collection, add to a playlist,
 * move to a folder.
 * ───────────────────────────────────────────────────────── */

import { springFrames } from "./ui-interaction-motion";

export interface ThrowToCartOptions {
  /** Size of the print in flight, on its longer side, in px. Default: fits the cart, between 44 and 72. */
  size?: number;
  /** Where the cart's opening is, as a share of its height from the top. The print drops in below this line. */
  rim?: number;
}

type Point = { x: number; y: number };

const clamp = (n: number, lo: number, hi: number) => (n < lo ? lo : n > hi ? hi : n);
const easeOut = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

let layer: HTMLDivElement | null = null;
function topLayer() {
  if (layer && layer.isConnected) return layer;
  layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText =
    "position:fixed;inset:0;pointer-events:none;z-index:2147483000;contain:layout style;";
  document.body.appendChild(layer);
  return layer;
}

function reducedMotion() {
  return !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** The cart takes the weight: a dip along the throw's direction that springs back, added to whatever else it's doing. */
function dip(target: HTMLElement, direction: Point) {
  const length = Math.hypot(direction.x, direction.y) || 1;
  const dx = (direction.x / length) * 0.45,
    dy = Math.max(0.55, direction.y / length);
  const frames = springFrames(0, 0, 0.13, 760, { omega: 19, damping: 0.4, steps: 48 });
  target.animate(
    frames.map(({ value, offset }) => ({
      offset,
      transform: `translate(${(value * dx).toFixed(2)}px, ${(value * dy).toFixed(2)}px) scale(${(1 - value * 0.012).toFixed(4)}, ${(1 - value * 0.016).toFixed(4)})`,
    })),
    { duration: 760, composite: "add" },
  );
}

/**
 * Throws a copy of `source` (a product image, a card) into `target` (the cart button). Resolves when it lands in the
 * cart; update your count then.
 */
export function throwToCart(
  source: HTMLElement | null | undefined,
  target: HTMLElement | null | undefined,
  options: ThrowToCartOptions = {},
): Promise<void> {
  if (!source || !target || typeof window === "undefined" || reducedMotion())
    return Promise.resolve();

  const S = source.getBoundingClientRect();
  const T0 = target.getBoundingClientRect();
  const rimShare = options.rim ?? 0.38;
  const W = source.offsetWidth || S.width,
    H = source.offsetHeight || S.height;
  const long = Math.max(W, H);
  const print = options.size ?? clamp(Math.min(T0.width, T0.height) * 1.5, 44, 72);
  const small = print / long; // scale of the print in flight
  const sx = window.scrollX,
    sy = window.scrollY;
  const computed = getComputedStyle(source);
  const corner = parseFloat(computed.borderTopLeftRadius) || 0;

  // The print: a copy of the element, kept at its own size and scaled, so it stays sharp at every step.
  const clip = document.createElement("div"); // a full-screen window whose bottom is the cart's rim, once it's dropping in
  clip.style.cssText = "position:absolute;inset:0;";
  const card = document.createElement("div");
  card.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;transform-origin:50% 50%;will-change:transform;`;
  const copy = source.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  copy.setAttribute("inert", "");
  copy.style.cssText +=
    ";position:absolute;inset:0;width:100%;height:100%;margin:0;transform:none;translate:none;scale:none;rotate:none;opacity:1;visibility:visible;animation:none;transition:none;";
  const edge = document.createElement("div");
  edge.style.cssText = "position:absolute;inset:0;border-radius:inherit;pointer-events:none;";
  card.append(copy, edge);
  clip.appendChild(card);
  topLayer().appendChild(clip);

  const start: Point = { x: S.left + S.width / 2, y: S.top + S.height / 2 };
  const distance = Math.hypot(T0.left + T0.width / 2 - start.x, T0.top + T0.height / 2 - start.y);
  const total = clamp(600 + distance * 0.42, 680, 1000);
  const shrinkEnd = 0.36 * total; // the print comes off the page...
  const flyStart = 0.16 * total; // ...and is already on its way before it's done

  return new Promise<void>((resolve) => {
    const began = performance.now();
    let caught = false,
      dropping = false,
      last: Point | null = null,
      angle = 0;

    const frame = (now: number) => {
      const t = now - began;
      // Everything follows the page: the throw starts where the product is now and lands where the cart is now.
      const T = target.getBoundingClientRect();
      const ox = sx - window.scrollX,
        oy = sy - window.scrollY;
      const lift = easeOut(t / shrinkEnd);
      const from: Point = { x: start.x + ox, y: start.y + oy - 12 * lift };
      const rimY = T.top + T.height * rimShare;
      const landScale = small * clamp((T.width * 0.7) / print, 0.45, 1);
      const to: Point = { x: T.left + T.width / 2, y: rimY + H * landScale * 0.62 };
      // A projectile: a parabola with even sideways speed, peaking just above the higher end, so it stays on screen even
      // when the cart sits at the top of the page.
      const apex = Math.min(from.y, to.y) - clamp(Math.abs(to.x - from.x) * 0.12 + 22, 28, 72);
      const control: Point = { x: (from.x + to.x) / 2, y: 2 * apex - (from.y + to.y) / 2 };
      const u = clamp((t - flyStart) / (total - flyStart), 0, 1);
      const pos: Point = {
        x: (1 - u) ** 2 * from.x + 2 * (1 - u) * u * control.x + u * u * to.x,
        y: (1 - u) ** 2 * from.y + 2 * (1 - u) * u * control.y + u * u * to.y,
      };
      const scale = lerp(lerp(1, small, lift), landScale, easeOut((u - 0.45) / 0.55));
      // The print leans with its speed: nose up as it rises, tipping over as it falls.
      if (last) {
        const vx = pos.x - last.x,
          vy = pos.y - last.y;
        if (Math.hypot(vx, vy) > 0.4) {
          const heading = (Math.atan2(vy, Math.abs(vx) + 0.001) * 180) / Math.PI;
          angle = lerp(angle, clamp(heading * 0.32 * Math.sign(to.x - from.x || 1), -24, 24), 0.35);
          // No lean while it is still big over the product: only once it has come off as a print.
        }
      }
      const lean = angle * lift * lift;
      const s = Math.max(scale, 0.01);
      card.style.borderRadius = `${(lerp(corner, Math.min(10, print * 0.18), lift) / s).toFixed(2)}px`;
      // A thin paper edge, like a photo print, so it reads as an object, not a hole in the page.
      edge.style.boxShadow = `inset 0 0 0 ${((2 * lift) / s).toFixed(2)}px rgb(255 255 255 / 0.92)`;
      card.style.transform = `translate3d(${(pos.x - W / 2).toFixed(2)}px, ${(pos.y - H / 2).toFixed(2)}px, 0) rotate(${lean.toFixed(2)}deg) scale(${scale.toFixed(4)})`;

      // On the way down, once the whole print is above the cart's rim, the rim starts hiding what passes below it.
      const descending = last !== null && pos.y > last.y;
      if (!dropping && descending && pos.y + (H * scale) / 2 < rimY && u > 0.5) dropping = true;
      if (dropping)
        clip.style.clipPath = `inset(0 0 ${Math.max(0, window.innerHeight - rimY).toFixed(2)}px 0)`;
      if (!caught && (dropping || u > 0.9) && pos.y >= rimY) {
        caught = true;
        dip(target, { x: to.x - control.x, y: to.y - control.y });
      }
      last = pos;
      if (u < 1) {
        requestAnimationFrame(frame);
        return;
      }
      clip.remove();
      if (layer && !layer.childElementCount) {
        layer.remove();
        layer = null;
      }
      // Resolve once it is all the way in, with the dip already playing, so whatever your app renders next can never
      // freeze a half-sunk print on screen.
      resolve();
    };
    requestAnimationFrame(frame);
  });
}
