import { cp, mkdir } from "node:fs/promises";

const output = new URL("../dist/", import.meta.url);
const publicPaths = [
  "index.html", "admin.html", "images",
  "account.css", "dragbag.css", "lookbook.css", "process.css", "spotlight.css", "style.css",
  "account.js", "dragbag.js", "lookbook.js", "looks.js", "process.js", "script.js", "spotlight.js",
];

await mkdir(output, { recursive: true });
await Promise.all(publicPaths.map((entry) => cp(new URL(`../${entry}`, import.meta.url), new URL(entry, output), { recursive: true })));
