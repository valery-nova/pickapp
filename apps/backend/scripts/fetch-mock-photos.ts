/**
 * Downloads one real photo per demo product from Unsplash (free license, commercial use allowed, attribution appreciated)
 * through the OFFICIAL Unsplash API, and writes apps/backend/public/mock/photos/<store>-<product>.jpg plus CREDITS.md.
 *
 * Needs a free API key: https://unsplash.com/developers -> "New Application" -> copy the Access Key.
 *   PowerShell:  $env:UNSPLASH_ACCESS_KEY = "<your key>"; npm run mock:photos
 *
 * - Demo-tier keys allow 50 requests/hour (1 search + 1 download ping per photo). The script is resumable: photos
 *   that already exist are skipped, and it stops cleanly when the limit is hit. Run it again an hour later.
 * - The key is read from the environment and never printed or stored.
 * - Photos already used for another product are skipped, so each product gets a different picture.
 * - To replace one photo, delete its .jpg and run the script again.
 */
import { existsSync, mkdirSync, appendFileSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MOCK_STORES, mockProductKey } from "../src/lib/demo/mock-catalog";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "mock", "photos");
const credits = path.join(root, "CREDITS.md");
const MAX_BYTES = 2_000_000;

/** English search terms, in the same order as each store's products (stock photos are tagged in English). */
const QUERIES: Record<string, string[]> = {
  "casa-nova": ["floral midi dress", "woven straw handbag", "red lipstick", "canvas tote bag"],
  "aurora-beauty": [
    "nude pink lipstick",
    "red liquid lipstick",
    "foundation makeup bottle",
    "eyeshadow palette",
    "mascara wand",
    "blush powder compact",
    "burgundy nail polish bottle",
    "highlighter makeup glow",
  ],
  "essence-parfums": [
    "amber perfume bottle",
    "pink floral perfume bottle",
    "blue cologne bottle",
    "dark luxury perfume bottle",
    "body mist spray bottle",
    "perfume miniatures gift set",
    "men cologne bottle",
    "roll on perfume",
  ],
  "glow-lab": [
    "vitamin c serum dropper",
    "face moisturizer cream jar",
    "facial cleanser bottle",
    "sunscreen tube",
    "eye cream skincare",
    "clay face mask",
    "skincare toner bottle",
    "skincare serum bottle minimal",
  ],
  "bloom-natural": [
    "shampoo bottle",
    "conditioner bottle hair care",
    "hair mask jar",
    "hair oil bottle",
    "shea butter body cream jar",
    "handmade soap bar",
    "body lotion pump bottle",
    "hand cream tube",
  ],
};

const key = process.env.UNSPLASH_ACCESS_KEY?.trim();
if (!key) {
  console.error("Missing UNSPLASH_ACCESS_KEY. Get a free key at https://unsplash.com/developers and set it in your terminal.");
  process.exit(1);
}

interface Photo {
  id: string;
  alt_description: string | null;
  urls: { raw: string };
  links: { html: string; download_location: string };
  user: { name: string; links: { html: string } };
}

const headers = { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" };
const utm = "utm_source=pickapp&utm_medium=referral";
const searches = new Map<string, Photo[]>();
const used = new Set<string>();

class RateLimited extends Error {}

async function api(url: string): Promise<Response> {
  const response = await fetch(url, { headers });
  if (response.status === 403 || response.status === 429) throw new RateLimited();
  if (!response.ok) throw new Error(`Unsplash API ${response.status} for ${new URL(url).pathname}`);
  return response;
}

async function search(query: string): Promise<Photo[]> {
  const cached = searches.get(query);
  if (cached) return cached;
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&orientation=portrait&per_page=15&content_filter=high`;
  const results = ((await (await api(url)).json()) as { results: Photo[] }).results;
  searches.set(query, results);
  return results;
}

async function download(photo: Photo, file: string) {
  // Unsplash API guidelines: ping the download endpoint when a photo is used.
  await api(photo.links.download_location);
  const image = `${photo.urls.raw}${photo.urls.raw.includes("?") ? "&" : "?"}w=900&h=1125&fit=crop&crop=entropy&q=78&fm=jpg`;
  const response = await fetch(image);
  if (!response.ok) throw new Error(`Image download failed (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  // Downloaded files are untrusted: keep only real JPEGs of a sane size.
  if (bytes.length > MAX_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new Error("Not a valid JPEG");
  writeFileSync(file, bytes);
}

mkdirSync(root, { recursive: true });
if (!existsSync(credits)) writeFileSync(credits, "# Photo credits\n\nPhotos from Unsplash (https://unsplash.com/license): free for commercial use.\n\n");

let saved = 0;
try {
  for (const store of MOCK_STORES) {
    const queries = QUERIES[store.slug] ?? [];
    for (const [index, product] of store.products.entries()) {
      const name = mockProductKey(store.slug, product.name);
      const file = path.join(root, `${name}.jpg`);
      if (existsSync(file) && statSync(file).size > 0) continue;
      const query = queries[index];
      if (!query) continue;
      const photo = (await search(query)).find((candidate) => !used.has(candidate.id));
      if (!photo) {
        console.warn(`No result for "${query}" (${product.name}); keeping the illustration.`);
        continue;
      }
      used.add(photo.id);
      await download(photo, file);
      appendFileSync(credits, `- \`${name}.jpg\`: ${photo.alt_description ?? query}, by [${photo.user.name}](${photo.user.links.html}?${utm}) on [Unsplash](${photo.links.html}?${utm})\n`);
      saved += 1;
      console.log(`OK  ${name}.jpg  (${query})`);
    }
  }
  console.log(`Done. ${saved} photo(s) saved in ${root}`);
} catch (error) {
  if (error instanceof RateLimited) {
    console.warn(`Unsplash rate limit reached after ${saved} photo(s). Run the script again in about an hour; it resumes where it stopped.`);
  } else {
    throw error;
  }
}
