// Controllo schermi: fotografa le schermate di Raidar su vari iPhone e Android e misura i problemi di impaginazione.
// Strumento di sviluppo, NON fa parte dell'app. Serve il server acceso (npm run dev) e Chrome installato.
// Uso:  node design/devices/check-devices.mjs            (tutte le schermate)
//       node design/devices/check-devices.mjs feed popup  (solo alcune)
// Risultato in design/devices/out/: una tavola per schermata (tutti i telefoni affiancati) + report.txt
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:3000";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const OUT = new URL("./out/", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Misure in punti CSS dell'app installata sulla Home (standalone).
// top/bottom = margini di sicurezza (notch o Dynamic Island in alto, barra Home in basso).
// Android: Chrome non disegna sotto la barra di stato, quindi i margini sono 0 e lo schermo utile è più basso.
export const DEVICES = [
  { id: "se", name: "iPhone SE", w: 375, h: 667, top: 20, bottom: 0, cut: "none" },
  { id: "mini", name: "iPhone 13 mini", w: 375, h: 812, top: 50, bottom: 34, cut: "notch" },
  { id: "16e", name: "iPhone 16e", w: 390, h: 844, top: 47, bottom: 34, cut: "notch" },
  { id: "17", name: "iPhone 17", w: 402, h: 874, top: 62, bottom: 34, cut: "island" },
  { id: "promax", name: "iPhone 17 Pro Max", w: 440, h: 956, top: 62, bottom: 34, cut: "island" },
  { id: "a-small", name: "Android 360×640", w: 360, h: 640, top: 0, bottom: 0, cut: "none" },
  { id: "galaxy", name: "Galaxy S (360×740)", w: 360, h: 740, top: 0, bottom: 0, cut: "none" },
  { id: "pixel", name: "Pixel 9 (412×870)", w: 412, h: 870, top: 0, bottom: 0, cut: "none" },
];

const USER = { lang: "it", topics: [], role: "designer", follows: [], saved: [], updatedAt: Date.now() };
const NEWBIE = { lang: "it", topics: null, role: null, follows: [], saved: [], updatedAt: 1 };

// Ogni schermata: come arrivarci partendo da una pagina aperta.
const SCREENS = {
  // fine del caricamento: radar, nome, "Tocca per continuare"
  intro: async (p) => { await open(p, "/", NEWBIE); await wait(9200); },
  splash: async (p) => {
    await open(p, "/", NEWBIE);
    await wait(9200);
    await p.mouse.click(p.viewportSize().width / 2, p.viewportSize().height * 0.75);
    await wait(2600);
  },
  accedi: async (p) => { await open(p, "/accedi", NEWBIE); await wait(2500); },
  registrati: async (p) => { await open(p, "/registrati", NEWBIE); await wait(2500); },
  // in fondo alla pagina: niente deve restare nascosto sotto la barra con "Avanti"
  "registrati-fondo": async (p) => { await open(p, "/registrati", NEWBIE); await wait(2500); await scrollEnd(p); },
  argomenti: async (p) => {
    await open(p, "/argomenti", USER);
    await wait(1500);
    await p.getByRole("button", { name: /Immagini e design/ }).first().click().catch(() => {});
    await wait(700);
    await p.evaluate(() => window.scrollTo(0, 0));
    await wait(500);
  },
  "argomenti-fondo": async (p) => { await open(p, "/argomenti", USER); await wait(1500); await scrollEnd(p); },
  feed: async (p) => { await toFeed(p); },
  "feed-giu": async (p) => { await toFeed(p); await p.evaluate(() => window.scrollTo(0, 1400)); await wait(900); },
  popup: async (p) => { await toFeed(p); await p.locator("main article h2 button").first().click(); await wait(1500); },
  seguiti: async (p) => { await open(p, "/seguiti", USER); await wait(2500); },
  profilo: async (p) => { await open(p, "/profilo", USER); await wait(2000); },
  impostazioni: async (p) => { await open(p, "/profilo/impostazioni", USER); await wait(2000); },
};

