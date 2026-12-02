// Builds landing/dist from src/, public/ and ../branding.
//
// The site is plain static files on Cloudflare Pages, separate from the cloud
// servers on purpose: if the platform is down, this page must still load.
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { transform } from "esbuild";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const dist = path.join(root, "dist");
const branding = path.join(root, "..", "branding");
const fonts = path.join(root, "node_modules", "@fontsource-variable");

const TBC = "TO_BE_CONFIRMED";
const SIGNUP_KEYS = {
  "university email self-signup": "signup.self",
  "invite-only": "signup.invite",
  "accounts created by admin": "signup.admin",
  [TBC]: "signup.tbc",
};

const escapeHtml = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

// config.js and i18n.js assign to window, so run them against a stand-in.
async function loadContent() {
  const window = {};
  for (const file of ["config.js", "i18n.js"]) {
    vm.runInNewContext(await readFile(path.join(src, file), "utf8"), { window }, { filename: file });
  }
  return { config: window.NIMBUS_CONFIG, i18n: window.NIMBUS_I18N };
}

// Merges config values into the copy for one language. Values are HTML-ready,
// except the attribute-only keys (data-i18n-attr), which stay plain text.
function resolveCopy(copy, config, attrKeys) {
  const t = Object.fromEntries(
    Object.entries(copy).map(([k, v]) => [k, attrKeys.has(k) ? v : escapeHtml(v)]),
  );
  // dir="ltr" keeps the address readable inside right-to-left text.
  const email = escapeHtml(config.SUPPORT_EMAIL);
  const emailLink = `<a dir="ltr" href="mailto:${email}">${email}</a>`;
  const hasEmail = config.SUPPORT_EMAIL !== TBC;

  const signupKey = SIGNUP_KEYS[config.SIGNUP_POLICY];
  if (!signupKey) {
    throw new Error(`config.js: SIGNUP_POLICY must be one of: ${Object.keys(SIGNUP_KEYS).join(" | ")}`);
  }
  t["faq.a1"] = t[signupKey];
  t["faq.a2"] =
    config.STORAGE_QUOTA === TBC
      ? t["faq.a2.tbc"]
      : t["faq.a2"].replace("{quota}", () => `<bdi>${escapeHtml(config.STORAGE_QUOTA)}</bdi>`);
  t["faq.a5"] = hasEmail ? t["faq.a5"].replace("{email}", () => emailLink) : t["faq.a5.tbc"];
  t["about.contact.value"] = hasEmail ? emailLink : t["about.contact.tbc"];

  // "Team member 2" style entries are unfilled slots, not names to publish.
  const named = config.TEAM_MEMBERS.filter((m) => m !== TBC && !/^Team member \d+$/i.test(m));
  const people = named.map((m) => `<li><bdi>${escapeHtml(m)}</bdi></li>`);
  if (named.length < config.TEAM_MEMBERS.length) people.push(`<li class="soon">${t["about.team.tbc"]}</li>`);
  t["about.team.value"] = people.join("");
  return t;
}

// Content-hashed names let _headers cache assets forever without stale pages.
async function emit(name, data) {
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 10);
  const { name: base, ext } = path.parse(name);
  const url = `/assets/${base}.${hash}${ext}`;
  await writeFile(path.join(dist, url), data);
  return url;
}

// This page is public; infrastructure details are admin-only. Failing the build
// here means a leak cannot reach production through a careless copy edit. The
// list is generic on purpose: it must not describe what the platform really uses.
async function assertNoLeaks() {
  const banned =
    /\b(?:\d{1,3}\.){3}\d{1,3}\b|\b(?:nodes?|apache|aws|azure|debian|docker|gcp|kubernetes|mariadb|mysql|nginx|openvpn|postgres|proxmox|redis|s3|tailscale|ubuntu|wireguard|zerotier)\b/i;
  for (const entry of await readdir(dist, { recursive: true })) {
    if (!/\.(html|css|js|txt)$|_headers$/.test(entry)) continue;
    const hit = (await readFile(path.join(dist, entry), "utf8")).match(banned);
    if (hit) throw new Error(`Infrastructure detail "${hit[0]}" found in dist/${entry}`);
  }
}

