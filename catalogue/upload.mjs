/**
 * Puts the 24 tees in catalogue/tees.json into the shop's Supabase project.
 *
 *   npm run catalogue:check    shows what would change, changes nothing
 *   npm run catalogue:upload   uploads the pictures, adds the tees, hides the old products
 *   npm run catalogue:undo     shows the old products again and hides the 24 tees
 *
 * It reads SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env in this folder and never prints
 * them. Nothing is ever deleted.
 *
 * Safe to run again: pictures already uploaded are skipped, and for a tee that is already in the
 * shop its price, texts, stock and visibility stay as they are now (add --overwrite to put back
 * the price and texts from tees.json). Old products are hidden on the first run only, so products
 * you add later are left alone.
 */
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const RECORD = join(here, "hidden-products.json");
const BUCKET = "product-images";
const SIZES_OF_PICTURE = ["lg", "sm"];

const flags = new Set(process.argv.slice(2));
const CHECK = flags.has("--check");
const UNDO = flags.has("--undo");
const OVERWRITE = flags.has("--overwrite");

class Stop extends Error {}
const say = (text = "") => console.log(text);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Values from .env.local, then .env; anything already set in the terminal wins. */
function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    const path = join(root, file);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
      if (!match || process.env[match[1]] !== undefined) continue;
      const quoted = /^(["'])(.*)\1/.exec(match[2]);
      process.env[match[1]] = quoted ? quoted[2] : match[2].replace(/\s+#.*$/, "");
    }
  }
}

function connect() {
  loadEnv();
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Stop(
      `${!url ? "SUPABASE_URL" : "SUPABASE_SERVICE_ROLE_KEY"} is missing from .env. Run this from the shop's own folder, the one that has your .env file.`,
    );
  // New Supabase keys (sb_secret_…) are not bearer tokens; same handling as client.server.ts.
  const opaque = key.startsWith("sb_");
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init = {}) => {
        const headers = new Headers(init.headers);
        if (opaque && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  return { db, host: new URL(url).host };
}

/** Runs a Supabase call and turns a refusal into one readable sentence. */
async function ask(what, call) {
  const { data, error } = await call;
  if (error) throw new Stop(`${what} failed: ${error.message}`);
  return data;
}
async function retry(times, work) {
  for (let i = 1; ; i++) {
    try {
      return await work();
    } catch (error) {
      if (i >= times) throw error;
      await new Promise((done) => setTimeout(done, 700 * 2 ** (i - 1)));
    }
  }
}

function readCatalogue() {
  const catalogue = JSON.parse(readFileSync(join(here, "tees.json"), "utf8"));
  const missing = [];
  for (const tee of catalogue.tees)
    for (const view of tee.pictures)
      for (const size of SIZES_OF_PICTURE) {
        const file = join(here, "pictures", tee.slug, `${view}-${size}.webp`);
        if (!existsSync(file)) missing.push(`${tee.slug}/${view}-${size}.webp`);
      }
  if (missing.length)
    throw new Stop(
      `${plural(missing.length, "picture is", "pictures are")} missing from catalogue/pictures, for example ${missing[0]}.`,
    );
  return catalogue;
}

/**
 * What the first run hid; null before it, and null after an undo, so a new upload starts over.
 * Without finished_at the first run was stopped halfway and the next one completes it.
 */
const readRecord = () => {
  if (!existsSync(RECORD)) return null;
  const record = JSON.parse(readFileSync(RECORD, "utf8"));
  return record.undone_at ? null : record;
};
const saveRecord = (record) => writeFileSync(RECORD, JSON.stringify(record, null, 2) + "\n");

/**
 * A first run shows every tee and hides the old products. When the tees are already on show and
 * there is no record here (another computer, a new copy of the folder), nothing is hidden: the
 * other products may well be newer ones.
 */
const isFirstRun = (record, catalogue, known) =>
  record ? !record.finished_at : !catalogue.tees.some((tee) => known.get(tee.slug)?.active);
const oldOnes = (catalogue, products) => {
  const slugs = new Set(catalogue.tees.map((tee) => tee.slug));
  return products.filter((p) => p.active && !slugs.has(String(p.slug).toLowerCase()));
};

const readProducts = (db) =>
  ask(
    "Reading the products",
    db.from("products").select("id, slug, name, active, price, images, details").limit(5000),
  );
const bySlug = (products) => new Map(products.map((p) => [String(p.slug).toLowerCase(), p]));

async function uploadPictures(db, tees) {
  const jobs = [];
  for (const tee of tees) {
    const folder = `tees/${tee.slug}`;
    const there = await ask(
      "Looking at the picture storage",
      db.storage.from(BUCKET).list(folder, { limit: 100 }),
    );
    const sizes = new Map((there ?? []).map((f) => [f.name, f.metadata?.size]));
    for (const view of tee.pictures)
      for (const size of SIZES_OF_PICTURE) {
        const name = `${view}-${size}.webp`;
        const file = join(here, "pictures", tee.slug, name);
        if (sizes.get(name) !== statSync(file).size) jobs.push({ path: `${folder}/${name}`, file });
      }
  }
  const total = tees.length * tees[0].pictures.length * SIZES_OF_PICTURE.length;
  if (!jobs.length) {
    say(`Pictures: all ${total} files are already uploaded.`);
    return;
  }
  let done = 0;
  const next = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { path, file } = job;
      await retry(4, async () => {
        const { error } = await db.storage.from(BUCKET).upload(path, readFileSync(file), {
          contentType: "image/webp",
          cacheControl: "31536000",
          upsert: true,
        });
        if (error) throw new Stop(`Uploading ${path} failed: ${error.message}`);
      });
      done += 1;
      if (done % 24 === 0) say(`Pictures: ${done} files uploaded…`);
    }
  };
  await Promise.all(Array.from({ length: 5 }, next));
  say(`Pictures: ${done} files uploaded.`);
}

