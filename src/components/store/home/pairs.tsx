import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LineStage, type LineHandle } from "../line";
import { SectionHeading } from "../shared";
import { money, type Product } from "@/lib/store/catalogue";
import { designPairs, inWords, pictures, type TeeLight } from "@/lib/store/tees";

function Stack({ tees, at }: { tees: Product[]; at: number }) {
  return tees.map((tee, i) => {
    const picture = pictures(tee)[0];
    return (
      picture && (
        <img
          key={tee.id}
          className="line-picture pair-picture"
          data-on={i === at || undefined}
          src={picture.small}
          alt={i === at ? `${tee.name} in ${tee.colour}` : ""}
          width={640}
          height={800}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      )
    );
  });
}

/** Every design number as one row, with both of its tees on either side of one line. */
export function Pairs() {
  const pairs = designPairs();
  const [at, setAt] = useState(5);
  const line = useRef<LineHandle>(null);
  const current = pairs[at] ?? pairs[0];
  if (pairs.length < 2 || !current) return null;
  const show = (i: number, side: TeeLight) => {
    setAt(i);
    line.current?.to(side === "night" ? 80 : 20);
  };
  const cell = (tee: Product, i: number, side: TeeLight) => (
    <Link
      to="/products/$slug"
      params={{ slug: tee.slug }}
      className="pair-tee"
      data-side={side}
      onMouseEnter={() => show(i, side)}
      onFocus={() => show(i, side)}
    >
      <img src={pictures(tee)[0]?.small} alt="" width={128} height={160} loading="lazy" />
      <span>{tee.name}</span>
    </Link>
  );
  return (
    <section className="container pairs">
      <SectionHeading title={`All ${inWords(pairs.length)}, side by side`} link={false}>
        The number is the design. The night tee is on the left, the day tee on the right.
      </SectionHeading>
      <div className="pairs-table" onMouseLeave={() => line.current?.to(50)}>
        <ol>
          {pairs.map(({ design, night, day }, i) => (
            <li key={design} data-on={pairs[at] === undefined ? undefined : i === at || undefined}>
              <span className="pair-number">{design}</span>
              {cell(night, i, "night")}
              {cell(day, i, "day")}
            </li>
          ))}
        </ol>
        <div className="pairs-view">
          <LineStage
            ref={line}
            label={`Compare ${current.night.name} and ${current.day.name}`}
            night={<Stack tees={pairs.map((p) => p.night)} at={at} />}
            day={<Stack tees={pairs.map((p) => p.day)} at={at} />}
          />
          <p className="pairs-caption" aria-hidden="true">
            <span data-light="night">{money(current.night.price)}</span>
            <span data-light="day">{money(current.day.price)}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
