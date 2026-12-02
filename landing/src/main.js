// STRINGS is prepended by scripts/build.mjs: i18n.js with config.js merged in.
const STORAGE_KEY = "nimbus-lang";
const root = document.documentElement;

// Storage throws in some private modes; the toggle must still work there.
function savedLang() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}

let lang = savedLang();

function setDirection() {
  root.lang = lang;
  root.dir = lang === "ar" ? "rtl" : "ltr";
}

function renderText() {
  const t = STRINGS[lang];
  // Safe as HTML: every string was escaped at build time, none comes from users.
  for (const el of document.querySelectorAll("[data-i18n]")) el.innerHTML = t[el.dataset.i18n];
  for (const el of document.querySelectorAll("[data-i18n-attr]")) {
    const [attr, key] = el.dataset.i18nAttr.split(":");
    el.setAttribute(attr, t[key]);
  }
  // The toggle names the other language, so screen readers need its lang set.
  document.querySelector("[data-lang-toggle]").lang = lang === "ar" ? "en" : "ar";
}

// Runs in <head>, before first paint, so Arabic readers never see the layout flip.
setDirection();

document.addEventListener("DOMContentLoaded", () => {
  if (lang !== "en") renderText();

  const menuButton = document.querySelector("[data-menu-button]");
  const nav = document.getElementById("site-nav");
  const setMenu = (open) => {
    menuButton.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open", open);
  };
  menuButton.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  nav.addEventListener("click", (e) => {
    if (e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      setMenu(false);
      menuButton.focus();
    }
  });

  const address = document.querySelector("[data-server-address]");
  const status = document.querySelector("[data-copy-status]");
  let resetTimer;
  document.querySelector("[data-copy]").addEventListener("click", async () => {
    clearTimeout(resetTimer);
    try {
      await navigator.clipboard.writeText(address.textContent);
      status.textContent = STRINGS[lang]["apps.copied"];
      resetTimer = setTimeout(() => (status.textContent = ""), 2500);
    } catch {
      // Clipboard access can be blocked; select the address so it can be copied by hand.
      getSelection().selectAllChildren(address);
      status.textContent = STRINGS[lang]["apps.copyFailed"];
    }
  });

  document.querySelector("[data-lang-toggle]").addEventListener("click", () => {
    lang = lang === "ar" ? "en" : "ar";
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Not remembered, but the page still switches.
    }
    setDirection();
    renderText();
    status.textContent = "";
  });
});