/** Plain public links when the bucket is public, otherwise long-lived signed links. */
async function pictureLinks(db, tees) {
  const bucket = db.storage.from(BUCKET);
  const first = bucket.getPublicUrl(`tees/${tees[0].slug}/${tees[0].pictures[0]}-lg.webp`).data
    .publicUrl;
  let open = false;
  try {
    open = (await fetch(first, { method: "HEAD", cache: "no-store" })).ok;
  } catch {
    // Not reachable as a public file: signed links below.
  }
  const links = new Map();
  for (const tee of tees) {
    const paths = tee.pictures.map((view) => `tees/${tee.slug}/${view}-lg.webp`);
    links.set(
      tee.slug,
      open
        ? paths.map((path) => bucket.getPublicUrl(path).data.publicUrl)
        : await Promise.all(
            paths.map(
              async (path) =>
                (
                  await ask(
                    "Making a picture link",
                    bucket.createSignedUrl(path, 60 * 60 * 24 * 365 * 10),
                  )
                ).signedUrl,
            ),
          ),
    );
  }
  return links;
}

/** Adds what the tees need to the store settings. Existing colours, sizes and prices are kept. */
async function extendSettings(db, catalogue) {
  const settings = (
    await ask(
      "Reading the store settings",
      db
        .from("store_settings")
        .select("id, colours, categories, sizes, price_min, price_max")
        .eq("id", 1),
    )
  )[0];
  if (!settings) {
    say("Settings: none saved yet, so the shop uses its defaults.");
    return;
  }
  const colours = Array.isArray(settings.colours) ? [...settings.colours] : [];
  const names = new Set(colours.map((c) => String(c?.name).toLowerCase()));
  for (const { colour, colour_hex: hex } of catalogue.tees)
    if (!names.has(colour.toLowerCase())) {
      names.add(colour.toLowerCase());
      colours.push({ name: colour, hex });
    }
  const change = {};
  const added = colours.length - (settings.colours?.length ?? 0);
  if (added) change.colours = colours;
  if (!settings.categories?.includes(catalogue.category))
    change.categories = [...(settings.categories ?? []), catalogue.category];
  const newSizes = catalogue.sizes.filter((s) => !settings.sizes?.includes(s));
  if (settings.sizes?.length && newSizes.length) change.sizes = [...settings.sizes, ...newSizes];
  // The price filter has to reach the new price.
  if (Number(settings.price_max) < catalogue.price) change.price_max = catalogue.price;
  if (Number(settings.price_min) > catalogue.price) change.price_min = catalogue.price;
  if (!Object.keys(change).length) return;
  await ask(
    "Saving the store settings",
    db.from("store_settings").update(change).eq("id", 1).select("id"),
  );
  say(`Settings: ${plural(added, "colour")} added to the shop's colour list.`);
}

