import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ImageViewer } from "@/components/ui/image-viewer";
import { prefersReducedMotion } from "@/lib/motion";
import { pictureAlt, pictures } from "@/lib/store/tees";
import type { Product } from "@/lib/store/catalogue";

/** How close the mouse gets. The pictures are 1600 px wide, so this stays sharp. */
const ZOOM = 2.5;

/**
 * A picture that comes closer under the mouse: the point under the pointer stays under it, and
 * moving the mouse looks around. Touch screens open the full-screen view instead, which pinches.
 */
function ZoomPicture({ src, alt, first }: { src: string; alt: string; first: boolean }) {
  const image = useRef<HTMLImageElement>(null);
  const aim = useRef({ x: 50, y: 50, zoom: 1 });
  const now = useRef({ x: 50, y: 50, zoom: 1 });
  const frame = useRef(0);
  const last = useRef(0);

  const paint = () => {
    const el = image.current;
    if (!el) return;
    const { x, y, zoom } = now.current;
    el.style.transformOrigin = `${x}% ${y}%`;
    el.style.transform = zoom === 1 ? "" : `scale(${zoom})`;
  };
  const tick = (time: number) => {
    const k = prefersReducedMotion() ? 1 : 1 - Math.exp(-(time - last.current) / 95);
    last.current = time;
    const a = aim.current;
    const n = now.current;
    n.x += (a.x - n.x) * k;
    n.y += (a.y - n.y) * k;
    n.zoom += (a.zoom - n.zoom) * k;
    const there =
      Math.abs(a.zoom - n.zoom) < 0.002 && Math.abs(a.x - n.x) < 0.03 && Math.abs(a.y - n.y) < 0.03;
    if (there) now.current = { ...a };
    paint();
    frame.current = there ? 0 : requestAnimationFrame(tick);
  };
  const go = () => {
    if (frame.current) return;
    last.current = performance.now() - 16;
    frame.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - box.left) / box.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - box.top) / box.height) * 100));
    // At rest there is nothing to travel from: start at the pointer.
    if (now.current.zoom < 1.01) now.current = { x, y, zoom: now.current.zoom };
    aim.current = { x, y, zoom: ZOOM };
    go();
  };
  const leave = () => {
    aim.current = { ...aim.current, zoom: 1 };
    go();
  };
  // The full-screen view grows out of the whole picture, so step back before it opens.
  const press = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    aim.current = { ...aim.current, zoom: 1 };
    now.current = { ...aim.current };
    paint();
  };

  return (
    <div
      className="gallery-frame"
      {...(first ? { "data-stage": "" } : {})}
      onPointerEnter={follow}
      onPointerMove={follow}
      onPointerLeave={leave}
      onPointerDown={press}
    >
      <img
        ref={image}
        data-view=""
        src={src}
        alt={alt}
        width={1600}
        height={2000}
        loading={first ? "eager" : "lazy"}
        fetchPriority={first ? "high" : "auto"}
        decoding="async"
        draggable={false}
      />
    </div>
  );
}

export function Gallery({ product, colourImage }: { product: Product; colourImage?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const all = pictures(product);
  // Another colour of the product brings its own picture to the front.
  const shown =
    colourImage && !all.some((p) => p.src === colourImage)
      ? [{ src: colourImage, small: colourImage, role: null }, ...all]
      : all;
  const move = (i: number) => {
    const el = track.current;
    el?.scrollTo({
      left: i * el.clientWidth,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };
  return (
    <ImageViewer
      className="gallery"
      selector="img[data-view]"
      maxZoom={5}
      labels={{ viewer: `Pictures of ${product.name}` }}
    >
      <div
        className="gallery-track"
        ref={track}
        data-count={Math.min(shown.length, 4)}
        onScroll={(e) =>
          setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))
        }
      >
        {shown.map((picture, i) => (
          <ZoomPicture
            key={picture.src}
            src={picture.src}
            alt={pictureAlt(product, picture, i)}
            first={i === 0}
          />
        ))}
      </div>
      {shown.length > 1 && (
        <div className="gallery-steps">
          {shown.map((picture, i) => (
            <button
              key={picture.src}
              type="button"
              aria-label={`Picture ${i + 1} of ${shown.length}`}
              aria-current={i === at || undefined}
              onClick={() => move(i)}
            />
          ))}
        </div>
      )}
      <p className="gallery-hint">
        <span className="for-mouse">Move your mouse over a picture to zoom, click to open it.</span>
        <span className="for-touch">Tap a picture to open it, then pinch to zoom.</span>
      </p>
    </ImageViewer>
  );
}
