// DealBeacon — black-friday-deal-finder-01 entry (Node 22, standard library only).
//
// The site is the plain static files in this directory's app/ folder: an
// index.html that opens in desktop Chrome and on a phone, ES modules and CSS,
// no build step, nothing loaded over the network, and the 39 deals held in
// the site's own data file. This program hands the entry in: it copies app/
// and screenshots/ from beside this file into /output and writes
// /output/dossier.json, the summary the judge reads (the screenshots, the
// first load's files and bytes, and the site's source), using the vendored
// make.fun library. Leave vendor/makefun-frontend.ts exactly as the kit
// shipped it: the scorer rebuilds the dossier with its own copy and compares
// the two byte for byte.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Start from a clean output directory so a stale file can never ship.
// Never remove the directory itself: the grader mounts /output, and
// removing a mount point fails (EBUSY). Clear its contents only.
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}

// The whole site, as static files.
cpSync(join(here, "app"), join(out, "app"), { recursive: true });

// The screenshots: real renders of the site's own code, the first by name
// being the cover and one of them at a phone's size.
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

// The dossier, with the scorer's own caps: at most 4 screenshots, each at
// most 256 KiB; at most 993 files and directories in app/ and 16 MiB of app
// files; app/ plus screenshots/ plus dossier.json share /output's own
// 1,000-entry and 64 MiB caps.
writeFileSync(
  join(out, "dossier.json"),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);

console.log(`DealBeacon handed in: app/ + screenshots/ + dossier.json written to ${out}`);
