import { useState, type CSSProperties } from "react";
import { ProductGrid, SectionHeading } from "../shared";
import { products } from "@/lib/store/catalogue";
import { teeFacts } from "@/lib/store/tees";

/** The tees by weight of cloth. The heavier the cloth, the heavier its number is set. */
export function Weights() {
  const byWeight = new Map<number, typeof products>();
  for (const tee of products) {
    const { gsm } = teeFacts(tee);
    if (gsm) byWeight.set(gsm, [...(byWeight.get(gsm) ?? []), tee]);
  }
  const weights = [...byWeight.keys()].sort((a, b) => a - b);
  const [picked, setPicked] = useState<number>();
  const min = weights[0];
  const max = weights.at(-1);
  if (min === undefined || max === undefined || weights.length < 2) return null;
  const now = picked ?? max;
  const tees = byWeight.get(now) ?? [];
  return (
    <section className="container weights">
      <SectionHeading title="Pick your weight" link={false}>
        GSM is the weight of one square metre of the cloth in grams. A higher number is a thicker,
        heavier tee.
      </SectionHeading>
      <div className="weight-row" role="group" aria-label="Weight of the cloth">
        {weights.map((gsm) => (
          <button
            key={gsm}
            type="button"
            aria-pressed={gsm === now}
            style={{ "--wght": 400 + ((gsm - min) / (max - min)) * 300 } as CSSProperties}
            onClick={() => setPicked(gsm)}
          >
            <b>{gsm}</b>
            <small>
              {byWeight.get(gsm)!.length} {byWeight.get(gsm)!.length === 1 ? "tee" : "tees"}
            </small>
          </button>
        ))}
      </div>
      <ProductGrid key={now} items={tees} className="weight-grid" />
    </section>
  );
}
