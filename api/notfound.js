// Written by the Builder's Publish (ew_redirects.py). Do not edit by hand.
// Runs only when Vercel is about to answer 404. A path that matches a real page once normalised
// gets a 308 to that page; anything else gets the normal 404.
const MAP = require("./_notfound-map.js");
const WORDS = {"eight": "8", "eighteen": "18", "eighty": "80", "eleven": "11", "fifteen": "15", "fifty": "50", "five": "5", "forty": "40", "four": "4", "fourteen": "14", "nine": "9", "nineteen": "19", "ninety": "90", "one": "1", "seven": "7", "seventeen": "17", "seventy": "70", "six": "6", "sixteen": "16", "sixty": "60", "ten": "10", "thirteen": "13", "thirty": "30", "three": "3", "twelve": "12", "twenty": "20", "two": "2", "zero": "0"};

function normSegment(seg) {
  try { seg = decodeURIComponent(seg); } catch (e) {}
  seg = seg.toLowerCase().replace(/[\s_+]+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
  return seg.split("-").map(function (t) { return Object.prototype.hasOwnProperty.call(WORDS, t) ? WORDS[t] : t; }).join("-");
}

function normPath(path) {
  path = path.split("?")[0].split("#")[0];
  const parts = path.split("/").filter(function (p) { return p !== ""; });
  if (!parts.length) return "";
  let last = parts[parts.length - 1];
  try { last = decodeURIComponent(last); } catch (e) {}
  const low = last.toLowerCase();
  if (low.slice(-5) === ".html") parts[parts.length - 1] = last.slice(0, -5);
  else if (low.slice(-4) === ".htm") parts[parts.length - 1] = last.slice(0, -4);
  const out = parts.map(normSegment).filter(function (p) { return p !== ""; });
  if (out.length && out[out.length - 1] === "index") out.pop();
  return out.join("/");
}

function same(a, b) {
  const clean = function (p) { try { p = decodeURIComponent(p); } catch (e) {} return p.replace(/\/+$/, ""); };
  return clean(a) === clean(b);
}

function lookup(host, path) {
  const key = normPath(path);
  if (!key) return "";
  host = String(host || "").toLowerCase().replace(/:\d+$/, "");
  const site = MAP.hosts[host];
  const table = site ? (MAP.sites[site] || {}) : MAP.main;
  const target = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : "";
  return target;
}

function notFound(res) {
  res.statusCode = 404;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=0, must-revalidate");
  res.end("The page could not be found\n\nNOT_FOUND\n");
}

function handler(req, res) {
  try {
    if (req.method !== "GET" && req.method !== "HEAD") return notFound(res);
    const u = new URL(req.url, "http://x");
    let path = u.searchParams.get("p");
    if (!path || path.charAt(0) !== "/") path = u.pathname;
    if (path.indexOf("/api/") === 0 && !u.searchParams.get("p")) return notFound(res);
    u.searchParams.delete("p");
    const host = (req.headers && (req.headers["x-forwarded-host"] || req.headers.host)) || "";
    const target = lookup(host, path);
    if (!target || same(target, path)) return notFound(res);
    const qs = u.searchParams.toString();
    res.statusCode = 308;
    res.setHeader("Location", target + (qs ? "?" + qs : ""));
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=3600");
    res.end("Redirecting to " + target + "\n");
  } catch (e) {
    notFound(res);
  }
}

module.exports = handler;
module.exports.lookup = lookup;
module.exports.normPath = normPath;
