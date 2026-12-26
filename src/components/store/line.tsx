import {
  useCallback,
  useImperativeHandle,
  useRef,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { ChevronsLeftRight } from "lucide-react";
import { prefersReducedMotion } from "@/lib/motion";

export type LineHandle = {
  /** Moves the line to `position` (0 is all day, 100 is all night). */
  to: (position: number, ease?: boolean) => void;
};

const clamp = (n: number) => Math.max(0, Math.min(100, n));
// Two layers slide against each other, so nothing is repainted while the line moves.
const windowAt = (p: number) => `translate3d(${p - 100}%,0,0)`;
const nightAt = (p: number) => `translate3d(${100 - p}%,0,0)`;
const edgeAt = (p: number) => `translate3d(${p}%,0,0)`;
const gripAt = (p: number) => `translate3d(clamp(1.75rem, ${p}%, calc(100% - 1.75rem)),0,0)`;

/**
 * The line: one straight edge with night on its left and day on its right. Drag it, tap where it
 * should go, or use the arrow keys. Links on a covered side pull the line aside when they are
 * reached with the keyboard.
 *
 * The two-layer slide and the "thrown to the finger, then attached to it" feel follow Hairline UI's
 * image-compare (MIT, https://hairlineui.com).
 */
export function LineStage({
  night,
  day,
  label,
  start = 50,
  lean = false,
  intro = false,
  className = "",
  onRest,
  children,
  ref,
}: {
  night: ReactNode;
  day: ReactNode;
  label: string;
  start?: number;
  /** The line leans a little towards the mouse before it is grabbed. */
  lean?: boolean;
  /** Night crosses the stage once, when the page opens. */
  intro?: boolean;
  className?: string;
  /** Called with the position where the visitor lets go. */
  onRest?: (position: number) => void;
  children?: ReactNode;
  ref?: Ref<LineHandle>;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const edge = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const grip = useRef<HTMLButtonElement>(null);
  const at = useRef(start);
  const drag = useRef<{ id: number; x: number; moving: boolean; last: number } | null>(null);

  const paint = useCallback((p: number, ease: boolean) => {
    stage.current?.removeAttribute("data-intro");
    stage.current?.toggleAttribute("data-eased", ease && !prefersReducedMotion());
    stage.current?.toggleAttribute("data-end", p === 0 || p === 100);
    if (cover.current) cover.current.style.transform = windowAt(p);
    if (inner.current) inner.current.style.transform = nightAt(p);
    if (edge.current) edge.current.style.transform = edgeAt(p);
    if (rail.current) rail.current.style.transform = gripAt(p);
  }, []);
  const to = useCallback(
    (position: number, ease = true) => {
      at.current = clamp(position);
      paint(at.current, ease);
      grip.current?.setAttribute("aria-valuenow", String(Math.round(at.current)));
      grip.current?.setAttribute("aria-valuetext", `${Math.round(at.current)}% night`);
    },
    [paint],
  );
  useImperativeHandle(ref, () => ({ to }), [to]);

  const where = (clientX: number) => {
    const box = stage.current!.getBoundingClientRect();
    return clamp(((clientX - box.left) / Math.max(1, box.width)) * 100);
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary) return;
    if ((e.target as HTMLElement).closest("a, button:not([role=slider])")) return;
    drag.current = { id: e.pointerId, x: e.clientX, moving: false, last: at.current };
    if (e.pointerType !== "mouse") return; // A finger may be scrolling: wait until it moves sideways.
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    drag.current.last = where(e.clientX);
    paint(drag.current.last, true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) {
      if (lean && e.pointerType === "mouse" && at.current > 5 && at.current < 95)
        paint(at.current + ((where(e.clientX) - at.current) / 50) * 1.6, true);
      return;
    }
    if (d.id !== e.pointerId) return;
    if (!d.moving) {
      if (Math.abs(e.clientX - d.x) < (e.pointerType === "mouse" ? 1 : 7)) return;
      d.moving = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      stage.current?.setAttribute("data-dragging", "");
    }
    d.last = where(e.clientX);
    paint(d.last, false);
  };
  const release = (e: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    stage.current?.removeAttribute("data-dragging");
    if (cancelled && !d.moving) return to(at.current);
    const p = d.moving ? d.last : where(e.clientX);
    // Near an edge the line goes all the way; near the middle it settles there.
    to(p > 90 ? 100 : p < 10 ? 0 : Math.abs(p - 50) < 3 ? 50 : p, true);
    onRest?.(at.current);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowUp"
        ? at.current + step
        : e.key === "ArrowLeft" || e.key === "ArrowDown"
          ? at.current - step
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? 100
              : null;
    if (next === null) return;
    e.preventDefault();
    to(next);
    onRest?.(at.current);
  };
  const uncover = (e: FocusEvent<HTMLDivElement>, side: "night" | "day") => {
    const box = stage.current!.getBoundingClientRect();
    const target = e.target.getBoundingClientRect();
    const left = ((target.left - box.left) / box.width) * 100;
    const right = ((target.right - box.left) / box.width) * 100;
    if (side === "night" && right > at.current) to(right + 4);
    if (side === "day" && left < at.current) to(left - 4);
  };

  return (
    <div
      ref={stage}
      className={`line-stage ${className}`}
      data-intro={intro || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => release(e, false)}
      onPointerCancel={(e) => release(e, true)}
      onPointerLeave={() => lean && !drag.current && paint(at.current, true)}
      onDoubleClick={() => to(50)}
    >
      <div className="line-day" data-light="day" onFocus={(e) => uncover(e, "day")}>
        {day}
      </div>
      <div className="line-window" ref={cover} style={{ transform: windowAt(start) }}>
        <div
          className="line-night"
          data-light="night"
          ref={inner}
          style={{ transform: nightAt(start) }}
          onFocus={(e) => uncover(e, "night")}
        >
          {night}
        </div>
      </div>
      <div className="line-rail" ref={edge} aria-hidden="true" style={{ transform: edgeAt(start) }}>
        <span className="line-edge" />
      </div>
      <div className="line-rail line-rail-grip" ref={rail} style={{ transform: gripAt(start) }}>
        <button
          ref={grip}
          type="button"
          role="slider"
          className="line-grip"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={start}
          aria-valuetext={`${start}% night`}
          onKeyDown={onKeyDown}
        >
          <ChevronsLeftRight aria-hidden="true" />
        </button>
      </div>
      {children}
    </div>
  );
}
