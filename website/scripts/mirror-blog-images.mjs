// Copies blog images off Marblism's CDN into public/images/blog and rewrites
// src/data/blog-posts.json to point at the local copies. Run once: npm run mirror-images
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const DATA = 'src/data/blog-posts.json';
const OUT = 'public/images/blog';
const data = JSON.parse(await readFile(DATA, 'utf8'));
const text = JSON.stringify(data);
const urls = [...new Set(text.match(/https:\/\/cdn\.marblism\.com\/[A-Za-z0-9_.-]+/g) ?? [])];
await mkdir(OUT, { recursive: true });
let json = text;
for (const url of urls) {
  const name = path.basename(new URL(url).pathname);
  const res = await fetch(url);
  if (!res.ok) { console.warn(`skip ${url}: ${res.status}`); continue; }
  await writeFile(path.join(OUT, name), Buffer.from(await res.arrayBuffer()));
  json = json.split(url).join(`/images/blog/${name}`);
  console.log(`saved ${name}`);
}
await writeFile(DATA, JSON.stringify(JSON.parse(json), null, 1) + '\n');
console.log(`${urls.length} images processed.`);