await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, "assets"), { recursive: true });
await cp(path.join(root, "public"), dist, { recursive: true });
for (const icon of ["favicon.ico", "favicon-32.png", "apple-touch-icon.png"]) {
  await cp(path.join(branding, icon), path.join(dist, icon));
}

const { config, i18n } = await loadContent();
let html = await readFile(path.join(src, "index.html"), "utf8");
let css = await readFile(path.join(src, "styles.css"), "utf8");

const textKeys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]);
const attrKeys = new Set([...html.matchAll(/data-i18n-attr="[^:"]+:([^"]+)"/g)].map((m) => m[1]));
const scriptKeys = ["apps.copied", "apps.copyFailed"];

const strings = {};
for (const [lang, copy] of Object.entries(i18n)) {
  const all = resolveCopy(copy, config, attrKeys);
  strings[lang] = {};
  // Only ship keys the page uses, so undecided policy wording is not published.
  for (const key of new Set([...textKeys, ...attrKeys, ...scriptKeys])) {
    if (all[key] === undefined) throw new Error(`i18n.js: missing "${key}" for "${lang}"`);
    strings[lang][key] = all[key];
  }
}

// The original logo is a large canvas with wide margins and faint edge lines;
// crop to the cloud itself. The hero traces in index.html rely on this exact box.
const logo = sharp(path.join(branding, "logo.png")).extract({ left: 170, top: 295, width: 815, height: 543 });
const assets = {
  "{{LOGO}}": await emit("logo.webp", await logo.clone().resize(720).webp({ quality: 82 }).toBuffer()),
  "{{LOGO_SMALL}}": await emit("logo-small.webp", await logo.clone().resize(120).webp({ quality: 85 }).toBuffer()),
};
for (const [token, file] of [
  ["{{FONT_INTER}}", "inter/files/inter-latin-wght-normal.woff2"],
  ["{{FONT_CAIRO}}", "cairo/files/cairo-arabic-wght-normal.woff2"],
]) {
  assets[token] = await emit(path.basename(file), await readFile(path.join(fonts, file)));
}
for (const [token, url] of Object.entries(assets)) css = css.replaceAll(token, url);
assets["{{CSS}}"] = await emit("styles.css", (await transform(css, { loader: "css", minify: true })).code);

const js = `const STRINGS=${JSON.stringify(strings)};\n${await readFile(path.join(src, "main.js"), "utf8")}`;
assets["{{JS}}"] = await emit(
  "main.js",
  (await transform(js, { loader: "js", minify: true, format: "iife", charset: "utf8", target: "es2020" })).code,
);

// English goes straight into the HTML so the page reads without JavaScript.
const en = strings.en;
html = html
  .replace(/<!--[\s\S]*?-->\s*/g, "")
  .replace(/(data-i18n="([^"]+)"[^>]*>)(?=<\/)/g, (_, tag, key) => tag + en[key])
  .replace(/data-i18n-attr="([^:"]+):([^"]+)"/g, (m, attr, key) => `${m} ${attr}="${escapeHtml(en[key])}"`)
  .replaceAll("{{NEXTCLOUD_URL}}", escapeHtml(config.NEXTCLOUD_URL.replace(/\/+$/, "")))
  .replaceAll("{{SUPERVISOR}}", escapeHtml(config.SUPERVISOR));
for (const [token, url] of Object.entries(assets)) html = html.replaceAll(token, url);

const unfilled = (html + css).match(/\{\{\w+\}\}|TO_BE_CONFIRMED/);
if (unfilled) throw new Error(`Unfilled value in output: ${unfilled[0]}`);
await writeFile(path.join(dist, "index.html"), html);
await assertNoLeaks();

console.log("Built landing/dist:");
for (const entry of (await readdir(dist, { recursive: true, withFileTypes: true })).filter((e) => e.isFile())) {
  const file = path.join(entry.parentPath, entry.name);
  console.log(`  ${path.relative(dist, file).replaceAll("\\", "/").padEnd(52)} ${(await readFile(file)).length} B`);
}
