import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };

/** useLayoutEffect in the browser, useEffect on the server (avoids the SSR warning). */
export const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Scroll positions are measured once, but the page grows later (the catalogue arrives after the
 * first paint, filters and accordions change its height), so measure again when that happens.
 */
let watching = false;
function watchPageHeight() {
  if (watching || typeof ResizeObserver === "undefined") return;
  watching = true;
  let height = document.body.offsetHeight;
  let timer: ReturnType<typeof setTimeout> | undefined;
  new ResizeObserver(() => {
    const next = document.body.offsetHeight;
    if (Math.abs(next - height) < 2) return;
    height = next;
    clearTimeout(timer);
    timer = setTimeout(() => ScrollTrigger.refresh(true), 120);
  }).observe(document.body);
}

/**
 * Runs GSAP code scoped to `scope`, only for visitors who allow motion. Every tween and
 * ScrollTrigger made in `setup` is reverted on unmount, when `deps` change, and when the
 * visitor turns reduced motion on.
 */
export function useMotion(
  scope: RefObject<HTMLElement | null>,
  setup: (root: HTMLElement) => void | (() => void),
  deps: unknown[] = [],
) {
  const latest = useRef(setup);
  latest.current = setup;
  useIsoLayoutEffect(() => {
    const root = scope.current;
    if (!root) return;
    watchPageHeight();
    const media = gsap.matchMedia(root);
    media.add("(prefers-reduced-motion: no-preference)", () => latest.current(root));
    return () => media.revert();
  }, deps);
}

/**
 * Motion presets. The shop has one idea about movement: a straight edge of light crosses things.
 * The same curves are in styles/tokens.css as --ease-cross and --ease-out.
 */
export const motion = {
  /** An edge crossing a picture or a page. */
  cross: { duration: 0.95, ease: "power3.inOut" },
  /** Something settling after it was let go. */
  settle: { duration: 0.7, ease: "power3.out" },
  /** Time between neighbours when several things move together. */
  step: 0.07,
} as const;

/**
 * Uncovers pictures as they scroll into view: the edge starts on one side of each and crosses it.
 * `towards` says which way the edge travels.
 */
export function crossIn(
  targets: Iterable<Element>,
  towards: (el: HTMLElement) => "left" | "right" = () => "right",
) {
  const all = [...targets].filter((el): el is HTMLElement => el instanceof HTMLElement);
  if (!all.length) return;
  for (const el of all)
    gsap.set(el, {
      clipPath: towards(el) === "left" ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)",
    });
  ScrollTrigger.batch(all, {
    start: "top 94%",
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, {
        clipPath: "inset(0% 0% 0% 0%)",
        ...motion.cross,
        stagger: motion.step,
        clearProps: "clipPath",
      }),
  });
}
