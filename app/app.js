// DealBeacon app logic: render the deal grid, search + filters + sorting,
// a same-product cross-store comparison, and a detail page per deal.
// All data lives in deals.js; nothing here fetches over the network.

import {
  DEALS, COMPARE, CATEGORIES, STORES, CHECKED_LABEL,
  discountPct, savedUsd, VERDICT_LABEL, VERDICT_BLURB,
} from "./deals.js";

const $ = (sel) => document.querySelector(sel);
const grid = $("#deal-grid");
const emptyMsg = $("#empty");
const listView = $("#list-view");
const detailView = $("#detail-view");
const compareSection = $("#compare");
const searchInput = $("#search");
const storeSelect = $("#store-filter");
const discountSelect = $("#discount-filter");
const sortSelect = $("#sort");
const chipsBox = $("#category-chips");
const countLine = $("#result-count");
const compareBtn = $("#compare-toggle");

const TILE_CLASSES = ["t1", "t2", "t3", "t4", "t5"];
const CATEGORY_GLYPH = {
  Audio: "♪", Laptops: "▣", Computers: "▣", Beauty: "✦", Wearables: "◷",
  Gaming: "▶", Phones: "☎", "Tablets & e-readers": "▤", "Smart home": "⌂",
  Storage: "▤", TVs: "▢", Kitchen: "♨", "PC parts": "⚙",
};

const state = { q: "", store: "All stores", category: "All", min: 0, sort: "discount" };
let activeCategory = "All";