async function open(p, path, store) {
  await p.goto(BASE + "/favicon.ico", { waitUntil: "domcontentloaded" }).catch(() => {}); // stessa origine, pagina leggera: serve a scrivere l'archivio locale
  await p.evaluate((d) => localStorage.setItem("radar:v1", JSON.stringify(d)), store);
  await p.goto(BASE + path, { waitUntil: "networkidle" });
}

// fino in fondo: la pagina o il riquadro che scorre (alcune schermate scorrono dentro un contenitore)
async function scrollEnd(p) {
  await p.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    for (const el of document.querySelectorAll("main, main *")) if (el.scrollHeight > el.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) el.scrollTop = el.scrollHeight;
  });
  await wait(700);
}

// al feed si arriva dalla barra in basso: così l'intro (che parte aprendo "/") non si ripete
async function toFeed(p) {
  await open(p, "/seguiti", USER);
  await wait(800);
  await p.locator('nav a[href="/"]').click();
  await p.waitForSelector("main article", { timeout: 20000 });
  await wait(2500);
}

// margini di sicurezza finti: l'app li legge da --safe-top / --safe-bottom (tokens.css)
const safeCss = (d) => `html:root{--safe-top:${d.top}px !important;--safe-bottom:${d.bottom}px !important}`;

// cornice disegnata sopra lo screenshot (notch, isola, barra Home): non tocca la pagina
const overlay = (d) => `
  (() => {
    const el = document.createElement("div");
    el.id = "__device";
    el.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";
    const cut = ${JSON.stringify(d.cut)};
    if (cut === "island") el.innerHTML += '<div style="position:absolute;top:11px;left:50%;transform:translateX(-50%);width:126px;height:37px;border-radius:20px;background:#000"></div>';
    if (cut === "notch") el.innerHTML += '<div style="position:absolute;top:0;left:50%;transform:translateX(-50%);width:162px;height:32px;border-radius:0 0 20px 20px;background:#000"></div>';
    if (${d.bottom} > 0) el.innerHTML += '<div style="position:absolute;bottom:8px;left:50%;transform:translateX(-50%);width:134px;height:5px;border-radius:3px;background:rgba(255,255,255,.6)"></div>';
    document.body.appendChild(el);
  })()`;