/** Reads everything the upload will write to, so a missing piece shows up before anything changes. */
async function checkShop(db) {
  const bucket = await ask("Looking at the picture storage", db.storage.getBucket(BUCKET));
  const types = bucket.allowed_mime_types;
  if (types?.length && !types.some((type) => ["image/webp", "image/*", "*/*"].includes(type)))
    throw new Stop(`The picture storage "${BUCKET}" does not accept WebP pictures.`);
  if (bucket.file_size_limit && bucket.file_size_limit < 1_000_000)
    throw new Stop(`The picture storage "${BUCKET}" only accepts files under 1 MB.`);
  await ask(
    "Reading the sizes",
    db.from("product_variants").select("id, product_id, colour, colour_hex, size, stock").limit(1),
  );
  await ask(
    "Reading the products",
    db
      .from("products")
      .select("category, primary_colour, description, details, image_url, sort_order")
      .limit(1),
  );
  await ask(
    "Reading the store settings",
    db.from("store_settings").select("id, colours, categories, sizes, price_min, price_max"),
  );
  say(
    `Picture storage, products, sizes and settings: ready${bucket.public ? "" : " (private pictures)"}.\n`,
  );
}

async function check(db, catalogue) {
  await checkShop(db);
  const products = await readProducts(db);
  const known = bySlug(products);
  const record = readRecord();
  const fresh = catalogue.tees.filter((t) => !known.has(t.slug));
  const old = record?.products ?? oldOnes(catalogue, products);
  say(
    `Would add ${plural(fresh.length, "tee")} at ₹${catalogue.price} each, sizes ${catalogue.sizes.join(", ")} with ${catalogue.stock_per_size} of each size.`,
  );
  for (const tee of fresh) say(`  + ${tee.name}`);
  if (fresh.length < catalogue.tees.length)
    say(
      `${plural(catalogue.tees.length - fresh.length, "tee is", "tees are")} already in the shop and would keep price, texts and stock.`,
    );
  if (!isFirstRun(record, catalogue, known))
    say(
      record
        ? "Old products were already hidden on an earlier run; nothing else would be hidden."
        : "The new tees are already on show, so no other product would be hidden.",
    );
  else {
    say(`Would hide ${plural(old.length, "product")} (not deleted):`);
    for (const product of old) say(`  - ${product.name}`);
  }
  say("\nNothing was changed. Run  npm run catalogue:upload  to do it.");
}

