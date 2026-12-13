// Keep the approved October artwork, its social image and both lighting masks intact.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join} from "node:path";

const root = process.argv[2] || "public";
const approved = {
  "keyvisual-20261002-noqr-800.webp": "adf2e29fe2a180a0c380d338a9eeaf716415520e01ae93f8e35fadceadfcbf42",
  "keyvisual-20261002-noqr-1600.webp": "bddc6d95a4917d03bf08f6a835174f6d2141b94d9ccbc80982ccb489b2287dd5",
  "keyvisual-20261002-noqr-og.png": "4b7d54e0a79478533d36ae7a436a015254f282397e53b037037750e86d80de50",
  "keyvisual-motion-20261002-upper-film.webp": "66b69097ad1136f4aa52e382f4dd64a23e71c3208fcf2a2f94d71df8039da388",
  "keyvisual-motion-20261002-lower-film.webp": "9c512a2cd9b05671b1f97c7fad64d4e6c383b8e489f0d06bbbf3bcdad9448f02",
};
const page = await readFile(join(root, "festa-60th/index.html"), "utf8");
const css = await readFile(join(root, "assets/css/festa60-keyvisual.css"), "utf8");
const fallback = page.match(/<picture class="keyvisual-fallback">[\s\S]*?<\/picture>/)?.[0];
assert.ok(fallback?.includes('width="1600" height="2263"'));
for (const [file, expected] of Object.entries(approved)) {
  const bytes = await readFile(join(root, "assets/img/festa60", file));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), expected, file);
  const reference = file.endsWith(".png") ? page : file.includes("-film.") ? css : fallback;
  assert.ok(reference.includes(file), `Missing official artwork reference: ${file}`);
}
assert.match(page, /class="keyvisual-film-light__strip keyvisual-film-light__strip--upper"/);
assert.match(page, /class="keyvisual-film-light__strip keyvisual-film-light__strip--lower"/);
console.log("PASS", root, "official artwork, social preview and both film masks");
