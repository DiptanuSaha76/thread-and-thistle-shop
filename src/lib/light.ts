import { useSyncExternalStore } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * Light presets: the whole shop is lit by day, dusk or night. By default it follows the visitor's
 * own clock; a choice made in the header is remembered on this device. Colours for each preset are
 * in styles/tokens.css under [data-light].
 */
export type Light = "day" | "dusk" | "night";
export type LightChoice = Light | "clock";

const KEY = "yearth-light";
const order: Light[] = ["day", "dusk", "night"];
/** Browser toolbar colour for each preset: the same as --ground. */
const chrome: Record<Light, string> = { day: "#e3e7e5", dusk: "#3b0f19", night: "#1b1c18" };

export const lightNames: Record<LightChoice, string> = {
  day: "Day",
  dusk: "Dusk",
  night: "Night",
  clock: "Follow my clock",
};

/** Day from 6 am, dusk from 5 pm, night from 8 pm. */
export const lightAt = (hour: number): Light =>
  hour >= 6 && hour < 17 ? "day" : hour >= 17 && hour < 20 ? "dusk" : "night";

/** Runs in <head> before the first paint, so the page never flashes the wrong light. */
export const lightScript = `(function(){var d=document.documentElement,s=null;try{s=localStorage.getItem("${KEY}")}catch(e){}var h=new Date().getHours();d.dataset.light=/^(day|dusk|night)$/.test(s)?s:h>=6&&h<17?"day":h>=17&&h<20?"dusk":"night"})()`;

const saved = (): LightChoice => {
  try {
    const value = localStorage.getItem(KEY);
    return order.includes(value as Light) ? (value as Light) : "clock";
  } catch {
    return "clock";
  }
};
const resolve = (choice: LightChoice): Light =>
  choice === "clock" ? lightAt(new Date().getHours()) : choice;

/** Browser toolbar in the colour of the page. The page head resets it on navigation. */
export function matchToolbar() {
  const now = document.documentElement.dataset["light"] as Light | undefined;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", chrome[now ?? "day"]);
}

let choice: LightChoice | undefined;
const listeners = new Set<() => void>();

/** Lights the page. With `sweep`, the new light crosses the screen behind a straight edge. */
function show(next: Light, sweep: boolean) {
  const root = document.documentElement;
  const now = root.dataset["light"] as Light | undefined;
  const apply = () => {
    root.dataset["light"] = next;
    matchToolbar();
  };
  if (now === next || !sweep || !document.startViewTransition || prefersReducedMotion()) {
    apply();
    return;
  }
  // Night comes in from the left, day from the right, as in the line on the homepage.
  root.dataset["sweep"] = order.indexOf(next) > order.indexOf(now ?? "day") ? "later" : "earlier";
  const transition = document.startViewTransition(apply);
  const done = () => delete root.dataset["sweep"];
  transition.finished.then(done, done);
}

export function setLight(next: LightChoice, { sweep = true } = {}) {
  choice = next;
  try {
    if (next === "clock") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // Private windows may refuse storage; the choice then lasts for this visit.
  }
  show(resolve(next), sweep);
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  // While following the clock, the light changes at 6 am, 5 pm and 8 pm without a reload.
  const tick = () => {
    if ((choice ?? saved()) !== "clock") return;
    const next = resolve("clock");
    if (document.documentElement.dataset["light"] !== next) {
      show(next, false);
      listeners.forEach((n) => n());
    }
  };
  const timer = window.setInterval(tick, 60_000);
  return () => {
    listeners.delete(notify);
    window.clearInterval(timer);
  };
}

export const useLightChoice = (): LightChoice =>
  useSyncExternalStore(
    subscribe,
    () => (choice ??= saved()),
    () => "clock",
  );