// misure dei problemi, fatte dentro la pagina
const measure = (d) => {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const visible = (e) => {
    const s = getComputedStyle(e);
    if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const inScroller = (e) => {
    for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) {
      const s = getComputedStyle(x);
      if (/(auto|scroll|hidden|clip)/.test(s.overflowX) && x.scrollWidth > x.clientWidth + 1) return true;
    }
    return false;
  };
  const label = (e) => {
    const t = (e.getAttribute("aria-label") || e.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40);
    return `${e.tagName.toLowerCase()}${t ? ` «${t}»` : ""}`;
  };
  // in alto e in basso contano solo le cose ferme sullo schermo (barre, pulsanti fissi):
  // il contenuto che scorre può passare sotto l'isola o la barra Home, è normale
  const pinned = (e) => {
    for (let x = e; x && x !== document.body; x = x.parentElement) {
      const pos = getComputedStyle(x).position;
      if (pos === "fixed" || pos === "sticky") return true;
    }
    return false;
  };
  const out = { overflowX: document.documentElement.scrollWidth > vw + 1 ? document.documentElement.scrollWidth - vw : 0, offscreen: [], small: [], underTop: [], underBottom: [] };
  const all = [...document.querySelectorAll("body *")].filter((e) => !e.closest("#__device, [aria-hidden=true], nextjs-portal"));
  for (const e of all) {
    if (!visible(e)) continue;
    const r = e.getBoundingClientRect();
    const leaf = e.children.length === 0 || e.matches("button, a, input, select, textarea");
    if (leaf && (r.right > vw + 1 || r.left < -1) && !inScroller(e)) out.offscreen.push(`${label(e)} (${Math.round(r.left)}→${Math.round(r.right)})`);
    if (e.matches("button, a[href], input:not([type=hidden]), select, [role=button]") && r.bottom > 0 && r.top < vh) {
      // i link dentro una frase seguono la riga di testo: non contano
      if ((r.height < 40 || r.width < 40) && !e.matches("input[type=range]") && !e.closest("p")) out.small.push(`${label(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
      const fullScreen = r.height > vh * 0.9; // strati invisibili grandi come lo schermo (es. "tocca per continuare")
      if (!fullScreen && (pinned(e) || window.scrollY === 0)) {
        if (d.top > 0 && r.top < d.top && r.bottom > 0) out.underTop.push(`${label(e)} (y=${Math.round(r.top)})`);
        if (d.bottom > 0 && r.bottom > vh - d.bottom && r.top < vh && pinned(e)) out.underBottom.push(`${label(e)} (fino a y=${Math.round(r.bottom)} di ${vh})`);
      }
    }
    if (leaf && d.top > 0 && e.textContent.trim() && r.top < d.top - 2 && r.bottom > 4 && !e.matches("button, a") && (pinned(e) || window.scrollY === 0)) out.underTop.push(`testo ${label(e)} (y=${Math.round(r.top)})`);
  }
  for (const k of ["offscreen", "small", "underTop", "underBottom"]) out[k] = [...new Set(out[k])].slice(0, 8);
  return out;
};

const only = process.argv.slice(2);
const screens = Object.keys(SCREENS).filter((s) => !only.length || only.includes(s));
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const report = [];

for (const s of screens) {
  for (const d of DEVICES) {
    const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "it-IT" });
    await ctx.addInitScript((css) => {
      const add = () => { const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st); };
      if (document.head) add(); else document.addEventListener("DOMContentLoaded", add);
    }, safeCss(d));
    const p = await ctx.newPage();
    try {
      await SCREENS[s](p);
      const m = await p.evaluate(measure, d);
      await p.evaluate(overlay(d));
      await p.screenshot({ path: `${OUT}${s}--${d.id}.png` });
      const lines = [];
      if (m.overflowX) lines.push(`  la pagina è più larga dello schermo di ${m.overflowX}px`);
      if (m.offscreen.length) lines.push(`  fuori dai bordi: ${m.offscreen.join("; ")}`);
      if (m.underTop.length) lines.push(`  sotto notch/isola: ${m.underTop.join("; ")}`);
      if (m.underBottom.length) lines.push(`  sotto la barra Home: ${m.underBottom.join("; ")}`);
      if (m.small.length) lines.push(`  pulsanti < 40px: ${m.small.join("; ")}`);
      report.push(`${s} · ${d.name}${lines.length ? "\n" + lines.join("\n") : "  ok"}`);
    } catch (e) {
      report.push(`${s} · ${d.name}  ERRORE: ${e.message.split("\n")[0]}`);
    }
    await ctx.close();
  }
  console.log("fatto:", s);
}

// tavole: per ogni schermata tutti i telefoni affiancati alla stessa scala (0,5)
const page = await (await browser.newContext({ viewport: { width: 1800, height: 600 }, deviceScaleFactor: 1 })).newPage();
for (const s of screens) {
  const cells = DEVICES.map((d) => {
    const f = `${OUT}${s}--${d.id}.png`;
    if (!fs.existsSync(f)) return "";
    const src = "data:image/png;base64," + fs.readFileSync(f).toString("base64");
    return `<figure><img src="${src}" style="width:${d.w / 2}px;height:${d.h / 2}px"><figcaption>${d.name}<br>${d.w}×${d.h}</figcaption></figure>`;
  }).join("");
  await page.setContent(`<body style="margin:0;padding:16px;background:#3a3a40;font:13px system-ui;color:#eee;display:flex;gap:14px;align-items:flex-end;width:max-content">
    <style>figure{margin:0;text-align:center}img{display:block;border-radius:18px;outline:2px solid #111}figcaption{margin-top:6px}</style>${cells}</body>`);
  await page.screenshot({ path: `${OUT}tavola-${s}.png`, fullPage: true });
}
await browser.close();
fs.writeFileSync(`${OUT}report.txt`, report.join("\n") + "\n");
console.log(report.join("\n"));