function money(n) {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

function tileFor(deal) {
  const glyph = CATEGORY_GLYPH[deal.category] || "★";
  const cls = TILE_CLASSES[deal.name.length % TILE_CLASSES.length];
  return `<span class="tile ${cls}" aria-hidden="true">${glyph}</span>`;
}

function cardHtml(deal) {
  const pct = discountPct(deal);
  const saved = savedUsd(deal);
  return `<article class="card">
    <div class="card-top">${tileFor(deal)}
      <div class="card-head">
        <div class="card-cat">${deal.category}</div>
        <h2 class="card-name"><a href="#/deal/${deal.id}">${deal.name}</a></h2>
        <p class="card-store">at <b>${deal.store}</b></p>
      </div>
    </div>
    <div class="card-body">
      <div class="price-row">
        <span class="price-now">${money(deal.sale)}</span>
        <span class="price-was">${money(deal.usual)}</span>
        <span class="off-pill">${pct}% off</span>
      </div>
      <p class="save-line">You save <b>${money(saved)}</b> vs the usual price</p>
      <span class="verdict ${deal.verdict}">${VERDICT_LABEL[deal.verdict]}</span>
      <p class="card-note">${deal.note}</p>
    </div>
    <div class="card-foot">
      <span class="checked">Checked ${CHECKED_LABEL}</span>
      <a class="store-link" href="${deal.url}" target="_blank" rel="noopener">View at ${deal.store} →</a>
    </div>
  </article>`;
}

function filteredDeals() {
  const q = state.q.trim().toLowerCase();
  let list = DEALS.filter((d) => {
    if (state.store !== "All stores" && d.store !== state.store) return false;
    if (activeCategory !== "All" && d.category !== activeCategory) return false;
    if (discountPct(d) < state.min) return false;
    if (q) {
      const hay = `${d.name} ${d.store} ${d.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const by = {
    discount: (a, b) => discountPct(b) - discountPct(a) || savedUsd(b) - savedUsd(a),
    saved: (a, b) => savedUsd(b) - savedUsd(a),
    "price-asc": (a, b) => a.sale - b.sale,
    "price-desc": (a, b) => b.sale - a.sale,
    name: (a, b) => a.name.localeCompare(b.name),
  }[state.sort] || (() => 0);
  return [...list].sort(by);
}

function renderStats() {
  const totalSaved = DEALS.reduce((s, d) => s + savedUsd(d), 0);
  const best = Math.max(...DEALS.map(discountPct));
  const stats = [
    [`${DEALS.length}`, "real deals checked"],
    [`${STORES.length}`, "stores compared"],
    [`${best}%`, "biggest discount"],
    [money(Math.round(totalSaved)), "total savings if you bought one of each"],
  ];
  $("#stats").innerHTML = stats.map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join("");
}

function renderChips() {
  const cats = ["All", ...CATEGORIES];
  chipsBox.innerHTML = cats.map((c) =>
    `<button type="button" class="chip" data-cat="${c}" aria-pressed="${c === activeCategory}">${c}</button>`).join("");
  chipsBox.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.cat;
      renderChips();
      renderList();
    });
  });
}

function renderList() {
  const list = filteredDeals();
  grid.innerHTML = list.map(cardHtml).join("");
  emptyMsg.hidden = list.length > 0;
  const bits = [`<b>${list.length}</b> of ${DEALS.length} deals`];
  if (state.store !== "All stores") bits.push(`at ${state.store}`);
  if (activeCategory !== "All") bits.push(`in ${activeCategory}`);
  if (state.min > 0) bits.push(`${state.min}% off or more`);
  if (state.q.trim()) bits.push(`matching “${state.q.trim()}”`);
  countLine.innerHTML = `Showing ${bits.join(" · ")}.`;
}

function renderCompare() {
  compareSection.innerHTML = `<h2>Same product, different stores</h2>
    <p>Five products we found at more than one store today — the cheapest place to buy each one, with prices checked ${CHECKED_LABEL}.</p>
    ${COMPARE.map((row) => {
      const cells = row.prices.map((p) =>
        `<td class="${p.store === row.best ? "best-cell" : ""}">${p.store} — ${money(p.price)}</td>`).join("");
      const saveNote = row.save > 0
        ? `Buying at ${row.best} saves ${money(row.save)} over the dearest store.`
        : "Same price at both stores — buy wherever suits you.";
      return `<table class="compare-table">
        <thead><tr><th colspan="${row.prices.length}">${row.product}</th></tr></thead>
        <tbody><tr>${cells}</tr>
        <tr><td colspan="${row.prices.length}">${saveNote}</td></tr></tbody>
      </table>`;
    }).join("")}`;
}

function renderDetail(id) {
  const deal = DEALS.find((d) => d.id === id);
  if (!deal) { routeHome(); return; }
  const pct = discountPct(deal);
  const saved = savedUsd(deal);
  detailView.innerHTML = `<article class="detail">
    <a class="back" href="#/">← Back to all deals</a>
    <h1>${deal.name}</h1>
    <p class="detail-store">${deal.category} · at <b>${deal.store}</b></p>
    <div class="detail-prices">
      <span class="price-now">${money(deal.sale)}</span>
      <span class="price-was">${money(deal.usual)}</span>
      <span class="off-pill">${pct}% off</span>
      <span class="save-line">You save <b>${money(saved)}</b></span>
    </div>
    <span class="verdict ${deal.verdict}">${VERDICT_LABEL[deal.verdict]}</span>
    <h2>Is it really a deal?</h2>
    <p>${VERDICT_BLURB[deal.verdict]} ${deal.note}</p>
    <h2>The facts</h2>
    <ul class="detail-facts">
      <li><b>Store</b> ${deal.store}</li>
      <li><b>Sale price</b> ${money(deal.sale)}</li>
      <li><b>Usual price</b> ${money(deal.usual)}</li>
      <li><b>Discount</b> ${pct}% — save ${money(saved)}</li>
      <li><b>Price checked</b> ${CHECKED_LABEL}</li>
      <li><b>Price source</b> ${deal.source}</li>
    </ul>
    <a class="cta" href="${deal.url}" target="_blank" rel="noopener">View this deal at ${deal.store} →</a>
    <p>Deal links go to the product's own page at the store where one was verified, otherwise to the store's search for that exact product. Prices move all day on Black Friday — check the price at checkout.</p>
  </article>`;
  listView.hidden = true;
  detailView.hidden = false;
  compareSection.hidden = true;
  window.scrollTo(0, 0);
}

function routeHome() {
  listView.hidden = false;
  detailView.hidden = true;
  compareSection.hidden = compareBtn.getAttribute("aria-expanded") !== "true";
  renderList();
}

function applyHashParams() {
  // Hash routes: "#/" (list), "#/deal/<id>" (detail),
  // "#/?q=..&store=..&cat=..&min=..&sort=.." (list with filters applied).
  const hash = location.hash || "#/";
  const [path, query] = hash.slice(2).split("?");
  if (path.startsWith("deal/")) {
    renderDetail(path.slice(5));
    return;
  }
  if (query) {
    const params = new URLSearchParams(query);
    if (params.has("q")) { state.q = params.get("q"); searchInput.value = state.q; }
    if (params.has("store") && STORES.includes(params.get("store"))) {
      state.store = params.get("store"); storeSelect.value = state.store;
    }
    if (params.has("cat") && CATEGORIES.includes(params.get("cat"))) activeCategory = params.get("cat");
    if (params.has("min")) { state.min = Number(params.get("min")) || 0; discountSelect.value = String(state.min); }
    if (params.has("sort")) { state.sort = params.get("sort"); sortSelect.value = state.sort; }
    renderChips();
  }
  routeHome();
}

function init() {
  storeSelect.innerHTML = ["All stores", ...STORES]
    .map((s) => `<option value="${s}">${s}</option>`).join("");
  searchInput.addEventListener("input", () => { state.q = searchInput.value; renderList(); });
  storeSelect.addEventListener("change", () => { state.store = storeSelect.value; renderList(); });
  discountSelect.addEventListener("change", () => { state.min = Number(discountSelect.value); renderList(); });
  sortSelect.addEventListener("change", () => { state.sort = sortSelect.value; renderList(); });
  compareBtn.addEventListener("click", () => {
    const open = compareBtn.getAttribute("aria-expanded") === "true";
    compareBtn.setAttribute("aria-expanded", String(!open));
    compareSection.hidden = open;
    if (!open) renderCompare();
  });
  renderStats();
  renderChips();
  renderCompare();
  compareSection.hidden = true;
  window.addEventListener("hashchange", applyHashParams);
  applyHashParams();
}

init();