async function upload(db, catalogue) {
  const { tees } = catalogue;
  await uploadPictures(db, tees);
  const links = await pictureLinks(db, tees);
  await extendSettings(db, catalogue);

  // Tees are prepared while hidden and shown together at the end, so shoppers never see half.
  let known = bySlug(await readProducts(db));
  const record = readRecord();
  const first = isFirstRun(record, catalogue, known);
  const texts = (tee) => ({
    name: tee.name,
    price: catalogue.price,
    category: catalogue.category,
    primary_colour: tee.colour,
    description: tee.description,
    details: tee.details.join("\n"),
  });
  const added = [];
  const addedAt = new Date().toISOString();
  for (const tee of tees) {
    const images = links.get(tee.slug);
    const now = known.get(tee.slug);
    if (!now) {
      await ask(
        `Adding ${tee.name}`,
        db
          .from("products")
          .insert({
            id: randomUUID(),
            slug: tee.slug,
            ...texts(tee),
            images,
            image_url: images[0],
            sort_order: tee.sort_order,
            active: false,
            // The live table does not fill these in by itself.
            created_at: addedAt,
            updated_at: addedAt,
          })
          .select("id"),
      );
      added.push(tee.slug);
      continue;
    }
    const ours =
      !now.images?.length || now.images.every((src) => src.includes(`/tees/${tee.slug}/`));
    const change = {
      ...(OVERWRITE ? texts(tee) : {}),
      ...(ours && now.images?.join() !== images.join() ? { images, image_url: images[0] } : {}),
      ...(!now.details ? { details: tee.details.join("\n") } : {}),
    };
    if (Object.keys(change).length)
      await ask(
        `Updating ${tee.name}`,
        db.from("products").update(change).eq("id", now.id).select("id"),
      );
  }
  known = bySlug(await readProducts(db));
  say(`Tees: ${added.length} added, ${tees.length - added.length} already there.`);

  // Only sizes that do not exist yet are added, so stock that has sold is never put back.
  const ids = tees.map((tee) => known.get(tee.slug)?.id);
  if (ids.some((id) => !id)) throw new Stop("Some tees could not be read back after adding them.");
  const variants = await ask(
    "Reading the sizes",
    db
      .from("product_variants")
      .select("product_id, colour, size")
      .in("product_id", ids)
      .limit(5000),
  );
  const have = new Set(variants.map((v) => `${v.product_id}|${v.size}`));
  const sizes = tees.flatMap((tee) =>
    catalogue.sizes
      .filter((size) => !have.has(`${known.get(tee.slug).id}|${size}`))
      .map((size) => ({
        id: randomUUID(),
        product_id: known.get(tee.slug).id,
        colour: tee.colour,
        colour_hex: tee.colour_hex,
        size,
        stock: catalogue.stock_per_size,
      })),
  );
  if (sizes.length)
    await ask("Adding the sizes", db.from("product_variants").insert(sizes).select("id"));
  say(
    sizes.length
      ? `Sizes: ${sizes.length} added with ${catalogue.stock_per_size} in stock each.`
      : "Sizes: all there already, stock left as it is.",
  );

  const setActive = (what, active, ids) =>
    ids.length
      ? ask(what, db.from("products").update({ active }).in("id", ids).select("id"))
      : undefined;
  const idOf = (slug) => known.get(slug).id;
  if (first) {
    // Written before anything changes in the shop, so a stopped run can be finished or undone.
    const start = {
      note: "Products hidden by catalogue/upload.mjs. npm run catalogue:undo shows them again.",
      hidden_at: record?.hidden_at ?? new Date().toISOString(),
      products:
        record?.products ??
        oldOnes(catalogue, [...known.values()]).map(({ id, name, slug }) => ({ id, name, slug })),
    };
    saveRecord(start);
    await setActive(
      "Showing the new tees",
      true,
      tees.map((tee) => idOf(tee.slug)),
    );
    await setActive(
      "Hiding the old products",
      false,
      start.products.map((p) => p.id),
    );
    saveRecord({ ...start, finished_at: new Date().toISOString() });
    say(`Old products: ${start.products.length} hidden, none deleted.`);
  } else {
    await setActive("Showing the new tees", true, added.map(idOf));
    say(
      record
        ? "Old products: already hidden on an earlier run, nothing more to hide."
        : "Old products: left as they are, because the new tees were already on show.",
    );
  }

  const live = (await readProducts(db)).filter((p) => p.active);
  const shown = live.filter((p) => tees.some((t) => t.slug === p.slug));
  say(
    `\nDone. The shop now shows ${plural(live.length, "product")}, ${shown.length} of them the new tees.`,
  );
  if (shown.length < tees.length)
    say(
      `${plural(tees.length - shown.length, "new tee is", "new tees are")} switched off in the admin panel and stayed off.`,
    );
}

async function undo(db, catalogue) {
  const record = readRecord();
  if (!record) throw new Stop("There is nothing to undo.");
  const slugs = catalogue.tees.map((t) => t.slug);
  if (record.products.length)
    await ask(
      "Showing the old products",
      db
        .from("products")
        .update({ active: true })
        .in(
          "id",
          record.products.map((p) => p.id),
        )
        .select("id"),
    );
  await ask(
    "Hiding the new tees",
    db.from("products").update({ active: false }).in("slug", slugs).select("id"),
  );
  say(
    `${plural(record.products.length, "old product is", "old products are")} visible again and the ${slugs.length} tees are hidden. Nothing was deleted.`,
  );
  saveRecord({ ...record, undone_at: new Date().toISOString() });
  say("To bring the tees back, run  npm run catalogue:upload  again.");
}

try {
  const catalogue = readCatalogue();
  const { db, host } = connect();
  say(`Shop database: ${host}\n`);
  if (UNDO) await undo(db, catalogue);
  else if (CHECK) await check(db, catalogue);
  else await upload(db, catalogue);
} catch (error) {
  const network =
    error instanceof TypeError || /fetch failed|ENOTFOUND|ECONN/i.test(String(error?.message));
  say(
    `\nStopped. ${error instanceof Stop && !network ? error.message : network ? "Supabase could not be reached. Check your internet connection and run the same command again." : String(error?.message ?? error)}`,
  );
  say("It is safe to run the same command again; it continues where it stopped.");
  process.exitCode = 1;
}
