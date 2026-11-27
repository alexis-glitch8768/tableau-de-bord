// ALX OS — le cerveau du poste de commande.
import { Demo } from "./demo.js";

/* =========================================================
   1. Outils
   ========================================================= */
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const NS = "http://www.w3.org/2000/svg";
function monter(el, props, enfants) {
  if (props instanceof Node || typeof props !== "object" || Array.isArray(props)) { enfants.unshift(props); props = null; }
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") el.setAttribute("class", v);
    else if (k === "style" && typeof v === "object") {
      for (const [p, val] of Object.entries(v)) if (val != null) p.startsWith("--") ? el.style.setProperty(p, val) : (el.style[p] = val);
    } else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const e of enfants.flat(Infinity)) if (e != null && e !== false && e !== "") el.append(e instanceof Node ? e : String(e));
  return el;
}
const h = (tag, props, ...enfants) => monter(document.createElement(tag), props, enfants);
const s = (tag, props, ...enfants) => monter(document.createElementNS(NS, tag), props, enfants);

const formats = new Map();
const fmt = (v, min = 0, max = min) => {
  const k = `${min}-${max}`;
  if (!formats.has(k)) formats.set(k, new Intl.NumberFormat("fr-BE", { minimumFractionDigits: min, maximumFractionDigits: max }));
  return formats.get(k).format(v);
};
const ok = (v) => v != null && Number.isFinite(v);
const nb = (v, d = 2) => (ok(v) ? fmt(v, d, d) : "—");
const SYMBOLES = { USD: "$", EUR: "€", GBP: "£" };
const argent = (v, dev = "USD", d = 2) => (ok(v) ? `${fmt(v, d, d)} ${SYMBOLES[dev] || dev}` : "—");
const signe = (v) => (v > 0 ? "+" : v < 0 ? "−" : "");
const argentSigne = (v, dev, d = 2) => (ok(v) ? `${signe(v)}${argent(Math.abs(v), dev, d)}` : "—");
const pct = (v, d = 2) => (ok(v) ? `${signe(v)}${fmt(Math.abs(v), d, d)} %` : "—");
const note = (v) => (ok(v) ? fmt(v, 0, 2) : "—");
const prixTexte = (v) => (ok(v) ? fmt(v, v >= 1000 ? 0 : 2, v >= 1000 ? 0 : 2) : "—");
const classeVar = (v) => (!ok(v) || v === 0 ? "gris" : v > 0 ? "hausse" : "baisse");
const classeNote20 = (v) => (!ok(v) ? "gris" : v >= 14 ? "hausse" : v < 10 ? "baisse" : "");
const pad = (n) => String(n).padStart(2, "0");
const isoJour = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const aMinuit = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const plusJours = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const versDate = (jour, hhmm) => {
  const [y, m, d] = jour.split("-").map(Number);
  const [hh, mm] = String(hhmm || "0:0").split(":").map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0);
};
const dateJour = (jour) => versDate(jour, "0:0");
const ecartJours = (d) => Math.round((aMinuit(d) - aMinuit(new Date())) / 864e5);
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function nomJour(d, court = false) {
  const n = ecartJours(d);
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return "Demain";
  if (n === -1) return "Hier";
  const j = JOURS[d.getDay()];
  if (court) return majuscule(j.slice(0, 3)) + ".";
  return majuscule(j) + (n > 6 || n < -1 ? ` ${d.getDate()}/${pad(d.getMonth() + 1)}` : "");
}
const quand = (d) => { const n = nomJour(d); return n === "Aujourd'hui" || n === "Demain" || n === "Hier" ? n.toLowerCase() : n.toLowerCase(); };
function duree(min) {
  min = Math.max(0, Math.round(min));
  const hh = Math.floor(min / 60), mm = min % 60;
  return hh ? `${hh} h${mm ? " " + pad(mm) : ""}` : `${mm} min`;
}
function ilYa(date) {
  const d = new Date(date), min = (Date.now() - d) / 6e4;
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${Math.round(min)} min`;
  if (ecartJours(d) === 0) return hm(d);
  return `${nomJour(d, true)} ${hm(d)}`;
}
const lienSur = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
const hacher = (t) => { let x = 7; for (const c of String(t)) x = (x * 31 + c.codePointAt(0)) | 0; return Math.abs(x); };
const lire = (k, def) => { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch { return def; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein ou bloqué */ } };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const reduit = matchMedia("(prefers-reduced-motion: reduce)");

const ICONES = {
  ouvrir: "M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7",
  fermer: "M6 6l12 12M18 6L6 18",
  coche: "M5 12.5l4.2 4.2L19 7",
  plus: "M12 5v14M5 12h14",
  fleche: "M12 3l5.5 9h-3.5v9h-4v-9H6.5z",
  soleil: "M12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9zM12 2v2.2M12 19.8V22M2 12h2.2M19.8 12H22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6",
  lune: "M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z",
  eclaircie: "M8 3v1.6M3 8h1.6M4.5 4.5l1.1 1.1M11.5 4.5l-1.1 1.1M5.6 10.2A3 3 0 1 1 10.7 7M9 20h8.5a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8.6 12.2 4 4 0 0 0 9 20z",
  nuage: "M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.6 4.5 4.5 0 0 0 7 18.5z",
  pluie: "M7 14.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 5.6 4.5 4.5 0 0 0 7 14.5zM9 17.5l-1 3M13 17.5l-1 3M17 17.5l-1 3",
  neige: "M7 14.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 5.6 4.5 4.5 0 0 0 7 14.5zM8 18.5h.01M12 20h.01M16 18.5h.01M10 21.5h.01M14 21.5h.01",
  orage: "M7 14h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 5.1 4.5 4.5 0 0 0 7 14zM13 15.5l-3 4h3.5l-2.5 3.5",
  brume: "M4 9h16M3 13h18M6 17h12",
};
const icone = (nom, extra = {}) => s("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 1.7, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", ...extra }, s("path", { d: ICONES[nom] }));
const fleche = (dir) => icone("fleche", { style: `transform: rotate(${Math.round((dir ?? 0) + 180)}deg)` });

const METEO = (code, jour = true) => {
  if (code === 0) return [jour ? "soleil" : "lune", "Ciel dégagé"];
  if (code === 1) return [jour ? "eclaircie" : "lune", "Plutôt dégagé"];
  if (code === 2) return ["eclaircie", "Éclaircies"];
  if (code === 3) return ["nuage", "Couvert"];
  if (code === 45 || code === 48) return ["brume", "Brouillard"];
  if (code >= 51 && code <= 57) return ["pluie", "Bruine"];
  if (code >= 61 && code <= 67) return ["pluie", code === 61 ? "Pluie faible" : code === 65 ? "Forte pluie" : "Pluie"];
  if (code >= 71 && code <= 77) return ["neige", "Neige"];
  if (code >= 80 && code <= 82) return ["pluie", "Averses"];
  if (code === 85 || code === 86) return ["neige", "Averses de neige"];
  if (code >= 95) return ["orage", "Orage"];
  return ["nuage", "—"];
};

/* =========================================================
   2. Réglages et état
   ========================================================= */
const DEFAUTS = {
  serveur: "", cle: "", prenom: "Alexis", index: "", objectif: 3, golfNom: "", golfLat: null, golfLon: null,
  finJournee: "22:30", debutWeekend: "09:00", seuilAction: 3, seuilPortefeuille: 2, son: false, notifs: false, eco: "auto", demo: false,
};
let R = { ...DEFAUTS, ...lire("alx.reglages", {}) };
try { // reprend les réglages de l'ancienne page
  if (!R.serveur && localStorage.getItem("serveur")) {
    R.serveur = localStorage.getItem("serveur") || "";
    R.cle = localStorage.getItem("cle") || "";
    R.index = localStorage.getItem("index") || R.index;
    ecrire("alx.reglages", R);
  }
} catch { /* rien */ }
const sauverReglages = () => ecrire("alx.reglages", R);
const ecoActif = () => R.eco === "oui" || (R.eco === "auto" && ((navigator.hardwareConcurrency || 8) <= 4 || reduit.matches));
const configure = () => R.demo || !!(R.serveur && R.cle);

const SOURCES = {
  pronote: { nom: "Pronote", chemin: "/dashboard", toutes: 5 * 60e3, boot: "Liaison Pronote" },
  marches: { nom: "eToro", chemin: "/dashboard/marches", toutes: 60e3, boot: "Portefeuille eToro" },
  prix: { nom: "Prix", chemin: "/dashboard/prix", toutes: 15e3 },
  agenda: { nom: "Agenda", chemin: "/dashboard/agenda", toutes: 10 * 60e3, boot: "Agenda Google" },
  mails: { nom: "Mails", chemin: "/dashboard/mails", toutes: 2 * 60e3, boot: "Messagerie" },
  news: { nom: "News", chemin: "/dashboard/news", toutes: 10 * 60e3, boot: "Fil d'infos" },
  meteo: { nom: "Météo", toutes: 20 * 60e3, boot: "Météo locale" },
  golf: { nom: "Golf", toutes: 30 * 60e3 },
};
const S = Object.fromEntries(Object.keys(SOURCES).map((k) => [k, { etat: "attente", data: null, erreur: null, raison: null, maj: null, ancien: false }]));
const UI = { plage: "jour", tri: "valeur", sens: -1, matiere: null };
const Activite = { n: 0 };
let kiosque = false, verrou = null;

/* =========================================================
   3. Chargement des données
   ========================================================= */
async function appel(chemin) {
  const base = String(R.serveur || "").trim().replace(/\/+$/, "");
  const ctrl = new AbortController();
  const minuteur = setTimeout(() => ctrl.abort(), 45000);
  let r;
  try { r = await fetch(`${base}${chemin}?cle=${encodeURIComponent(R.cle)}`, { cache: "no-store", signal: ctrl.signal }); }
  catch (e) {
    const err = new Error(e.name === "AbortError" ? "Le serveur met trop de temps à répondre" : "Serveur injoignable : vérifie l'adresse dans les réglages");
    err.status = 0; throw err;
  } finally { clearTimeout(minuteur); }
  let d = null;
  try { d = await r.json(); } catch { /* pas du JSON */ }
  if (!r.ok) {
    const err = new Error(d?.erreur || (r.status === 404 ? "Fonction absente du serveur" : `Erreur ${r.status}`));
    err.status = r.status; throw err;
  }
  return d;
}

let position = lire("alx.position", null);
function localiser() {
  return new Promise((fini) => {
    if (!navigator.geolocation) return fini(position);
    navigator.geolocation.getCurrentPosition(
      (p) => { position = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), at: Date.now() }; ecrire("alx.position", position); fini(position); },
      () => fini(position), { timeout: 8000, maximumAge: 30 * 60e3 });
  });
}
const BRUXELLES = { lat: 50.85, lon: 4.35 };
async function chargerMeteo() {
  const p = position && Date.now() - position.at < 6 * 3600e3 ? position : (await localiser()) || BRUXELLES;
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=2`);
  if (!r.ok) throw new Error("Météo indisponible");
  return r.json();
}
function scoreHeure(x) {
  let sc = 100;
  sc -= Math.max(0, x.vent - 10) * 2.4;
  sc -= Math.max(0, x.rafales - 28) * 1.1;
  sc -= x.pluieP * 0.4 + Math.min(x.pluieMm, 5) * 10;
  if (x.temp < 6) sc -= (6 - x.temp) * 3.5;
  if (x.temp > 30) sc -= (x.temp - 30) * 3;
  return Math.max(0, Math.min(100, sc));
}
async function chargerGolf() {
  const p = R.golfLat != null ? { lat: R.golfLat, lon: R.golfLon } : position || BRUXELLES;
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&hourly=temperature_2m,precipitation_probability,precipitation,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code&daily=sunrise,sunset,temperature_2m_max&timezone=auto&forecast_days=3`);
  if (!r.ok) throw new Error("Météo du golf indisponible");
  const d = await r.json(), H = d.hourly;
  const heures = H.time.map((t, i) => ({
    t: new Date(t), vent: H.wind_speed_10m[i] ?? 0, rafales: H.wind_gusts_10m[i] ?? 0, dir: H.wind_direction_10m[i] ?? 0,
    pluieP: H.precipitation_probability[i] ?? 0, pluieMm: H.precipitation[i] ?? 0, temp: H.temperature_2m[i] ?? 10, code: H.weather_code[i],
  }));
  for (const x of heures) x.score = scoreHeure(x);
  const jours = d.daily.time.map((j, i) => {
    const lever = new Date(d.daily.sunrise[i]), coucher = new Date(d.daily.sunset[i]);
    const jouables = heures.filter((x) => isoJour(x.t) === j && x.t.getTime() >= lever.getTime() + 30 * 60e3
      && x.t.getTime() + 60 * 60e3 <= coucher.getTime() && x.t.getTime() + 60 * 60e3 > Date.now());
    let meilleur = null;
    for (let k = 0; k < jouables.length; k++) {
      const fen = [jouables[k]];
      for (let n = k + 1; n < jouables.length && fen.length < 3 && jouables[n].t - fen[fen.length - 1].t === 3600e3; n++) fen.push(jouables[n]);
      const sc = fen.reduce((a, x) => a + x.score, 0) / fen.length - (fen.length < 3 ? 6 : 0);
      if (!meilleur || sc > meilleur.score) meilleur = { score: sc, debut: fen[0].t, fin: new Date(fen[fen.length - 1].t.getTime() + 3600e3), heures: fen };
    }
    const ref = meilleur?.heures || [];
    const moy = (k) => (ref.length ? ref.reduce((a, x) => a + x[k], 0) / ref.length : null);
    return { jour: j, lever, coucher, meilleur, score: meilleur?.score ?? null, vent: moy("vent"), rafales: moy("rafales"), dir: ref[Math.floor(ref.length / 2)]?.dir ?? 0, pluieP: moy("pluieP"), temp: moy("temp"), tmax: d.daily.temperature_2m_max[i], fini: !meilleur };
  });
  return { maj: new Date().toISOString(), jours, heures: heures.filter((x) => x.t.getTime() > Date.now() - 3600e3).slice(0, 48), lieu: R.golfNom || "" };
}
const verdictJour = (j) => {
  if (!j || j.fini) return { texte: ecartJours(dateJour(j?.jour || isoJour(new Date()))) === 0 ? "Trop tard" : "—", cle: "limite" };
  const sc = j.score;
  return sc >= 72 ? { texte: "Parfait", cle: "parfait" } : sc >= 50 ? { texte: "Jouable", cle: "jouable" } : sc >= 28 ? { texte: "Limite", cle: "limite" } : { texte: "À éviter", cle: "eviter" };
};

function normaliserPronote(d) {
  const auj = isoJour(new Date());
  const jours = d.semaine?.length ? d.semaine : [{ jour: auj, cours: (d.cours || []).map((c) => ({ ...c, type: "cours" })) }];
  d._jours = jours.map((j) => ({
    jour: j.jour,
    cours: (j.cours || []).map((c) => ({ ...c, type: c.type || "cours", d1: c.debutISO ? new Date(c.debutISO) : versDate(j.jour, c.debut), d2: c.finISO ? new Date(c.finISO) : versDate(j.jour, c.fin) })),
  }));
  d.notes ||= []; d.devoirs ||= []; d.matieres ||= [];
  return d;
}
function normaliserAgenda(d) { d._ev = (d.evenements || []).map((e) => ({ ...e, d1: new Date(e.debut), d2: new Date(e.fin) })); return d; }

const RAISON_ANCIEN = "Ton serveur n'a pas encore cette fonction : remplace server.mjs par la nouvelle version";
const enCours = {};
async function charger(id, force = false) {
  if (enCours[id] && !force) return enCours[id];
  const src = SOURCES[id], st = S[id];
  Activite.n++;
  enCours[id] = (async () => {
    try {
      let d;
      if (id === "meteo") d = await chargerMeteo();
      else if (id === "golf") d = await chargerGolf();
      else if (R.demo) { await pause(250 + Math.random() * 500); d = Demo[id](); }
      else d = await appel(src.chemin);
      if (d && d.actif === false) { st.etat = "off"; st.raison = d.raison || null; st.data = null; }
      else {
        if (id === "pronote") normaliserPronote(d);
        if (id === "agenda") normaliserAgenda(d);
        st.data = d; st.etat = "ok"; st.erreur = null; st.ancien = !!d?.ancien; st.maj = new Date();
      }
    } catch (e) {
      st.reseau = e.status === 0;
      const ancienServeur = e.status === 404 || (st.reseau && S.pronote.etat === "ok" && ["marches", "prix", "agenda", "mails", "news"].includes(id));
      if (ancienServeur) { st.etat = "off"; st.raison = RAISON_ANCIEN; st.data = null; }
      else { st.erreur = e.message; if (st.data) { st.ancien = true; st.etat = "ok"; } else st.etat = "erreur"; }
    } finally {
      Activite.n--;
      delete enCours[id];
      apresChargement(id);
    }
  })();
  return enCours[id];
}

const DEPENDANCES = {
  pronote: ["cours", "devoirs", "moyenne", "libre"],
  marches: ["marches"],
  agenda: ["agenda", "libre"],
  mails: ["mails"],
  golf: ["golf"],
};
function apresChargement(id) {
  if (["pronote", "agenda"].includes(id)) libreCache.minute = -1;
  if (id === "pronote" && S.pronote.etat === "ok") { // une ancienne version du serveur ne connaît pas les nouvelles adresses
    for (const autre of ["marches", "agenda", "mails", "news"]) {
      const st = S[autre];
      if (st.etat === "erreur" && st.reseau) { st.etat = "off"; st.raison = RAISON_ANCIEN; apresChargement(autre); }
    }
  }
  if (id === "prix") { if (S.prix.data?.prix) appliquerPrix(S.prix.data.prix); verifierAlertes("marches"); return; }
  for (const m of DEPENDANCES[id] || []) rendreModule(m);
  if (id === "meteo") majMeteoTexte();
  if (["pronote", "agenda", "marches"].includes(id)) { majSatellites(); majProchain(); }
  if (id === "news" || id === "marches") majTicker();
  if (id === "marches" && S.marches.data) for (const p of S.marches.data.positions) if (ok(p.prix)) derniersPrix.set(String(p.id), p.prix);
  majLiaisons();
  majLigneBoot(id);
  verifierAlertes(id);
  if (focusActuel?.sources?.includes(id)) rafraichirFocus();
}

const prochainePassage = {};
function planifier() {
  setInterval(() => {
    const t = Date.now();
    if (document.hidden && !kiosque) return;
    for (const [id, src] of Object.entries(SOURCES)) {
      if (id === "prix" && S.marches.etat !== "ok") continue;
      if (!R.demo && !["meteo", "golf"].includes(id) && !R.serveur) continue;
      if (t >= (prochainePassage[id] || 0)) { prochainePassage[id] = t + src.toutes; charger(id); }
    }
  }, 1000);
}

/* =========================================================
   4. Calculs : journée, temps libre, prochain rendez-vous
   ========================================================= */
const coursDuJour = (jour = isoJour(new Date())) => S.pronote.data?._jours?.find((j) => j.jour === jour)?.cours || [];
const evDuJour = (jour) => {
  const debut = dateJour(jour), fin = plusJours(debut, 1);
  return (S.agenda.data?._ev || []).filter((e) => e.d1 < fin && e.d2 > debut);
};
function prochainJourCours() {
  const auj = isoJour(new Date());
  const j = (S.pronote.data?._jours || []).find((x) => x.jour > auj && x.cours.some((c) => !c.annule && c.type === "cours"));
  return j?.jour || null;
}
function fusionner(intervalles) {
  const tri = intervalles.filter((x) => x.d2 > x.d1).sort((a, b) => a.d1 - b.d1);
  const out = [];
  for (const x of tri) {
    const der = out[out.length - 1];
    if (der && x.d1 <= der.d2) { if (x.d2 > der.d2) der.d2 = x.d2; } else out.push({ d1: x.d1, d2: x.d2 });
  }
  return out;
}
const minutes = (liste) => liste.reduce((a, x) => a + (x.d2 - x.d1) / 6e4, 0);
const libreCache = { minute: -1, valeur: null };
function calculLibre(now = new Date()) {
  const cle = Math.floor(now.getTime() / 6e4);
  if (libreCache.minute === cle && libreCache.valeur) return libreCache.valeur;
  const jour = isoJour(now);
  const fin = versDate(jour, R.finJournee || "22:30");
  let debut = new Date(now);
  if ([0, 6].includes(now.getDay())) { const dw = versDate(jour, R.debutWeekend || "09:00"); if (dw > debut) debut = dw; }
  const res = { libre: 0, coursMin: 0, agendaMin: 0, devoirsMin: 0, debut, fin, blocs: [], fenetres: [], devoirs: [], fini: fin <= debut };
  if (!res.fini) {
    const borne = (x) => ({ ...x, d1: new Date(Math.max(x.d1, debut)), d2: new Date(Math.min(x.d2, fin)) });
    const cours = coursDuJour(jour).filter((c) => !c.annule && c.d2 > debut && c.d1 < fin).map((c) => borne({ type: "cours", titre: c.matiere, d1: c.d1, d2: c.d2 }));
    const ev = evDuJour(jour).filter((e) => !e.journee && e.d2 > debut && e.d1 < fin).map((e) => borne({ type: "agenda", titre: e.titre, d1: e.d1, d2: e.d2 }));
    const occupe = fusionner([...cours, ...ev]);
    res.coursMin = minutes(fusionner(cours));
    res.agendaMin = Math.max(0, minutes(occupe) - res.coursMin);
    res.blocs = [...cours, ...ev].sort((a, b) => a.d1 - b.d1);
    const echeance = prochainJourCours(), demain = isoJour(plusJours(now, 1));
    res.devoirs = echeance === demain ? (S.pronote.data?.devoirs || []).filter((x) => !x.fait && x.pour <= echeance) : [];
    res.devoirsMin = res.devoirs.reduce((a, x) => a + (x.duree || 30), 0);
    // fenêtres libres (on place les devoirs dans les premiers trous)
    let curseur = debut, aPlacer = res.devoirsMin;
    const trous = [];
    for (const o of occupe) { if (o.d1 > curseur) trous.push({ d1: curseur, d2: o.d1 }); if (o.d2 > curseur) curseur = o.d2; }
    if (fin > curseur) trous.push({ d1: curseur, d2: fin });
    for (const t of trous) {
      const longueur = (t.d2 - t.d1) / 6e4;
      if (aPlacer >= longueur) { res.blocs.push({ type: "devoirs", titre: "Devoirs", d1: t.d1, d2: t.d2 }); aPlacer -= longueur; continue; }
      let d1 = t.d1;
      if (aPlacer > 0) { const d2 = new Date(t.d1.getTime() + aPlacer * 6e4); res.blocs.push({ type: "devoirs", titre: "Devoirs", d1, d2 }); d1 = d2; aPlacer = 0; }
      res.fenetres.push({ d1, d2: t.d2 });
    }
    res.libre = minutes(res.fenetres);
    res.blocs.sort((a, b) => a.d1 - b.d1);
  }
  libreCache.minute = cle; libreCache.valeur = res;
  return res;
}
function evolutionMoyenne(notes) {
  const valides = notes.filter((n) => ok(n.note) && n.sur).map((n) => ({ t: dateJour(n.date).getTime() + 12 * 36e5, m: n.matiere, v: (n.note / n.sur) * 20, c: n.coef || 1 })).sort((a, b) => a.t - b.t);
  const parMat = new Map(), pts = [];
  for (const n of valides) {
    const a = parMat.get(n.m) || { s: 0, c: 0 };
    a.s += n.v * n.c; a.c += n.c; parMat.set(n.m, a);
    const moys = [...parMat.values()].map((x) => x.s / x.c);
    const g = moys.reduce((x, y) => x + y, 0) / moys.length;
    if (pts.length && pts[pts.length - 1][0] === n.t) pts[pts.length - 1][1] = g; else pts.push([n.t, g]);
  }
  return pts;
}

/* =========================================================
   5. Graphiques (SVG faits main)
   ========================================================= */
let rafraichissement = false; // vrai pendant une mise à jour en direct : pas de nouvelle animation
function dessinerCourbe(g, pts, { base = null, couleur = null, couleurAuto = false, format = String, formatT = String, anime = true } = {}) {
  g.replaceChildren();
  anime = anime && !rafraichissement && !reduit.matches;
  if (!pts || pts.length < 2) return;
  const W = 600, H = 200;
  const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  const ys = pts.map((p) => p[1]);
  let ymin = Math.min(...ys, ok(base) ? base : Infinity), ymax = Math.max(...ys, ok(base) ? base : -Infinity);
  if (ymax - ymin < 1e-9) { ymax += 1; ymin -= 1; }
  const marge = (ymax - ymin) * 0.14; ymin -= marge; ymax += marge;
  const X = (t) => ((t - t0) / (t1 - t0 || 1)) * W;
  const Y = (v) => H - ((v - ymin) / (ymax - ymin)) * H;
  const dernier = ys[ys.length - 1];
  const coul = couleur || (couleurAuto ? (dernier >= (ok(base) ? base : ys[0]) ? "var(--hausse)" : "var(--baisse)") : "var(--holo)");
  const id = "g" + Math.random().toString(36).slice(2, 9);
  const chemin = pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("");
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true" },
    s("defs", null,
      s("linearGradient", { id: `${id}a`, x1: 0, y1: 0, x2: 0, y2: 1 },
        s("stop", { offset: "0%", style: { stopColor: coul, stopOpacity: 0.3 } }), s("stop", { offset: "100%", style: { stopColor: coul, stopOpacity: 0 } })),
      s("clipPath", { id: `${id}c` }, s("rect", { x: 0, y: -20, width: anime ? 0 : W, height: H + 40 },
        anime ? s("animate", { attributeName: "width", from: 0, to: W, dur: "1.3s", fill: "freeze", calcMode: "spline", keyTimes: "0;1", keySplines: "0.2 0.8 0.2 1" }) : null))),
    [0.25, 0.5, 0.75].map((f) => s("line", { class: "grille", x1: 0, x2: W, y1: H * f, y2: H * f })),
    ok(base) ? s("line", { class: "base", x1: 0, x2: W, y1: Y(base), y2: Y(base) }) : null,
    s("g", { "clip-path": `url(#${id}c)` },
      s("path", { d: `${chemin}L${W},${H}L0,${H}Z`, fill: `url(#${id}a)` }),
      s("path", { d: chemin, class: "ligne-courbe", style: { stroke: coul } })));
  const curseur = h("div", { class: "curseur" });
  const bulle = h("div", { class: "bulle plaque" });
  const point = h("div", { class: "point", style: { left: `${(X(t1) / W) * 100}%`, top: `${(Y(dernier) / H) * 100}%`, background: coul, color: coul } });
  g.append(svg, curseur, bulle, point);
  const montrer = (e) => {
    const r = g.getBoundingClientRect();
    const x = Math.max(0, Math.min(r.width, e.clientX - r.left));
    const t = t0 + (x / r.width) * (t1 - t0);
    let lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pts[mid][0] < t) lo = mid; else hi = mid; }
    const p = Math.abs(pts[lo][0] - t) < Math.abs(pts[hi][0] - t) ? pts[lo] : pts[hi];
    const px = (X(p[0]) / W) * r.width;
    curseur.style.left = `${px}px`;
    bulle.style.left = `${Math.max(50, Math.min(r.width - 50, px))}px`;
    bulle.replaceChildren(format(p[1]), h("small", null, formatT(p[0])));
    g.classList.add("actif");
  };
  g.onpointermove = montrer;
  g.onpointerdown = montrer;
  g.onpointerleave = () => g.classList.remove("actif");
}

function graphiqueGolf(heures, jours) {
  const W = 960, H = 220, pas = W / Math.max(1, heures.length);
  const ventMax = Math.max(35, ...heures.map((x) => x.rafales));
  const Yv = (v) => H - 26 - (v / ventMax) * (H - 50);
  const elems = [];
  const leverIdx = heures.findIndex((x) => x.t >= jours[0].lever);
  if (leverIdx > 0) elems.push(s("rect", { x: 0, y: 0, width: leverIdx * pas, height: H - 22, fill: "rgba(0,0,0,.35)" }));
  for (const j of jours) { // nuits en sombre
    const nuitDebut = heures.findIndex((x) => x.t >= j.coucher);
    const lendemain = jours.find((k) => k.jour > j.jour);
    let nuitFin = lendemain ? heures.findIndex((x) => x.t >= lendemain.lever) : heures.length;
    if (nuitDebut >= 0) { if (nuitFin < 0) nuitFin = heures.length; elems.push(s("rect", { x: nuitDebut * pas, y: 0, width: Math.max(0, (nuitFin - nuitDebut) * pas), height: H - 22, fill: "rgba(0,0,0,.35)" })); }
  }
  heures.forEach((x, i) => {
    const hp = (x.pluieP / 100) * (H - 50);
    elems.push(s("rect", { x: i * pas + 1, y: H - 26 - hp, width: Math.max(1, pas - 2), height: hp, fill: "rgba(143,227,245,.22)" }));
    if (x.t.getHours() % 6 === 0) elems.push(s("text", { x: i * pas + 2, y: H - 8, fill: "#5a7c88", "font-size": 12, "font-family": "Barlow SC, sans-serif" }, x.t.getHours() === 0 ? nomJour(x.t, true) : `${x.t.getHours()}h`));
  });
  const ligne = (k, coul, epais) => s("path", { d: heures.map((x, i) => `${i ? "L" : "M"}${(i + 0.5) * pas},${Yv(x[k]).toFixed(1)}`).join(""), fill: "none", stroke: coul, "stroke-width": epais, "stroke-dasharray": k === "rafales" ? "4 4" : null });
  elems.push(ligne("rafales", "rgba(233,185,73,.5)", 1.2), ligne("vent", "#e9b949", 2));
  return s("svg", { viewBox: `0 0 ${W} ${H}`, style: "width:100%;height:auto;display:block", role: "img", "aria-label": "Vent et risque de pluie sur 48 heures" }, ...elems);
}

/* =========================================================
   6. Les modules
   ========================================================= */
const message = (titre, texte, extra) => h("div", { class: "message" }, h("strong", null, titre), texte ? h("span", null, texte) : null, extra);
const squelette = () => h("div", { class: "squelette" }, h("i"), h("i"), h("i"));
const ind = (label, valeur, cls = "") => h("div", { class: "indicateur plaque" }, h("span", null, label), h("b", { class: cls }, valeur));
const COULEURS_NOMS = ["#8fe3f5", "#e9b949", "#4ff0a8", "#a9c8d2", "#f0c987", "#7fc8d8"];
const initiales = (nom) => String(nom || "?").replace(/["']/g, "").split(/[\s.@_-]+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("") || "?";
function logoActif(p) {
  const repli = () => h("span", { class: "logo", style: { background: COULEURS_NOMS[hacher(p.symbole) % COULEURS_NOMS.length] } }, String(p.symbole || "?").replace(/\..*/, "").slice(0, 4));
  const src = lienSur(p.logo);
  if (!src) return repli();
  return h("span", { class: "logo" }, h("img", { src, alt: "", loading: "lazy", referrerpolicy: "no-referrer", onerror: (e) => e.target.parentElement.replaceWith(repli()) }));
}
function remplirTicks(el, t = []) {
  el.replaceChildren(...Array.from({ length: 8 }, (_, i) => { const v = t[t.length - 8 + i]; return h("i", { class: v > 0 ? "h" : v < 0 ? "b" : "" }); }));
  el.setAttribute("aria-label", `${t.filter((x) => x > 0).length} hausses et ${t.filter((x) => x < 0).length} baisses sur les derniers mouvements`);
  return el;
}

// --- Cours ---
function carteCours(corps) {
  const now = new Date(), liste = coursDuJour();
  if (!liste.length) {
    const pj = prochainJourCours();
    const premier = pj ? coursDuJour(pj).find((c) => !c.annule) : null;
    corps.append(message("Pas cours aujourd'hui", premier ? `${nomJour(dateJour(pj))} : ${premier.matiere} à ${premier.debut}${premier.salle ? `, salle ${premier.salle}` : ""}` : "Profites-en."));
    return;
  }
  const suivant = liste.find((c) => !c.annule && c.d1 > now);
  const ul = h("div", { class: "liste" });
  for (const c of liste) {
    const passe = c.d2 <= now, actuel = c.d1 <= now && now < c.d2 && !c.annule;
    let tag = null;
    if (c.annule) tag = h("span", { class: "tag annule" }, c.statut || "Annulé");
    else if (c.controle) tag = h("span", { class: "tag controle" }, "Contrôle");
    else if (c === suivant) tag = h("span", { class: "tag" }, `dans ${duree((c.d1 - now) / 6e4)}`);
    ul.append(h("div", { class: `ligne${passe ? " passe" : ""}${actuel ? " en-cours" : ""}` },
      h("div", { class: "heure" }, h("b", null, c.debut), c.fin),
      h("div", { style: { minWidth: 0 } },
        h("div", { class: "titre" }, c.matiere),
        h("div", { class: "sous" }, [c.salle, c.prof].filter(Boolean).join(", ")),
        actuel ? h("div", { class: "progres" }, h("i", { style: { width: `${((now - c.d1) / (c.d2 - c.d1)) * 100}%` } })) : null),
      h("div", null, tag)));
  }
  corps.append(ul);
  const vrais = liste.filter((c) => !c.annule && c.type === "cours");
  const dernier = vrais[vrais.length - 1];
  if (dernier) corps.append(h("div", { class: "pied" }, h("span", null, dernier.d2 > now ? `Fin des cours à ${dernier.fin}` : "Cours terminés pour aujourd'hui"), h("span", { class: "tab" }, `${vrais.length} cours`)));
}
function detailCours(corps) {
  const jours = (S.pronote.data?._jours || []).filter((j) => j.cours.length || ![0, 6].includes(dateJour(j.jour).getDay()));
  if (!jours.length) { corps.append(message("Aucun cours cette semaine", "Pronote n'a rien renvoyé pour les 7 prochains jours.")); return; }
  if (!S.pronote.data.semaine) corps.append(h("p", { style: { marginBottom: "12px" } }, "Ton serveur n'envoie que les cours du jour. Mets server.mjs à jour pour voir toute la semaine."));
  const tous = jours.flatMap((j) => j.cours);
  const hMin = Math.min(8, ...tous.map((c) => c.d1.getHours()));
  const hMax = Math.max(17, ...tous.map((c) => c.d2.getHours() + (c.d2.getMinutes() ? 1 : 0)));
  const pas = 48, hauteur = (hMax - hMin) * pas;
  const grille = h("div", { class: "semaine", style: { "--jours": jours.length, "--pas-heure": `${pas}px` } }, h("div"));
  const auj = isoJour(new Date());
  for (const j of jours) grille.append(h("div", { class: `entete${j.jour === auj ? " aujourdhui" : ""}` }, nomJour(dateJour(j.jour))));
  const axe = h("div", { class: "axe", style: { height: `${hauteur}px` } });
  for (let x = hMin; x <= hMax; x++) axe.append(h("span", { style: { top: `${(x - hMin) * pas}px` } }, `${x}h`));
  grille.append(axe);
  for (const j of jours) {
    const col = h("div", { class: "col", style: { height: `${hauteur}px` } });
    for (const c of j.cours) {
      const top = (c.d1.getHours() + c.d1.getMinutes() / 60 - hMin) * pas;
      const haut = Math.max(24, ((c.d2 - c.d1) / 36e5) * pas - 3);
      col.append(h("div", { class: `creneau plaque${c.annule ? " annule" : ""}${c.controle ? " controle" : ""}${c.type !== "cours" ? " activite" : ""}`, style: { top: `${top}px`, height: `${haut}px` }, title: `${c.matiere} ${c.debut}–${c.fin}${c.salle ? `, ${c.salle}` : ""}${c.prof ? `, ${c.prof}` : ""}` },
        h("b", null, c.matiere), h("span", null, `${c.debut}–${c.fin}${c.salle ? `  ${c.salle}` : ""}`),
        haut > 52 && (c.controle || c.annule) ? h("div", { style: { marginTop: "4px" } }, h("span", { class: c.annule ? "tag annule" : "tag controle" }, c.annule ? c.statut || "Annulé" : "Contrôle")) : null));
    }
    if (j.jour === auj) {
      const now = new Date(), y = (now.getHours() + now.getMinutes() / 60 - hMin) * pas;
      if (y > 0 && y < hauteur) col.append(h("div", { style: { position: "absolute", left: 0, right: 0, top: `${y}px`, height: "2px", background: "var(--or)", boxShadow: "0 0 8px var(--or)", zIndex: 2 } }));
    }
    grille.append(col);
  }
  corps.append(h("div", { class: "defile-x" }, grille));
  const aNoter = tous.filter((c) => c.controle || c.annule);
  if (aNoter.length) {
    corps.append(h("h3", null, "À noter"));
    corps.append(h("div", { class: "liste" }, aNoter.map((c) => h("div", { class: "ligne" },
      h("div", { class: "heure" }, h("b", null, nomJour(c.d1, true)), c.debut),
      h("div", { style: { minWidth: 0 } }, h("div", { class: "titre" }, c.matiere), h("div", { class: "sous" }, [c.salle, c.prof].filter(Boolean).join(", "))),
      h("span", { class: c.annule ? "tag annule" : "tag controle" }, c.annule ? c.statut || "Annulé" : "Contrôle")))));
  }
}

// --- Devoirs ---
function grouperParJour(liste, cle) {
  const m = new Map();
  for (const x of liste) { if (!m.has(x[cle])) m.set(x[cle], []); m.get(x[cle]).push(x); }
  return [...m];
}
function ligneDevoir(d, complet, echeance) {
  const urgent = !d.fait && echeance && d.pour <= echeance;
  return h("div", { class: "ligne", style: { gridTemplateColumns: "1fr auto" } },
    h("div", { style: { minWidth: 0, opacity: d.fait ? 0.45 : 1 } },
      h("div", { class: "titre", style: d.fait ? { textDecoration: "line-through" } : null }, d.matiere),
      complet ? h("div", { class: "texte-long" }, d.texte || "(pas de consigne)") : h("div", { class: "sous deux" }, d.texte)),
    h("div", { style: { display: "grid", justifyItems: "end", gap: "5px", alignSelf: "start" } },
      d.fait ? h("span", { class: "tag direct" }, "Fait") : urgent ? h("span", { class: "tag urgent" }, quand(dateJour(d.pour)) === "demain" ? "Demain" : "Bientôt") : null,
      d.duree ? h("span", { class: "gris-3 tab", style: { fontSize: "12.5px" } }, `~${d.duree} min`) : null,
      complet && d.pj ? h("span", { class: "gris-3", style: { fontSize: "12.5px" } }, `${d.pj} pièce${d.pj > 1 ? "s" : ""} jointe${d.pj > 1 ? "s" : ""}`) : null));
}
function carteDevoirs(corps, art) {
  const tous = S.pronote.data.devoirs, aFaire = tous.filter((d) => !d.fait);
  $(".etat", art).textContent = aFaire.length ? `${aFaire.length} à faire` : "à jour";
  if (!aFaire.length) { corps.append(message("Rien à faire", tous.length ? "Tous tes devoirs sont faits." : "Aucun devoir dans les deux semaines.")); return; }
  const echeance = prochainJourCours();
  const liste = h("div", { class: "liste" });
  for (const [jour, items] of grouperParJour(aFaire.slice(0, 5), "pour")) {
    liste.append(h("div", { class: "groupe" }, nomJour(dateJour(jour))));
    for (const d of items) liste.append(ligneDevoir(d, false, echeance));
  }
  corps.append(liste);
  if (aFaire.length > 5) corps.append(h("div", { class: "pied" }, h("span", null, `Et ${aFaire.length - 5} autre${aFaire.length - 5 > 1 ? "s" : ""}`), h("span", { class: "or" }, "Tout voir")));
}
function detailDevoirs(corps) {
  const tous = [...S.pronote.data.devoirs].sort((a, b) => a.pour.localeCompare(b.pour) || a.fait - b.fait);
  if (!tous.length) { corps.append(message("Aucun devoir", "Rien dans Pronote pour les deux prochaines semaines.")); return; }
  const echeance = prochainJourCours();
  const liste = h("div", { class: "liste" });
  for (const [jour, items] of grouperParJour(tous, "pour")) {
    liste.append(h("div", { class: "groupe" }, nomJour(dateJour(jour))));
    for (const d of items) liste.append(ligneDevoir(d, true, echeance));
  }
  corps.append(liste);
}

// --- Temps libre ---
const LEGENDE_LIBRE = { cours: "Cours", agenda: "Agenda", devoirs: "Devoirs", libre: "Libre" };
function carteLibre(corps) {
  const L = calculLibre();
  const cls = L.fini ? "gris" : L.libre >= 120 ? "hausse" : L.libre <= 0 ? "baisse" : "";
  corps.append(h("div", null,
    h("div", { class: `lecture ${cls}` }, L.fini ? "Fini" : duree(L.libre)),
    h("div", { class: "gris", style: { marginTop: "6px" } }, L.fini ? `Ta journée est terminée (fin réglée à ${R.finJournee}).` : `de temps libre d'ici ${R.finJournee}`)));
  if (L.fini) return;
  const parts = [["cours", L.coursMin], ["agenda", L.agendaMin], ["devoirs", L.devoirsMin], ["libre", L.libre]].filter(([, m]) => m > 0);
  corps.append(h("div", { class: "segments", role: "img", "aria-label": parts.map(([t, m]) => `${LEGENDE_LIBRE[t]} ${duree(m)}`).join(", ") }, parts.map(([t, m]) => h("i", { class: `s-${t}`, style: { flexGrow: m } }))));
  corps.append(h("div", { class: "legende" }, parts.map(([t, m]) => h("span", null, h("i", { class: `s-${t}` }), `${LEGENDE_LIBRE[t]} ${duree(m)}`))));
}
function detailLibre(corps) {
  const L = calculLibre();
  if (L.fini) { corps.append(message("Ta journée est terminée", `Ta fin de journée est réglée à ${R.finJournee}. Tu peux la changer dans les réglages.`)); return; }
  corps.append(h("div", { class: "lecture hausse" }, duree(L.libre)), h("p", { style: { marginTop: "6px" } }, `C'est le temps vraiment libre entre maintenant et ${R.finJournee}, une fois enlevés tes cours, ton agenda et le temps estimé de tes devoirs.`));
  const total = L.fin - L.debut;
  const frise = h("div", { class: "frise" });
  const couleurs = { cours: "var(--or)", agenda: "var(--holo)", devoirs: "repeating-linear-gradient(135deg, var(--texte-2) 0 3px, rgba(138,170,180,.4) 3px 6px)" };
  for (const b of L.blocs) frise.append(h("div", { class: "bloc", title: `${b.titre} ${hm(b.d1)}–${hm(b.d2)}`, style: { left: `${((b.d1 - L.debut) / total) * 100}%`, width: `${((b.d2 - b.d1) / total) * 100}%`, background: couleurs[b.type] } }, b.titre));
  for (const f of L.fenetres) frise.append(h("div", { class: "bloc", style: { left: `${((f.d1 - L.debut) / total) * 100}%`, width: `${((f.d2 - f.d1) / total) * 100}%`, background: "rgba(79,240,168,.85)" } }, "Libre"));
  const premiereHeure = new Date(L.debut); premiereHeure.setMinutes(0, 0, 0);
  for (let t = new Date(premiereHeure.getTime() + 36e5); t < L.fin; t = new Date(t.getTime() + 36e5)) frise.append(h("span", { class: "graduation", style: { left: `${((t - L.debut) / total) * 100}%` } }, `${t.getHours()}h`));
  corps.append(frise);
  corps.append(h("div", { class: "legende", style: { marginTop: "10px" } }, Object.entries(LEGENDE_LIBRE).map(([t, l]) => h("span", null, h("i", { class: `s-${t}` }), l))));
  corps.append(h("h3", null, "Devoirs comptés ce soir"));
  if (!L.devoirs.length) corps.append(h("p", null, prochainJourCours() === isoJour(plusJours(new Date(), 1)) ? "Aucun devoir à rendre pour demain." : "Pas cours demain : tes devoirs ne sont pas comptés ce soir."));
  else corps.append(h("div", { class: "liste" }, L.devoirs.map((d) => h("div", { class: "ligne", style: { gridTemplateColumns: "1fr auto" } }, h("div", { class: "titre" }, d.matiere), h("span", { class: "tab gris" }, d.duree ? `${d.duree} min` : "30 min (estimé)")))));
  corps.append(h("button", { class: "lien-action", onclick: () => ouvrirReglages("journee") }, "Changer l'heure de fin de journée"));
}

// --- Agenda ---
function ligneEvenement(e) {
  return h("div", { class: "ligne" },
    h("div", { class: "heure" }, e.journee ? h("b", null, "Jour") : [h("b", null, hm(e.d1)), hm(e.d2)]),
    h("div", { style: { minWidth: 0 } }, h("div", { class: "titre" }, e.titre), e.lieu ? h("div", { class: "sous" }, e.lieu) : null),
    h("span"));
}
function listeEvenements(evs) {
  const liste = h("div", { class: "liste" });
  const parJour = new Map();
  for (const e of evs) { const k = isoJour(e.journee ? new Date(Math.max(e.d1, aMinuit(new Date()))) : e.d1); if (!parJour.has(k)) parJour.set(k, []); parJour.get(k).push(e); }
  for (const [k, items] of parJour) { liste.append(h("div", { class: "groupe" }, nomJour(dateJour(k)))); for (const e of items) liste.append(ligneEvenement(e)); }
  return liste;
}
function carteAgenda(corps) {
  const now = new Date();
  const evs = S.agenda.data._ev.filter((e) => e.d2 > now).slice(0, 5);
  if (!evs.length) { corps.append(message("Rien de prévu", "Ton agenda est vide pour les huit prochains jours.")); return; }
  corps.append(listeEvenements(evs));
}
function detailAgenda(corps) {
  const now = new Date();
  const evs = S.agenda.data._ev.filter((e) => e.d2 > now);
  if (!evs.length) { corps.append(message("Rien de prévu", "Ton agenda est vide pour les huit prochains jours.")); return; }
  corps.append(listeEvenements(evs));
}

// --- Mails ---
function ligneMail(m) {
  return h("a", { class: "ligne mail", href: lienSur(m.lien) || "https://mail.google.com/", target: "_blank", rel: "noopener" },
    h("span", { class: "initiales", style: { background: COULEURS_NOMS[hacher(m.email || m.de) % COULEURS_NOMS.length] } }, initiales(m.de)),
    h("div", { style: { minWidth: 0 } }, h("div", { class: "titre" }, m.de), h("div", { class: "sous" }, m.sujet)),
    h("span", { class: "heure" }, m.date ? ilYa(m.date) : ""));
}
function carteMails(corps, art) {
  const liste = S.mails.data.mails || [];
  $(".etat", art).textContent = liste.length ? `${liste.length} non lu${liste.length > 1 ? "s" : ""}` : "rien de neuf";
  if (!liste.length) { corps.append(message("Aucun message important", "Seuls les mails écrits par de vraies personnes s'affichent ici.")); return; }
  corps.append(h("div", { class: "liste" }, liste.slice(0, 4).map(ligneMail)));
}
function detailMails(corps) {
  const liste = S.mails.data?.mails || [];
  corps.append(h("p", { style: { marginBottom: "12px" } }, "Mails non lus de ta boîte Principale, écrits par de vraies personnes (pas de pubs ni de notifications). Touche un message pour l'ouvrir dans Gmail."));
  corps.append(liste.length ? h("div", { class: "liste" }, liste.map(ligneMail)) : message("Aucun message important", "Tranquille."));
}

// --- À faire ---
let taches = lire("alx.taches", []);
const sauverTaches = () => { ecrire("alx.taches", taches); rendreModule("todo"); if (focusActuel?.module === "todo") rafraichirFocus(); };
function ajouterTache(texte) { taches.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), texte, fait: false, cree: Date.now() }); sauverTaches(); }
function listeTaches(max) {
  const tri = [...taches].sort((a, b) => a.fait - b.fait || a.cree - b.cree).slice(0, max);
  return h("div", { class: "liste" }, tri.map((t) => h("div", { class: `ligne tache${t.fait ? " fait" : ""}` },
    h("button", { class: "case", role: "checkbox", "aria-checked": String(t.fait), "aria-label": `${t.fait ? "Rouvrir" : "Terminer"} : ${t.texte}`, onclick: () => { t.fait = !t.fait; t.finie = t.fait ? Date.now() : null; sauverTaches(); } }, icone("coche")),
    h("span", { class: "texte" }, t.texte),
    h("button", { class: "supprimer", "aria-label": `Supprimer : ${t.texte}`, onclick: () => { taches = taches.filter((x) => x.id !== t.id); sauverTaches(); } }, icone("fermer")))));
}
function formulaireTache() {
  const champ = h("input", { class: "champ", placeholder: "Ajouter une tâche…", maxlength: 140, "aria-label": "Nouvelle tâche", enterkeyhint: "done" });
  return h("form", { class: "ajout", onsubmit: (e) => { e.preventDefault(); const v = champ.value.trim(); if (!v) return; ajouterTache(v); requestAnimationFrame(() => $(focusActuel?.module === "todo" ? "#focus-corps .champ" : '[data-module="todo"] .champ')?.focus()); } },
    champ, h("button", { class: "bouton plaque", type: "submit", "aria-label": "Ajouter la tâche", style: { padding: "0 12px" } }, icone("plus", { width: 16, height: 16 })));
}
function carteTodo(corps, art) {
  const restantes = taches.filter((t) => !t.fait).length;
  $(".etat", art).textContent = taches.length ? `${restantes} restante${restantes > 1 ? "s" : ""}` : "";
  corps.append(formulaireTache());
  if (!taches.length) corps.append(h("p", { class: "gris", style: { fontSize: "13.5px", paddingTop: "4px" } }, "Note ici ce que tu ne veux pas oublier. Ça reste sur cet appareil."));
  else corps.append(listeTaches(6));
}
function detailTodo(corps) {
  corps.append(formulaireTache(), listeTaches(200));
  if (taches.some((t) => t.fait)) corps.append(h("button", { class: "lien-action", onclick: () => { taches = taches.filter((t) => !t.fait); sauverTaches(); } }, "Effacer les tâches terminées"));
}

// --- Marchés ---
const derniersPrix = new Map(), historiqueTicks = new Map();
let derniereValeur = null;
function ligneActif(p) {
  return h("div", { class: "ligne actif-ligne" },
    logoActif(p),
    h("div", { style: { minWidth: 0 } }, h("div", { class: "titre" }, p.symbole), h("div", { class: "sous" }, p.nom)),
    h("span", { class: "prix", "data-prix": p.id }, prixTexte(p.prix)),
    h("span", { class: `variation ${classeVar(p.jourPct)}`, style: { minWidth: "68px", textAlign: "right" } }, pct(p.jourPct)));
}
function compter(el, de, a, format, ms = 900) {
  if (!ok(de) || !ok(a) || de === a || reduit.matches) { el.textContent = format(a); return; }
  const t0 = performance.now();
  const pas = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = format(de + (a - de) * e); if (k < 1) requestAnimationFrame(pas); };
  requestAnimationFrame(pas);
}
function carteMarches(corps) {
  const d = S.marches.data, dev = d.devise;
  const total = h("span", { class: "lecture" }, argent(d.total.valeur, dev));
  compter(total, derniereValeur, d.total.valeur, (v) => argent(v, dev));
  derniereValeur = d.total.valeur;
  corps.append(h("div", { class: "valeur-totale" }, total,
    h("span", { class: `variation ${classeVar(d.total.jour)}` }, `${argentSigne(d.total.jour, dev)}  ${pct(d.total.jourPct)}`, h("small", null, "aujourd'hui"))));
  const pts = d.courbes?.jour || [];
  if (pts.length > 2) {
    const g = h("div", { class: "graphe", style: { height: "90px", margin: "12px 0 6px" } });
    corps.append(g);
    dessinerCourbe(g, pts, { base: d.total.veille, couleurAuto: true, format: (v) => argent(v, dev), formatT: (t) => `${nomJour(new Date(t), true)} ${hm(new Date(t))}`, anime: !corps.dataset.vu });
    corps.dataset.vu = "1";
  }
  if (d.positions.length) corps.append(h("div", { class: "liste" }, d.positions.slice(0, 4).map(ligneActif)));
  else corps.append(message("Aucune position ouverte", "Ton portefeuille eToro est en cash."));
  corps.append(h("div", { class: "pied" }, h("span", { class: "tab" }, `Cash ${argent(d.total.cash, dev, 0)}`), h("span", { class: `tab ${classeVar(d.total.pnl)}` }, `Gain latent ${argentSigne(d.total.pnl, dev, 0)}`)));
}
function detailMarches(corps) {
  const d = S.marches.data, dev = d.devise;
  corps.append(h("div", { class: "valeur-totale" }, h("span", { class: "lecture" }, argent(d.total.valeur, dev)),
    h("span", { class: `variation ${classeVar(d.total.jour)}` }, `${argentSigne(d.total.jour, dev)}  ${pct(d.total.jourPct)}`, h("small", null, "aujourd'hui"))));
  corps.append(h("div", { class: "indicateurs" },
    ind("Gain latent", argentSigne(d.total.pnl, dev), classeVar(d.total.pnl)), ind("Investi", argent(d.total.investi, dev)),
    ind("Cash disponible", argent(d.total.cash, dev)), ind("Clôture d'hier", argent(d.total.veille, dev)), ind("Positions", String(d.positions.length))));
  const bascule = h("div", { class: "bascule", role: "group", "aria-label": "Période du graphique" },
    [["jour", "24 h"], ["mois", "2 mois"]].map(([k, l]) => h("button", { class: "plaque", "aria-pressed": String(UI.plage === k), onclick: () => { UI.plage = k; rafraichirFocus(); } }, l)));
  corps.append(h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" } }, h("h3", { style: { margin: 0 } }, "Évolution"), bascule));
  const pts = d.courbes?.[UI.plage] || [];
  const g = h("div", { class: "graphe", style: { height: "230px", marginTop: "14px" } });
  corps.append(g);
  if (pts.length > 2) dessinerCourbe(g, pts, {
    base: UI.plage === "jour" ? d.total.veille : pts[0][1], couleurAuto: true, format: (v) => argent(v, dev),
    formatT: (t) => (UI.plage === "jour" ? `${nomJour(new Date(t), true)} ${hm(new Date(t))}` : new Date(t).toLocaleDateString("fr-BE", { day: "numeric", month: "short" })),
  });
  else g.append(h("p", null, "La courbe apparaîtra dès que le serveur aura récupéré l'historique des cours."));

  corps.append(h("h3", null, "Tes positions"));
  const cols = [["nom", "Actif"], ["prix", "Prix"], ["jourPct", "Aujourd'hui"], ["valeur", "Valeur"], ["poids", "Poids"], ["pnlPct", "Gain latent"], [null, "Derniers ticks"]];
  const tri = [...d.positions].sort((a, b) => {
    const va = a[UI.tri], vb = b[UI.tri];
    if (typeof va === "string" || typeof vb === "string") return String(va).localeCompare(String(vb)) * UI.sens;
    return ((ok(va) ? va : -Infinity) - (ok(vb) ? vb : -Infinity)) * UI.sens;
  });
  const entete = cols.map(([k, l]) => h("th", { scope: "col" }, k ? h("button", { "aria-sort": UI.tri === k ? (UI.sens > 0 ? "ascending" : "descending") : null, onclick: () => { if (UI.tri === k) UI.sens *= -1; else { UI.tri = k; UI.sens = k === "nom" ? 1 : -1; } rafraichirFocus(); } }, l, UI.tri === k ? (UI.sens > 0 ? " ▲" : " ▼") : "") : l));
  const lignes = tri.map((p) => h("tr", null,
    h("td", null, h("div", { class: "actif-nom" }, logoActif(p), h("div", null, h("div", { style: { font: "600 14px var(--f-tech)" } }, p.symbole), h("div", { class: "gris", style: { fontSize: "12.5px" } }, p.nom)))),
    h("td", null, h("span", { class: "prix", "data-prix": p.id }, prixTexte(p.prix))),
    h("td", { class: classeVar(p.jourPct) }, pct(p.jourPct), h("div", { class: "gris-3", style: { fontSize: "12px" } }, argentSigne(p.jour, dev))),
    h("td", null, argent(p.valeur, dev)),
    h("td", null, `${nb(p.poids, 1)} %`),
    h("td", { class: classeVar(p.pnl) }, pct(p.pnlPct), h("div", { class: "gris-3", style: { fontSize: "12px" } }, argentSigne(p.pnl, dev))),
    h("td", null, remplirTicks(h("span", { class: "ticks", "data-ticks": p.id, role: "img" }), historiqueTicks.get(String(p.id))))));
  corps.append(h("div", { class: "defile-x" }, h("table", { class: "grille-donnees" }, h("thead", null, h("tr", null, entete)), h("tbody", null, lignes))));
  if (d.copies?.length) {
    corps.append(h("h3", null, "Copy trading"));
    corps.append(h("div", { class: "liste" }, d.copies.map((c) => h("div", { class: "ligne" }, h("div", { class: "heure" }, h("b", null, "Copie")), h("div", { class: "titre" }, `#${c.id}`), h("span", { class: classeVar(c.pnl) }, `${argent(c.valeur, dev)}  ${pct(c.pnlPct)}`)))));
  }
  corps.append(h("p", { style: { marginTop: "16px", fontSize: "13.5px" } }, "Un prix clignote en vert quand il monte (plus d'acheteurs) et en rouge quand il baisse (plus de vendeurs). Les ticks montrent les 8 derniers mouvements. La courbe rejoue tes positions actuelles sur les cours passés : c'est une estimation."));
}
function appliquerPrix(prix) {
  for (const [id, x] of Object.entries(prix)) {
    if (!ok(x.prix)) continue;
    const ancien = derniersPrix.get(id);
    derniersPrix.set(id, x.prix);
    const p = S.marches.data?.positions?.find((q) => String(q.id) === id);
    if (p) p.prix = x.prix;
    if (ancien == null || ancien === x.prix) continue;
    const dir = x.prix > ancien ? 1 : -1;
    const t = historiqueTicks.get(id) || [];
    t.push(dir); if (t.length > 8) t.shift(); historiqueTicks.set(id, t);
    for (const el of $$(`[data-prix="${id}"]`)) {
      el.textContent = prixTexte(x.prix);
      el.classList.remove("tic-hausse", "tic-baisse"); void el.offsetWidth;
      el.classList.add(dir > 0 ? "tic-hausse" : "tic-baisse");
      setTimeout(() => el.classList.remove("tic-hausse", "tic-baisse"), 900);
    }
    for (const el of $$(`[data-ticks="${id}"]`)) remplirTicks(el, t);
  }
}

// --- Moyenne ---
function carteMoyenne(corps) {
  const d = S.pronote.data;
  corps.append(h("div", { class: "moyenne-tete" },
    h("div", null, h("div", { class: `lecture ${classeNote20(d.moyenne)}` }, note(d.moyenne), h("small", null, "/20")),
      h("div", { class: "gris", style: { marginTop: "6px" } }, [d.periode, ok(d.moyenneClasse) ? `classe ${note(d.moyenneClasse)}` : null].filter(Boolean).join(", "))),
    null));
  const evo = evolutionMoyenne(d.notes);
  if (evo.length > 2) {
    const g = h("div", { class: "graphe", style: { height: "78px", marginTop: "12px" } });
    corps.append(g);
    dessinerCourbe(g, evo, { couleur: "var(--or)", format: (v) => `${note(Math.round(v * 100) / 100)}/20`, formatT: (t) => new Date(t).toLocaleDateString("fr-BE", { day: "numeric", month: "short" }), anime: !corps.dataset.vu });
    corps.dataset.vu = "1";
  }
  const dernieres = d.notes.slice(0, 3);
  if (dernieres.length) corps.append(h("div", { class: "notes-puces" }, dernieres.map((n) => h("div", { class: "note-puce plaque" },
    h("b", { class: ok(n.note) && n.sur ? classeNote20((n.note / n.sur) * 20) : "gris" }, ok(n.note) ? `${note(n.note)}/${note(n.sur)}` : n.texte), h("span", null, n.matiere)))));
}
function detailMoyenne(corps) {
  const d = S.pronote.data;
  corps.append(h("div", { class: "lecture " + classeNote20(d.moyenne) }, note(d.moyenne), h("small", null, "/20")),
    h("p", { style: { marginTop: "6px" } }, [d.periode, ok(d.moyenneClasse) ? `moyenne de la classe ${note(d.moyenneClasse)}` : null].filter(Boolean).join(", ")));
  const evo = evolutionMoyenne(d.notes);
  if (evo.length > 2) {
    const g = h("div", { class: "graphe", style: { height: "200px", marginTop: "16px" } });
    corps.append(g, h("p", { style: { fontSize: "13px", marginTop: "8px" } }, "Évolution estimée à partir de tes notes : la moyenne des matières recalculée à chaque nouvelle note."));
    dessinerCourbe(g, evo, { couleur: "var(--or)", format: (v) => `${note(Math.round(v * 100) / 100)}/20`, formatT: (t) => new Date(t).toLocaleDateString("fr-BE", { day: "numeric", month: "long" }) });
  }
  corps.append(h("h3", null, "Par matière"), h("p", { style: { fontSize: "13px", marginBottom: "6px" } }, "Le petit trait montre la moyenne de la classe. Touche une matière pour voir ses notes."));
  const COUL = { hausse: "var(--hausse)", baisse: "var(--baisse)", "": "var(--holo)", gris: "var(--texte-3)" };
  for (const m of [...d.matieres].sort((a, b) => (b.moyenne ?? -1) - (a.moyenne ?? -1))) {
    const cls = classeNote20(m.moyenne);
    corps.append(h("button", { class: "matiere-barre", "aria-pressed": String(UI.matiere === m.matiere), onclick: () => { UI.matiere = UI.matiere === m.matiere ? null : m.matiere; rafraichirFocus(); } },
      h("span", { class: "nom" }, m.matiere),
      h("span", { class: "jauge" }, h("i", { style: { width: `${Math.max(0, Math.min(100, ((m.moyenne ?? 0) / 20) * 100))}%`, background: COUL[cls] } }), ok(m.classe) ? h("em", { style: { left: `${(m.classe / 20) * 100}%` } }) : null),
      h("b", { class: `tab ${cls}`, style: { textAlign: "right", font: "600 15px var(--f-tech)" } }, note(m.moyenne))));
  }
  const notes = UI.matiere ? d.notes.filter((n) => n.matiere === UI.matiere) : d.notes;
  corps.append(h("h3", null, UI.matiere ? `Notes de ${UI.matiere}` : "Toutes tes notes"));
  corps.append(h("div", { class: "liste" }, notes.map((n) => h("div", { class: "ligne" },
    h("div", { class: "heure" }, h("b", null, dateJour(n.date).toLocaleDateString("fr-BE", { day: "numeric", month: "short" }))),
    h("div", { style: { minWidth: 0 } }, h("div", { class: "titre" }, n.matiere), h("div", { class: "sous" }, [`coef ${n.coef ?? 1}`, ok(n.classe) ? `classe ${note(n.classe)}` : null, n.commentaire || null].filter(Boolean).join(", "))),
    h("b", { class: `tab ${ok(n.note) && n.sur ? classeNote20((n.note / n.sur) * 20) : "gris"}`, style: { font: "600 16px var(--f-tech)" } }, ok(n.note) ? `${note(n.note)}/${note(n.sur)}` : n.texte)))));
}

// --- Golf ---
const indexGolf = () => { const v = parseFloat(String(R.index).replace(",", ".")); return Number.isFinite(v) ? v : null; };
function carteJourGolf(j) {
  const v = verdictJour(j);
  return h("div", { class: "golf-jour plaque" },
    h("span", { class: "j" }, nomJour(dateJour(j.jour), true)),
    h("span", { class: `v v-${v.cle}` }, v.texte),
    j.fini ? h("span", { class: "d" }, `Nuit dès ${hm(j.coucher)}`) : [
      h("span", { class: "d" }, fleche(j.dir), `${Math.round(j.vent)} km/h`),
      h("span", { class: "d" }, `Pluie ${Math.round(j.pluieP)} %, ${Math.round(j.temp)}°`),
      h("span", { class: "d" }, `${hm(j.meilleur.debut)}–${hm(j.meilleur.fin)}`)]);
}
function carteGolf(corps) {
  const d = S.golf.data, idx = indexGolf(), obj = +R.objectif || 3;
  corps.append(h("div", { class: "golf-tete" },
    h("div", null, h("div", { class: "lecture" }, idx != null ? nb(idx, 1) : "—", h("small", null, "index")),
      h("div", { class: "gris", style: { marginTop: "6px" } }, idx == null ? "Ajoute ton index dans les réglages" : idx > obj ? `Objectif ${nb(obj, 1)} : encore ${nb(idx - obj, 1)} coups` : "Objectif atteint, bravo")),
    h("div", { class: "gris-3", style: { textAlign: "right", fontSize: "12.5px", lineHeight: 1.5 } }, d.lieu || "Météo de ta position", h("br"), d.jours[0] ? `Coucher du soleil ${hm(d.jours[0].coucher)}` : "")));
  if (idx != null) corps.append(h("div", { class: "barre-progres", role: "img", "aria-label": `Progression vers l'objectif ${nb(obj, 1)}` }, h("i", { style: { width: `${Math.max(3, Math.min(100, ((20 - idx) / (20 - obj)) * 100))}%` } })));
  corps.append(h("div", { class: "golf-jours" }, d.jours.map(carteJourGolf)));
}
function detailGolf(corps) {
  const d = S.golf.data, idx = indexGolf();
  const champ = h("input", { class: "champ", inputmode: "decimal", value: R.index || "", style: { width: "110px" }, "aria-label": "Ton index" });
  corps.append(h("div", { class: "deux-col" },
    h("div", null,
      h("h3", null, "Ton index"),
      h("div", { class: "lecture" }, idx != null ? nb(idx, 1) : "—", h("small", null, `objectif ${nb(+R.objectif || 3, 1)}`)),
      h("form", { class: "boutons", style: { marginTop: "12px" }, onsubmit: (e) => { e.preventDefault(); R.index = champ.value.trim(); sauverReglages(); rendreModule("golf"); majSatellites(); rafraichirFocus(); } }, champ, h("button", { class: "bouton plaque", type: "submit" }, "Mettre à jour"))),
    h("div", null,
      h("h3", null, "Où tu joues"),
      h("p", null, d.lieu ? `Météo de ${d.lieu}.` : "Météo de ta position actuelle (ou Bruxelles)."),
      h("button", { class: "lien-action", onclick: () => ouvrirReglages("golf") }, "Choisir mon golf"))));
  corps.append(h("h3", null, "Les trois prochains jours"), h("div", { class: "golf-jours" }, d.jours.map(carteJourGolf)));
  corps.append(h("h3", null, "Vent et pluie, heure par heure"), graphiqueGolf(d.heures, d.jours),
    h("div", { class: "legende", style: { marginTop: "8px" } }, h("span", null, h("i", { style: { background: "#e9b949", height: "2px" } }), "Vent (km/h)"), h("span", null, h("i", { style: { background: "rgba(233,185,73,.5)", height: "2px" } }), "Rafales"), h("span", null, h("i", { style: { background: "rgba(143,227,245,.4)" } }), "Risque de pluie"), h("span", null, h("i", { style: { background: "rgba(0,0,0,.6)", border: "1px solid var(--trait)" } }), "Nuit")));
  corps.append(h("p", { style: { marginTop: "12px", fontSize: "13.5px" } }, "Le verdict cherche le meilleur créneau de trois heures en journée : vent, rafales, pluie et température. Parfait, Jouable, Limite ou À éviter."));
}

const MODULES = {
  cours: { titre: "Cours du jour", source: "pronote", carte: carteCours, detail: detailCours, detailTitre: "Ta semaine de cours" },
  devoirs: { titre: "Devoirs", source: "pronote", carte: carteDevoirs, detail: detailDevoirs, detailTitre: "Tes devoirs" },
  libre: { titre: "Temps libre", source: null, sources: ["pronote", "agenda"], carte: carteLibre, detail: detailLibre, detailTitre: "Ton temps libre" },
  agenda: { titre: "Agenda", source: "agenda", carte: carteAgenda, detail: detailAgenda, detailTitre: "Ton agenda" },
  mails: { titre: "Messages importants", source: "mails", carte: carteMails, detail: detailMails, detailTitre: "Messages importants" },
  todo: { titre: "À faire", source: null, carte: carteTodo, detail: detailTodo, detailTitre: "À faire" },
  marches: { titre: "Marchés", source: "marches", carte: carteMarches, detail: detailMarches, detailTitre: "Ton portefeuille eToro", sources: ["marches"] },
  moyenne: { titre: "Moyenne", source: "pronote", carte: carteMoyenne, detail: detailMoyenne, detailTitre: "Tes notes" },
  golf: { titre: "Golf", source: "golf", carte: carteGolf, detail: detailGolf, detailTitre: "Golf" },
};

function messageOff(source, st) {
  return h("div", { class: "message" }, h("strong", null, `${SOURCES[source].nom} n'est pas encore branché`), st.raison ? h("span", null, st.raison) : null,
    h("button", { class: "lien-action", onclick: (e) => { e.stopPropagation(); ouvrirGuide(source); } }, "Comment le brancher"));
}
function messageErreur(source, st) {
  return h("div", { class: "message erreur" }, h("strong", null, "Impossible de charger"), h("span", null, st.erreur || "Erreur inconnue"),
    h("button", { class: "lien-action", onclick: (e) => { e.stopPropagation(); charger(source, true); } }, "Réessayer"));
}
function initModules() {
  for (const art of $$("[data-module]")) {
    const nom = art.dataset.module, m = MODULES[nom];
    art.classList.add("cliquable");
    art.append(
      h("span", { class: "voyant", "data-etat": m.source ? "attente" : "ok" }),
      h("header", { class: "module-tete" }, h("h2", null, m.titre), h("span", { class: "etat" }),
        h("button", { class: "ouvrir plaque", "aria-label": `Ouvrir ${m.titre} en grand`, onclick: (e) => { e.stopPropagation(); ouvrirModule(nom); } }, icone("ouvrir"))),
      h("div", { class: "module-corps" }));
    art.addEventListener("click", (e) => {
      if (e.target.closest("a, button, input, label, form, textarea, select, .graphe")) return;
      if (String(getSelection?.() || "")) return;
      ouvrirModule(nom);
    });
    rendreModule(nom);
  }
}
function rendreModule(nom) {
  const m = MODULES[nom], art = $(`[data-module="${nom}"]`);
  if (!m || !art) return;
  const corps = $(".module-corps", art), etat = $(".etat", art), voyant = $(".voyant", art);
  const st = m.source ? S[m.source] : { etat: "ok", data: true };
  voyant.dataset.etat = st.etat === "ok" && st.ancien ? "erreur" : st.etat;
  etat.className = "etat" + (st.ancien ? " alerte" : "");
  etat.textContent = st.etat === "ok" ? (st.ancien ? "hors ligne" : st.maj ? hm(st.maj) : "") : st.etat === "off" ? "à brancher" : st.etat === "erreur" ? "erreur" : "chargement";
  const vu = corps.dataset.vu;
  corps.replaceChildren();
  if (vu) corps.dataset.vu = vu;
  if (m.source && !st.data) {
    corps.append(st.etat === "attente" ? squelette() : st.etat === "off" ? messageOff(m.source, st) : messageErreur(m.source, st));
    return;
  }
  try { m.carte(corps, art); }
  catch (e) { console.error(nom, e); corps.replaceChildren(message("Affichage impossible", "Les données reçues ont une forme inattendue.")); }
}

/* =========================================================
   7. Fenêtre de détail (zoom depuis le module)
   ========================================================= */
let focusActuel = null, dernierFocus = null, fermeture = null;
function ouvrirFenetre({ titre, sous = "", rendre, origine = null, module = null, sources = [] }) {
  const f = $("#focus"), fen = $(".fenetre", f), corps = $("#focus-corps");
  if (fermeture) { fermeture.onfinish = null; fermeture.cancel(); fermeture = null; f.hidden = true; }
  const dejaOuvert = !f.hidden;
  focusActuel = { titre, sous, rendre, origine, module, sources };
  $("#focus-titre").textContent = titre;
  $("#focus-sous").textContent = sous;
  corps.replaceChildren();
  try { rendre(corps); } catch (e) { console.error(e); corps.append(message("Affichage impossible", e.message)); }
  corps.scrollTop = 0;
  if (dejaOuvert) return;
  dernierFocus = document.activeElement;
  f.hidden = false;
  $("#poste").classList.add("recule");
  requestAnimationFrame(() => f.classList.add("ouvert"));
  if (!reduit.matches) {
    const fin = fen.getBoundingClientRect();
    let depart = "translateY(40px) scale(.94)";
    if (origine) {
      const o = origine.getBoundingClientRect();
      depart = `translate(${o.left + o.width / 2 - (fin.left + fin.width / 2)}px, ${o.top + o.height / 2 - (fin.top + fin.height / 2)}px) scale(${Math.max(0.2, o.width / fin.width)}, ${Math.max(0.15, o.height / fin.height)})`;
    }
    fen.animate([{ transform: depart, opacity: 0.4, filter: "blur(3px)" }, { transform: "none", opacity: 1, filter: "blur(0)" }], { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" });
    corps.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: 240, easing: "ease-out", fill: "backwards" });
  }
  $(".fermer", f).focus({ preventScroll: true });
}
function fermerFenetre() {
  const f = $("#focus");
  if (f.hidden) return;
  const fen = $(".fenetre", f), origine = focusActuel?.origine;
  f.classList.remove("ouvert");
  $("#poste").classList.remove("recule");
  const finir = () => { fermeture = null; f.hidden = true; $("#focus-corps").replaceChildren(); focusActuel = null; dernierFocus?.focus?.({ preventScroll: true }); };
  if (reduit.matches) return finir();
  let vers = "translateY(30px) scale(.95)";
  if (origine && origine.isConnected) {
    const o = origine.getBoundingClientRect(), d = fen.getBoundingClientRect();
    vers = `translate(${o.left + o.width / 2 - (d.left + d.width / 2)}px, ${o.top + o.height / 2 - (d.top + d.height / 2)}px) scale(${Math.max(0.2, o.width / d.width)}, ${Math.max(0.15, o.height / d.height)})`;
  }
  fermeture = fen.animate([{ transform: "none", opacity: 1 }, { transform: vers, opacity: 0 }], { duration: 360, easing: "cubic-bezier(.4,0,.6,1)" });
  fermeture.onfinish = finir;
}
function rafraichirFocus() {
  if (!focusActuel) return;
  const corps = $("#focus-corps"), y = corps.scrollTop;
  corps.replaceChildren();
  rafraichissement = true;
  try { focusActuel.rendre(corps); } catch (e) { console.error(e); } finally { rafraichissement = false; }
  corps.scrollTop = y;
}
function ouvrirModule(nom) {
  const m = MODULES[nom], art = $(`[data-module="${nom}"]`);
  const st = m.source ? S[m.source] : null;
  ouvrirFenetre({
    titre: m.detailTitre || m.titre, module: nom, origine: art,
    sous: st?.maj ? `mis à jour à ${hm(st.maj)}` : "",
    sources: m.sources || (m.source ? [m.source] : []),
    rendre: (corps) => {
      const etat = m.source ? S[m.source] : null;
      if (etat && !etat.data) { corps.append(etat.etat === "off" ? guide(m.source) : etat.etat === "erreur" ? messageErreur(m.source, etat) : squelette()); return; }
      m.detail(corps);
    },
  });
}

/* =========================================================
   8. Guides pour brancher chaque source
   ========================================================= */
const GUIDES = {
  serveur: ["Mettre à jour ton serveur", [
    "Ouvre ton dépôt <b>pronote-mcp</b> sur GitHub, puis le fichier <code>server.mjs</code>.",
    "Clique sur le crayon, remplace tout le contenu par la nouvelle version, puis <b>Commit changes</b>.",
    "Render redéploie tout seul en une ou deux minutes.",
  ]],
  marches: ["Brancher eToro", [
    "Sur eToro (site web), ouvre <b>Paramètres</b>, puis <b>Trading</b>.",
    "Dans <b>API Key Management</b>, clique sur <b>Create New Key</b>. Choisis la lecture seule (pas de trading), avec l'accès aux notifications si on te le propose.",
    "Copie les deux clés. La clé utilisateur ne s'affiche qu'une fois.",
    "Dans Render, ajoute <code>ETORO_API_KEY</code> (clé publique) et <code>ETORO_USER_KEY</code> (clé utilisateur).",
  ]],
  agenda: ["Brancher Google Agenda", [
    "Ouvre Google Agenda sur un ordinateur, puis la roue dentée et <b>Paramètres</b>.",
    "À gauche, clique sur ton agenda, puis descends jusqu'à <b>Intégrer l'agenda</b>.",
    "Copie l'<b>Adresse secrète au format iCal</b> (ne la partage avec personne).",
    "Dans Render, ajoute <code>GOOGLE_ICS_URL</code> avec cette adresse.",
  ]],
  mails: ["Brancher Gmail", [
    "Sur ton compte Google, active la <b>Validation en deux étapes</b> (Sécurité).",
    "Cherche <b>Mots de passe des applications</b> et crées-en un nommé « Tableau de bord ». Google affiche 16 lettres.",
    "Dans Render, ajoute <code>GMAIL_USER</code> (ton adresse) et <code>GMAIL_APP_PASSWORD</code> (les 16 lettres).",
    "Dans <code>package.json</code>, juste après la ligne <code>\"dependencies\": {</code>, ajoute <code>\"imapflow\": \"^1.7.8\",</code> puis Commit.",
  ]],
  pronote: ["Vérifier Pronote", [
    "Ton serveur Render doit être en ligne : son adresse affiche « OK ».",
    "Dans les réglages de cette page, vérifie l'adresse du serveur et la clé <code>DASHBOARD_KEY</code>.",
  ]],
  news: ["Activer le fil d'infos", ["Le fil d'infos (Financial Times et notifications eToro) arrive avec la nouvelle version de <code>server.mjs</code>. Il n'y a rien d'autre à faire."]],
};
function etapes(liste) {
  const ol = h("ol");
  for (const html of liste) { const li = h("li"); li.innerHTML = html; ol.append(li); } // textes fixes écrits ici, jamais des données reçues
  return ol;
}
function guide(source) {
  const st = S[source], frag = h("div");
  const besoinServeur = /server\.mjs|Fonction absente/.test(st?.raison || st?.erreur || "");
  if (st?.raison) frag.append(h("p", { style: { marginBottom: "12px" } }, st.raison));
  const [titre, liste] = GUIDES[besoinServeur ? "serveur" : source] || GUIDES.serveur;
  frag.append(h("h3", null, titre), etapes(liste));
  if (besoinServeur && GUIDES[source] && source !== "news") frag.append(h("h3", null, `Ensuite : ${GUIDES[source][0].toLowerCase()}`), etapes(GUIDES[source][1]));
  return frag;
}
function ouvrirGuide(source) { ouvrirFenetre({ titre: GUIDES[source]?.[0] || "Brancher une source", sources: [source], rendre: (c) => c.append(guide(source)) }); }
function ouvrirConnexions() {
  ouvrirFenetre({
    titre: "Connexions", sources: Object.keys(SOURCES),
    rendre: (corps) => {
      const texte = (st) => st.etat === "ok" ? (st.ancien ? `Hors ligne, données de ${hm(st.maj)}` : `En ligne, mis à jour à ${hm(st.maj)}`) : st.etat === "off" ? st.raison || "Pas encore branché" : st.etat === "erreur" ? st.erreur : "Chargement…";
      corps.append(h("div", { class: "liste" }, ["pronote", "marches", "agenda", "mails", "news", "meteo", "golf"].map((id) => {
        const st = S[id];
        return h("div", { class: "ligne" },
          h("span", { class: "puce plaque", "data-etat": st.etat === "ok" && st.ancien ? "erreur" : st.etat, style: { padding: "0 8px" } }, h("i")),
          h("div", { style: { minWidth: 0 } }, h("div", { class: "titre" }, SOURCES[id].nom), h("div", { class: "sous deux" }, texte(st))),
          st.etat === "off" ? h("button", { class: "lien-action", onclick: () => ouvrirGuide(id) }, "Brancher") : st.etat === "erreur" ? h("button", { class: "lien-action", onclick: () => charger(id, true) }, "Réessayer") : h("span"));
      })));
      if (R.demo) corps.append(h("p", { style: { marginTop: "14px" } }, "Mode démo : les données sont fictives. Désactive-le dans les réglages pour voir les tiennes."));
    },
  });
}

/* =========================================================
   9. Réacteur central, satellites, météo, bandeau
   ========================================================= */
const Cadran = {
  init() {
    this.cv = $("#cadran"); this.ctx = this.cv.getContext("2d");
    this.rot = 0; this.vit = 0.25; this.tPrec = 0; this.dernier = performance.now();
    new ResizeObserver(() => this.taille()).observe(this.cv);
    this.taille();
    const boucle = (t) => {
      requestAnimationFrame(boucle);
      if (document.hidden || !this.L) return;
      if (t - this.tPrec < (ecoActif() ? 90 : 15)) return;
      this.tPrec = t;
      this.dessiner(t);
    };
    requestAnimationFrame(boucle);
  },
  taille() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    this.dpr = dpr; this.L = r.width;
    majHorloge(); majMeteoTexte();
  },
  dessiner(t) {
    const { ctx, L } = this, c = L / 2, R0 = c * 0.95, TAU = Math.PI * 2;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, L, L);
    const now = new Date();
    const hOf = (d) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
    const ang = (hh) => -Math.PI / 2 + ((hh - 12) / 24) * TAU;
    const arc = (r, a0, a1) => { ctx.beginPath(); ctx.arc(c, c, r, a0, a1); ctx.stroke(); };
    const dt = Math.min(0.1, (t - this.dernier) / 1000); this.dernier = t;
    const cible = Activite.n > 0 ? 2.8 : 0.22;
    this.vit += (cible - this.vit) * Math.min(1, dt * 3); this.rot += this.vit * dt;

    // Cadran 24 h : graduations toutes les 15 minutes
    ctx.lineWidth = 1; ctx.strokeStyle = "rgba(143,227,245,.32)"; arc(R0, 0, TAU);
    for (let i = 0; i < 96; i++) {
      const a = ang(i / 4), quart = i % 24 === 0, heure = i % 4 === 0;
      const lg = quart ? 12 : heure ? 7 : 3.5;
      ctx.strokeStyle = quart ? "rgba(233,185,73,.95)" : heure ? "rgba(143,227,245,.55)" : "rgba(143,227,245,.2)";
      ctx.lineWidth = quart ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * (R0 - lg), c + Math.sin(a) * (R0 - lg)); ctx.lineTo(c + Math.cos(a) * R0, c + Math.sin(a) * R0); ctx.stroke();
    }
    ctx.font = `500 ${Math.max(10, L * 0.03)}px "Chakra Petch", sans-serif`;
    ctx.fillStyle = "rgba(138,170,180,.9)"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const hh of [0, 6, 12, 18]) { const a = ang(hh); ctx.fillText(String(hh), c + Math.cos(a) * (R0 - 25), c + Math.sin(a) * (R0 - 25)); }

    // Jour et nuit
    const met = S.meteo.data?.daily;
    if (met?.sunrise?.[0]) {
      const lever = new Date(met.sunrise[0]), coucher = new Date(met.sunset[0]);
      ctx.lineWidth = 2.5; ctx.strokeStyle = "rgba(233,185,73,.4)"; arc(R0 - 4, ang(hOf(lever)), ang(hOf(coucher)));
      ctx.strokeStyle = "rgba(79,157,177,.25)"; arc(R0 - 4, ang(hOf(coucher)), ang(hOf(lever)) + TAU);
    }

    // Ta journée : cours (or), agenda (holo), créneaux libres (vert)
    const rJ = R0 * 0.8, ep = Math.max(8, L * 0.032);
    ctx.lineWidth = ep; ctx.strokeStyle = "rgba(143,227,245,.06)"; arc(rJ, 0, TAU);
    const jour = isoJour(now), minuit = aMinuit(now), demain = plusJours(minuit, 1);
    const borne = (d) => (d < minuit ? 0 : d >= demain ? 24 - 1e-6 : hOf(d));
    const segment = (d1, d2, couleur) => { const a0 = ang(borne(d1)), a1 = ang(borne(d2)); if (a1 - a0 < 0.004) return; ctx.strokeStyle = couleur; arc(rJ, a0 + 0.006, a1 - 0.006); };
    for (const x of coursDuJour(jour)) {
      const passe = x.d2 <= now;
      if (x.annule) { ctx.setLineDash([3, 4]); ctx.lineWidth = ep * 0.45; segment(x.d1, x.d2, "rgba(255,74,61,.6)"); ctx.setLineDash([]); ctx.lineWidth = ep; continue; }
      segment(x.d1, x.d2, x.controle ? `rgba(255,222,140,${passe ? 0.35 : 1})` : `rgba(233,185,73,${passe ? 0.3 : 0.88})`);
    }
    for (const e of evDuJour(jour)) if (!e.journee) segment(e.d1, e.d2, `rgba(143,227,245,${e.d2 <= now ? 0.3 : 0.85})`);
    const L2 = calculLibre(now);
    ctx.lineWidth = 3; ctx.shadowColor = "rgba(79,240,168,.8)"; ctx.shadowBlur = 8;
    for (const f of L2.fenetres) { ctx.strokeStyle = "rgba(79,240,168,.9)"; arc(rJ + ep / 2 + 6, ang(hOf(f.d1)), ang(hOf(f.d2))); }
    ctx.shadowBlur = 0;

    // Aiguille
    const a = ang(hOf(now));
    ctx.strokeStyle = "#e9b949"; ctx.lineWidth = 2; ctx.shadowColor = "#e9b949"; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * (rJ - ep), c + Math.sin(a) * (rJ - ep)); ctx.lineTo(c + Math.cos(a) * (R0 + 3), c + Math.sin(a) * (R0 + 3)); ctx.stroke();
    ctx.fillStyle = "#e9b949"; ctx.beginPath(); ctx.arc(c + Math.cos(a) * (R0 + 3), c + Math.sin(a) * (R0 + 3), 3.5, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;

    // Anneau des secondes
    const rS = R0 * 0.665, sec = now.getSeconds() + now.getMilliseconds() / 1000, part = TAU / 60;
    for (let i = 0; i < 60; i++) {
      const a0 = -Math.PI / 2 + i * part + 0.013;
      ctx.lineWidth = i % 5 === 0 ? 6 : 3.5;
      ctx.strokeStyle = i < Math.floor(sec) ? "rgba(143,227,245,.72)" : "rgba(143,227,245,.09)";
      arc(rS, a0, a0 + part - 0.026);
    }
    const i0 = Math.floor(sec), a0 = -Math.PI / 2 + i0 * part + 0.013;
    ctx.strokeStyle = "#e9b949"; ctx.lineWidth = i0 % 5 === 0 ? 6 : 3.5; ctx.shadowColor = "#e9b949"; ctx.shadowBlur = 10;
    arc(rS, a0, a0 + (part - 0.026) * (sec - i0)); ctx.shadowBlur = 0;

    // Anneau d'activité : il accélère quand le poste télécharge
    ctx.lineWidth = 2; ctx.strokeStyle = "rgba(233,185,73,.8)";
    for (let k = 0; k < 3; k++) arc(R0 * 0.595, this.rot + (k * TAU) / 3, this.rot + (k * TAU) / 3 + 0.85);
    ctx.setLineDash([2, 7]); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(143,227,245,.38)";
    arc(R0 * 0.535, -this.rot * 0.45, -this.rot * 0.45 + TAU); ctx.setLineDash([]);
    const g = ctx.createRadialGradient(c, c, 0, c, c, R0 * 0.52);
    g.addColorStop(0, "rgba(233,185,73,.09)"); g.addColorStop(1, "rgba(233,185,73,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R0 * 0.52, 0, TAU); ctx.fill();
  },
};

const petitReacteur = () => (Cadran.L || 400) < 300;
function majHorloge() {
  const now = new Date();
  $("#heure").replaceChildren(`${pad(now.getHours())}:${pad(now.getMinutes())}`, h("span", null, pad(now.getSeconds())));
  $("#date").textContent = now.toLocaleDateString("fr-BE", petitReacteur() ? { weekday: "short", day: "numeric", month: "short" } : { weekday: "long", day: "numeric", month: "long" });
}
function majMeteoTexte() {
  const d = S.meteo.data, el = $("#meteo-now");
  if (!d?.current) { el.replaceChildren(S.meteo.etat === "erreur" ? "Météo indisponible" : ""); return; }
  const [ic, label] = METEO(d.current.weather_code, d.current.is_day !== 0);
  el.replaceChildren(icone(ic), h("b", null, `${Math.round(d.current.temperature_2m)}°`), petitReacteur() ? "" : label);
  el.title = `Ressenti ${Math.round(d.current.apparent_temperature)}°, min ${Math.round(d.daily.temperature_2m_min[0])}°, max ${Math.round(d.daily.temperature_2m_max[0])}°`;
}
function majSatellites() {
  const pr = S.pronote.data, mk = S.marches.data, L = calculLibre();
  const sat = (label, valeur, cls, module) => h("button", { class: "sat plaque", onclick: () => ouvrirModule(module) }, h("span", null, label), h("b", { class: cls }, valeur));
  $("#satellites").replaceChildren(
    sat("Moyenne", pr ? note(pr.moyenne) : "—", pr ? classeNote20(pr.moyenne) : "gris", "moyenne"),
    sat("Bourse aujourd'hui", mk ? pct(mk.total.jourPct, 1) : "—", mk ? classeVar(mk.total.jourPct) : "gris", "marches"),
    sat("Temps libre", L.fini ? "Fini" : duree(L.libre), L.fini ? "gris" : L.libre >= 120 ? "hausse" : "", "libre"));
}
function majProchain() {
  const el = $("#prochain"), now = new Date();
  const actuel = coursDuJour().find((c) => !c.annule && c.d1 <= now && now < c.d2);
  if (actuel) { el.replaceChildren("En cours : ", h("b", null, actuel.matiere), ` jusqu'à ${actuel.fin}${actuel.salle ? `, salle ${actuel.salle}` : ""}`); return; }
  const items = [
    ...(S.pronote.data?._jours || []).flatMap((j) => j.cours).filter((c) => !c.annule).map((c) => ({ titre: c.matiere, d1: c.d1, lieu: c.salle ? `salle ${c.salle}` : "" })),
    ...(S.agenda.data?._ev || []).filter((e) => !e.journee).map((e) => ({ titre: e.titre, d1: e.d1, lieu: e.lieu })),
  ].filter((x) => x.d1 > now).sort((a, b) => a.d1 - b.d1);
  const x = items[0];
  if (!x) { el.replaceChildren(S.pronote.data ? "Rien de prévu pour l'instant." : ""); return; }
  const n = ecartJours(x.d1);
  el.replaceChildren(n === 0 ? "Ensuite : " : n === 1 ? "Demain : " : `${nomJour(x.d1)} : `, h("b", null, x.titre), ` à ${hm(x.d1)}${x.lieu ? `, ${x.lieu}` : ""}`);
}
let signatureTicker = "";
function majTicker() {
  const piste = $("#piste");
  const arts = (S.news.data?.articles || []).slice(0, 20);
  const pos = (S.marches.data?.positions || []).slice(0, 10);
  const sig = arts.map((a) => a.lien || a.titre).join("|") + "#" + pos.map((p) => p.id).join(",");
  if (sig === signatureTicker && piste.children.length) return;
  signatureTicker = sig;
  const prixGroupe = () => pos.map((p) => h("span", { class: "depeche" }, h("b", { style: { font: "600 13px var(--f-tech)", color: "var(--texte-2)" } }, p.symbole), h("span", { class: "prix-t", "data-prix": p.id }, prixTexte(p.prix)), h("span", { class: classeVar(p.jourPct), style: { font: "600 13px var(--f-tech)" } }, `${p.jourPct >= 0 ? "▲" : "▼"} ${pct(p.jourPct, 1)}`)));
  const items = [];
  arts.forEach((a, i) => {
    if (i % 4 === 0 && pos.length) items.push(...prixGroupe());
    const src = a.source === "FT" ? "ft" : a.source === "eToro" ? "etoro" : "";
    items.push(h("a", { class: "depeche", href: lienSur(a.lien) || "#", target: "_blank", rel: "noopener" }, h("span", { class: `src ${src}` }, a.source), a.titre));
  });
  if (!arts.length && pos.length) items.push(...prixGroupe());
  if (!items.length) items.push(h("span", { class: "depeche gris" }, S.news.etat === "off" ? "Le fil d'infos arrive avec la nouvelle version du serveur." : "Le fil d'infos se charge…"));
  piste.replaceChildren(...items);
  requestAnimationFrame(() => piste.style.setProperty("--duree", `${Math.max(35, piste.scrollWidth / 75)}s`));
}
const PUCES = ["pronote", "marches", "agenda", "mails", "news", "meteo"];
function majLiaisons() {
  const nav = $("#liaisons");
  if (!nav.children.length) nav.append(
    h("button", { class: "puce plaque resume", onclick: ouvrirConnexions }, h("i"), h("span", { class: "tab" })),
    ...PUCES.map((id) => h("button", { class: "puce plaque", "data-src": id, onclick: ouvrirConnexions }, h("i"), h("span", null, SOURCES[id].nom))));
  const etats = PUCES.map((id) => (S[id].etat === "ok" && S[id].ancien ? "erreur" : S[id].etat));
  const resume = $(".resume", nav), enLigne = etats.filter((e) => e === "ok").length;
  resume.dataset.etat = etats.includes("erreur") ? "erreur" : etats.includes("attente") ? "attente" : "ok";
  $("span", resume).textContent = `${enLigne}/${PUCES.length}`;
  resume.setAttribute("aria-label", `${enLigne} connexions sur ${PUCES.length} en ligne`);
  for (const b of nav.querySelectorAll("[data-src]")) {
    const st = S[b.dataset.src];
    b.dataset.etat = st.etat === "ok" && st.ancien ? "erreur" : st.etat;
    b.title = `${SOURCES[b.dataset.src].nom} : ${st.etat === "ok" ? (st.ancien ? "hors ligne" : "en ligne") : st.etat === "off" ? "pas branché" : st.etat === "erreur" ? "erreur" : "chargement"}`;
    b.setAttribute("aria-label", b.title);
  }
}
function majSalut() {
  const hh = new Date().getHours();
  const mot = hh < 5 ? "Bonne nuit" : hh < 12 ? "Bonjour" : hh < 18 ? "Bon après-midi" : "Bonsoir";
  $("#salut").replaceChildren(`${mot} `, h("strong", null, R.prenom || ""));
}

/* =========================================================
   10. Alertes
   ========================================================= */
const persiste = () => !R.demo;
let vues = new Set(persiste() ? lire("alx.alertes.vues", []) : []);
let journal = persiste() ? lire("alx.journal", []) : [];
let nonLues = 0, audio = null, tampon = [], demarrageFini = false;
const POIDS = { baisse: 3, urgent: 3, hausse: 2, info: 1 };
function viderTampon() {
  demarrageFini = true;
  if (tampon.length === 1) { afficherToast(tampon[0]); bip(tampon[0].type); }
  else if (tampon.length > 1) {
    const type = tampon.reduce((a, x) => (POIDS[x.type] > POIDS[a] ? x.type : a), "info");
    afficherToast({ type, titre: `${tampon.length} alertes`, lignes: tampon.slice(0, 3).map((x) => x.titre), texte: tampon.length > 3 ? `Et ${tampon.length - 3} autre${tampon.length > 4 ? "s" : ""} dans le journal.` : "", action: ouvrirJournal });
    bip(type);
  }
  tampon = [];
}
let mailsConnus = new Set(persiste() ? lire("alx.mails.connus", []) : []);
function bip(type) {
  if (!R.son) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    const [f0, f1] = type === "baisse" || type === "urgent" ? [660, 420] : type === "hausse" ? [520, 820] : [600, 900];
    o.type = "triangle"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.14);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.32);
  } catch { /* son indisponible */ }
}
function majCompteur() { const c = $("#compteur-alertes"); c.hidden = !nonLues; c.textContent = nonLues > 9 ? "9+" : String(nonLues); }
function alerter({ cle, type = "info", titre, texte = "", module = null }) {
  if (cle) {
    if (vues.has(cle)) return;
    vues.add(cle);
    if (persiste()) ecrire("alx.alertes.vues", [...vues].slice(-400));
  }
  journal.unshift({ type, titre, texte, date: Date.now(), module });
  journal = journal.slice(0, 50);
  if (persiste()) ecrire("alx.journal", journal);
  nonLues++; majCompteur();
  if (!demarrageFini) { tampon.push({ type, titre, texte, module }); return; }
  afficherToast({ type, titre, texte, module });
  bip(type);
  if (type !== "info") { const r = $("#reacteur"); r.classList.remove("pouls-hausse", "pouls-baisse"); void r.offsetWidth; r.classList.add(type === "hausse" ? "pouls-hausse" : "pouls-baisse"); }
  if (R.notifs && "Notification" in window && Notification.permission === "granted" && document.hidden) {
    try { new Notification(titre, { body: texte, icon: "icone-192.png", tag: cle || undefined }); } catch { /* rien */ }
  }
}
function afficherToast({ type, titre, texte, module, lignes = [], action = null }) {
  const zone = $("#toasts"), ms = 9000;
  let minuteur;
  const t = h("div", { class: `toast plaque ${type}`, role: "status", style: { "--t": `${ms}ms` } },
    h("span", { class: "bord" }),
    h("div", null, h("b", null, titre), lignes.map((l) => h("p", null, l)), texte ? h("p", null, texte) : null, h("small", null, hm(new Date()))),
    h("button", { class: "fermer-toast", "aria-label": "Fermer l'alerte", onclick: (e) => { e.stopPropagation(); partir(); } }, icone("fermer")),
    h("span", { class: "duree" }), h("span", { class: "scan" }));
  const partir = () => { clearTimeout(minuteur); if (t.classList.contains("part")) return; t.classList.add("part"); setTimeout(() => t.remove(), 400); };
  t.addEventListener("click", () => { partir(); if (action) action(); else if (module) ouvrirModule(module); });
  zone.prepend(t);
  while (zone.children.length > 4) zone.lastChild.remove();
  minuteur = setTimeout(partir, ms);
}
function ouvrirJournal() {
  nonLues = 0; majCompteur();
  ouvrirFenetre({
    titre: "Journal des alertes", origine: $("#btn-alertes"),
    rendre: (corps) => {
      if (!journal.length) { corps.append(message("Aucune alerte pour l'instant", "Les grosses variations de tes actions, tes devoirs urgents, tes contrôles et tes nouveaux messages s'afficheront ici.")); return; }
      corps.append(h("div", { class: "liste journal" }, journal.map((a) => h(a.module ? "button" : "div", { class: `ligne j-${a.type}`, style: { width: "100%", textAlign: "left" }, onclick: a.module ? () => ouvrirModule(a.module) : null },
        h("i"), h("div", { style: { minWidth: 0 } }, h("div", { class: "titre" }, a.titre), a.texte ? h("div", { class: "sous deux" }, a.texte) : null), h("span", { class: "heure" }, ilYa(a.date))))));
      corps.append(h("button", { class: "lien-action", onclick: () => { journal = []; if (persiste()) ecrire("alx.journal", []); rafraichirFocus(); } }, "Vider le journal"));
    },
  });
}
function verifierAlertes(id) {
  const now = new Date(), auj = isoJour(now);
  if (id === "marches") {
    const d = S.marches.data; if (!d) return;
    const seuil = Math.max(0.5, +R.seuilAction || 3);
    for (const p of d.positions) {
      if (!ok(p.jourPct)) continue;
      const niveau = Math.floor(Math.abs(p.jourPct) / seuil);
      if (niveau < 1) continue;
      const dir = p.jourPct > 0 ? "hausse" : "baisse";
      alerter({ cle: `act-${p.id}-${auj}-${dir}-${niveau}`, type: dir, module: "marches", titre: `${p.symbole} ${dir === "hausse" ? "grimpe" : "chute"} de ${pct(p.jourPct, 1)}`, texte: `${p.nom} est à ${prixTexte(p.prix)}. Ta position vaut ${argent(p.valeur, d.devise)}.` });
    }
    const sp = Math.max(0.5, +R.seuilPortefeuille || 2), j = d.total.jourPct;
    if (ok(j) && Math.abs(j) >= sp) {
      const dir = j > 0 ? "hausse" : "baisse";
      alerter({ cle: `pf-${auj}-${dir}-${Math.floor(Math.abs(j) / sp)}`, type: dir, module: "marches", titre: `Portefeuille ${pct(j, 1)} aujourd'hui`, texte: `${argentSigne(d.total.jour, d.devise)} depuis la clôture d'hier.` });
    }
  }
  if (id === "pronote") {
    const d = S.pronote.data; if (!d) return;
    const pj = prochainJourCours();
    if (now.getHours() >= 15 && pj) {
      const dv = d.devoirs.filter((x) => !x.fait && x.pour === pj);
      if (dv.length) alerter({ cle: `dv-${auj}-${pj}-${dv.length}`, type: "urgent", module: "devoirs", titre: dv.length > 1 ? `${dv.length} devoirs pour ${quand(dateJour(pj))}` : `Devoir de ${dv[0].matiere} pour ${quand(dateJour(pj))}`, texte: dv.map((x) => x.matiere).join(", ") });
    }
    for (const j of d._jours.slice(0, 2)) for (const c of j.cours) {
      if (c.controle && !c.annule && j.jour !== auj) alerter({ cle: `ct-${c.d1.toISOString()}`, type: "info", module: "cours", titre: `Contrôle de ${c.matiere} ${quand(c.d1)}`, texte: `À ${c.debut}${c.salle ? `, salle ${c.salle}` : ""}.` });
      if (c.annule && c.d2 > now) alerter({ cle: `an-${c.d1.toISOString()}`, type: "hausse", module: "cours", titre: `${c.matiere} annulé ${quand(c.d1)}`, texte: `${c.debut}–${c.fin}${c.statut ? `, ${c.statut}` : ""}.` });
    }
  }
  if (id === "mails") {
    const liste = S.mails.data?.mails || [];
    const premiere = !mailsConnus.size;
    if (premiere && liste.length) alerter({ cle: `mails-${auj}-init`, type: "info", module: "mails", titre: `${liste.length} message${liste.length > 1 ? "s" : ""} important${liste.length > 1 ? "s" : ""} non lu${liste.length > 1 ? "s" : ""}`, texte: liste.slice(0, 3).map((m) => m.de).join(", ") });
    else for (const m of liste.filter((x) => !mailsConnus.has(x.id)).slice(0, 3)) alerter({ cle: `mail-${m.id}`, type: "info", module: "mails", titre: `Message de ${m.de}`, texte: m.sujet });
    for (const m of liste) mailsConnus.add(m.id);
    if (persiste()) ecrire("alx.mails.connus", [...mailsConnus].slice(-300));
  }
  if (id === "news") for (const a of (S.news.data?.articles || []).filter((x) => x.source === "eToro" && x.nouveau)) alerter({ cle: `et-${a.id || a.titre}`, type: "info", titre: a.titre.length > 90 ? a.titre.slice(0, 88) + "…" : a.titre, texte: "Notification eToro" });
  if (id === "golf") {
    const dem = S.golf.data?.jours?.[1];
    if (dem && now.getHours() >= 12 && verdictJour(dem).cle === "parfait") alerter({ cle: `golf-${dem.jour}`, type: "hausse", module: "golf", titre: "Demain, conditions parfaites pour le golf", texte: `Meilleur créneau ${hm(dem.meilleur.debut)}–${hm(dem.meilleur.fin)}, vent ${Math.round(dem.vent)} km/h.` });
  }
}

/* =========================================================
   11. Réglages
   ========================================================= */
function ouvrirReglages(section = null) {
  const brouillon = { ...R };
  ouvrirFenetre({
    titre: "Réglages", origine: $("#btn-reglages"),
    rendre: (corps) => {
      const champ = (cle, label, attrs = {}, aide = "") => h("label", null, label, h("input", { class: "champ", value: brouillon[cle] ?? "", oninput: (e) => { brouillon[cle] = e.target.value; }, ...attrs }), aide ? h("small", null, aide) : null);
      const bascule = (cle, label, aide = "", surChange) => h("label", { class: "interrupteur" }, h("span", null, label, aide ? h("small", { style: { display: "block", color: "var(--texte-3)", font: "400 12.5px var(--f-texte)" } }, aide) : null),
        h("input", { type: "checkbox", checked: brouillon[cle] === true || brouillon[cle] === "oui", onchange: async (e) => { brouillon[cle] = cle === "eco" ? (e.target.checked ? "oui" : "non") : e.target.checked; if (surChange) await surChange(e); } }));
      const sec = (id, titre, ...enfants) => h("section", { class: "section-reglages", "data-section": id }, h("h3", null, titre), ...enfants);

      const resultat = h("div", { class: "test-liaisons" });
      const tester = async () => {
        resultat.replaceChildren("Test en cours…");
        const ancien = { serveur: R.serveur, cle: R.cle };
        R.serveur = brouillon.serveur; R.cle = brouillon.cle;
        const lignes = [];
        for (const id of ["pronote", "marches", "agenda", "mails", "news"]) {
          try { const d = await appel(SOURCES[id].chemin); lignes.push([SOURCES[id].nom, d?.actif === false ? `pas branché : ${d.raison || ""}` : "ok"]); }
          catch (e) { lignes.push([SOURCES[id].nom, e.status === 404 ? "absent du serveur (mets server.mjs à jour)" : e.message]); }
          resultat.replaceChildren(...lignes.map(([a, b]) => h("div", null, h("b", null, a), h("span", null, b))));
        }
        Object.assign(R, ancien);
      };

      const resultatsGolf = h("div", { class: "resultats-golf" });
      const rechercheGolf = h("input", { class: "champ", placeholder: "Ville ou nom du golf", value: brouillon.golfNom || "" });
      const chercherGolf = async () => {
        const q = rechercheGolf.value.trim(); if (!q) return;
        resultatsGolf.replaceChildren("Recherche…");
        try {
          const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=fr&format=json`);
          const d = await r.json();
          const res = d.results || [];
          resultatsGolf.replaceChildren(...(res.length ? res.map((x) => h("button", { type: "button", "aria-pressed": String(brouillon.golfLat === x.latitude), onclick: (e) => {
            brouillon.golfNom = x.name; brouillon.golfLat = x.latitude; brouillon.golfLon = x.longitude;
            $$("button", resultatsGolf).forEach((b) => b.setAttribute("aria-pressed", "false")); e.currentTarget.setAttribute("aria-pressed", "true");
          } }, `${x.name}${x.admin1 ? `, ${x.admin1}` : ""}${x.country ? `, ${x.country}` : ""}`)) : ["Aucun lieu trouvé. Essaie la ville la plus proche."]));
        } catch { resultatsGolf.replaceChildren("Recherche impossible pour l'instant."); }
      };

      const form = h("form", { class: "formulaire", onsubmit: (e) => { e.preventDefault(); enregistrer(); } },
        sec("connexion", "Connexion",
          h("div", { class: "champs" },
            champ("serveur", "Adresse de ton serveur Render", { placeholder: "https://ton-app.onrender.com", inputmode: "url", autocomplete: "off", spellcheck: "false" }, "Sans /dashboard à la fin."),
            champ("cle", "Clé du tableau de bord", { type: "password", autocomplete: "off" }, "La valeur de DASHBOARD_KEY dans Render.")),
          h("div", { class: "boutons" }, h("button", { type: "button", class: "bouton plaque", onclick: tester }, "Tester la connexion")), resultat),
        sec("toi", "Toi", h("div", { class: "champs" }, champ("prenom", "Ton prénom", { autocomplete: "given-name" }))),
        sec("golf", "Golf",
          h("div", { class: "champs" },
            champ("index", "Ton index", { inputmode: "decimal", placeholder: "12,6" }),
            champ("objectif", "Ton objectif d'index", { inputmode: "decimal", placeholder: "3" })),
          h("label", { style: { display: "grid", gap: "6px", font: "500 13px var(--f-tech)", color: "var(--texte-2)" } }, "Ton golf (pour la météo de jeu)",
            h("div", { class: "ajout" }, rechercheGolf, h("button", { type: "button", class: "bouton plaque", onclick: chercherGolf }, "Chercher"))),
          resultatsGolf),
        sec("journee", "Journée",
          h("div", { class: "champs" },
            champ("finJournee", "Fin de ta journée", { type: "time" }, "Pour calculer ton temps libre."),
            champ("debutWeekend", "Début le week-end", { type: "time" }))),
        sec("alertes", "Alertes",
          h("div", { class: "champs" },
            champ("seuilAction", "Alerte action (variation du jour, %)", { inputmode: "decimal" }),
            champ("seuilPortefeuille", "Alerte portefeuille (%)", { inputmode: "decimal" })),
          bascule("son", "Petit son à chaque alerte"),
          bascule("notifs", "Notifications du système", "Quand la page est en arrière-plan.", async (e) => {
            if (e.target.checked && "Notification" in window && Notification.permission !== "granted") {
              const rep = await Notification.requestPermission();
              if (rep !== "granted") { e.target.checked = false; brouillon.notifs = false; }
            }
          })),
        sec("affichage", "Affichage",
          bascule("eco", "Mode éco", "Moins d'effets, pour les vieux téléphones et la batterie."),
          bascule("demo", "Mode démo", "Données fictives, pour découvrir le poste.")),
        h("div", { class: "boutons", style: { position: "sticky", bottom: "-26px", padding: "14px 0", background: "linear-gradient(transparent, rgba(4,15,21,.98) 30%)" } },
          h("button", { type: "submit", class: "bouton plaque principal" }, "Enregistrer"),
          h("button", { type: "button", class: "bouton plaque", onclick: fermerFenetre }, "Annuler")));
      rechercheGolf.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); chercherGolf(); } });
      corps.append(form);
      if (section) requestAnimationFrame(() => $(`[data-section="${section}"]`, corps)?.scrollIntoView({ block: "start" }));

      function enregistrer() {
        const avant = { ...R };
        brouillon.serveur = String(brouillon.serveur || "").trim().replace(/\/dashboard\/?$/, "").replace(/\/+$/, "");
        brouillon.cle = String(brouillon.cle || "").trim();
        for (const k of ["seuilAction", "seuilPortefeuille", "objectif"]) { const v = parseFloat(String(brouillon[k]).replace(",", ".")); brouillon[k] = Number.isFinite(v) ? v : DEFAUTS[k]; }
        R = { ...R, ...brouillon };
        sauverReglages();
        if (avant.serveur !== R.serveur || avant.cle !== R.cle || avant.demo !== R.demo) { location.reload(); return; }
        appliquerEco();
        libreCache.minute = -1;
        majSalut();
        if (avant.golfLat !== R.golfLat || avant.golfLon !== R.golfLon) charger("golf", true);
        for (const m of Object.keys(MODULES)) rendreModule(m);
        majSatellites(); majProchain();
        fermerFenetre();
        afficherToast({ type: "info", titre: "Réglages enregistrés", texte: "" });
      }
    },
  });
}

/* =========================================================
   12. Mode écran (vieux téléphone posé sur le bureau), éco, parallaxe
   ========================================================= */
async function verrouiller() { try { verrou = await navigator.wakeLock?.request("screen"); } catch { verrou = null; } }
async function basculerEcran() {
  kiosque = !kiosque;
  $("#btn-ecran").setAttribute("aria-pressed", String(kiosque));
  document.documentElement.classList.toggle("kiosque", kiosque);
  if (kiosque) {
    try { await document.documentElement.requestFullscreen?.({ navigationUI: "hide" }); } catch { /* pas de plein écran ici */ }
    await verrouiller();
    afficherToast({ type: "info", titre: "Mode écran activé", texte: verrou ? "L'écran reste allumé et les infos se mettent à jour toutes seules." : "Plein écran activé. Pour garder l'écran allumé, désactive la mise en veille dans les réglages du téléphone." });
  } else {
    try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* rien */ }
    try { await verrou?.release(); } catch { /* rien */ }
    verrou = null;
  }
}
let reposMinuteur;
addEventListener("pointermove", () => {
  if (!kiosque) return;
  document.documentElement.classList.remove("repos");
  clearTimeout(reposMinuteur);
  reposMinuteur = setTimeout(() => document.documentElement.classList.add("repos"), 3000);
});
function appliquerEco() {
  const eco = ecoActif();
  document.documentElement.classList.toggle("eco", eco);
  $("#poste").classList.toggle("poste-3d", !eco && !reduit.matches);
}
function initParallaxe() {
  const poste = $("#poste");
  let tx = 0, ty = 0, x = 0, y = 0, enMarche = false;
  const pas = () => {
    x += (tx - x) * 0.08; y += (ty - y) * 0.08;
    poste.style.setProperty("--px", x.toFixed(3)); poste.style.setProperty("--py", y.toFixed(3));
    if (Math.abs(tx - x) + Math.abs(ty - y) > 0.002) requestAnimationFrame(pas); else enMarche = false;
  };
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || ecoActif() || reduit.matches || focusActuel) return;
    tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1;
    if (!enMarche) { enMarche = true; requestAnimationFrame(pas); }
  });
}
const Fond = {
  init() {
    this.cv = $("#fond"); this.ctx = this.cv.getContext("2d");
    this.part = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), v: 0.004 + Math.random() * 0.012, r: Math.random() * 1.4 + 0.5, p: Math.random() * 6.28 }));
    addEventListener("resize", () => this.taille());
    this.taille();
    const boucle = (t) => {
      requestAnimationFrame(boucle);
      if (document.hidden) return;
      if (t - (this.tp || 0) < (ecoActif() ? 2000 : 33)) return;
      this.tp = t; this.dessiner(t / 1000);
    };
    requestAnimationFrame(boucle);
  },
  taille() {
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    this.W = innerWidth; this.H = innerHeight;
    this.cv.width = Math.round(this.W * dpr); this.cv.height = Math.round(this.H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  },
  dessiner(t) {
    const { ctx, W, H } = this, hz = H * 0.6, cx = W / 2, eco = ecoActif();
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1;
    for (let i = -14; i <= 14; i++) {
      const xb = cx + i * (W / 9);
      ctx.strokeStyle = `rgba(143,227,245,${0.055 * (1 - Math.abs(i) / 16)})`;
      ctx.beginPath(); ctx.moveTo(cx + (xb - cx) * 0.05, hz); ctx.lineTo(xb, H); ctx.stroke();
    }
    const n = 14, decale = eco ? 0 : (t * 0.05) % 1;
    for (let k = 0; k < n; k++) {
      const f = (k + decale) / n, y = hz + (H - hz) * f * f;
      ctx.strokeStyle = `rgba(143,227,245,${0.012 + f * 0.065})`;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    const g = ctx.createLinearGradient(0, hz - 80, 0, hz + 1);
    g.addColorStop(0, "rgba(143,227,245,0)"); g.addColorStop(1, "rgba(143,227,245,.055)");
    ctx.fillStyle = g; ctx.fillRect(0, hz - 80, W, 81);
    if (eco) return;
    for (const p of this.part) {
      p.y -= p.v * 0.033; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
      ctx.fillStyle = `rgba(143,227,245,${0.12 + 0.14 * Math.sin(t * 1.3 + p.p)})`;
      ctx.fillRect(p.x * W, p.y * H, p.r, p.r);
    }
  },
};

/* =========================================================
   13. Démarrage
   ========================================================= */
const BOOT = ["pronote", "marches", "agenda", "mails", "news", "meteo"];
function majLigneBoot(id) {
  const em = $(`#boot-lignes [data-src="${id}"] em`);
  if (!em) return;
  const st = S[id];
  em.className = st.etat;
  em.textContent = st.etat === "ok" ? "en ligne" : st.etat === "off" ? "à brancher" : st.etat === "erreur" ? "erreur" : "…";
}
function ecranAccueil() {
  const zone = $("#accueil");
  zone.hidden = false;
  $("#ticker").hidden = true;
  const serveur = h("input", { class: "champ", placeholder: "https://ton-app.onrender.com", inputmode: "url", autocomplete: "off", spellcheck: "false" });
  const cle = h("input", { class: "champ", type: "password", autocomplete: "off" });
  zone.append(h("section", { class: "fenetre plaque" },
    h("header", { class: "fenetre-tete" }, h("h2", null, `Bienvenue${R.prenom ? ` ${R.prenom}` : ""}`)),
    h("div", { class: "fenetre-corps" },
      h("p", { style: { marginBottom: "18px" } }, "Branche ton serveur pour voir tes vraies données, ou lance la démo pour découvrir le poste."),
      h("form", { class: "formulaire", onsubmit: (e) => {
        e.preventDefault();
        R.serveur = serveur.value.trim().replace(/\/dashboard\/?$/, "").replace(/\/+$/, ""); R.cle = cle.value.trim(); R.demo = false;
        if (!R.serveur || !R.cle) { afficherToast({ type: "urgent", titre: "Il manque l'adresse ou la clé", texte: "" }); return; }
        sauverReglages(); location.reload();
      } },
        h("div", { class: "champs" },
          h("label", null, "Adresse de ton serveur Render", serveur, h("small", null, "Sans /dashboard à la fin.")),
          h("label", null, "Clé du tableau de bord", cle, h("small", null, "La valeur de DASHBOARD_KEY dans Render."))),
        h("div", { class: "boutons" },
          h("button", { type: "submit", class: "bouton plaque principal" }, "Connecter"),
          h("button", { type: "button", class: "bouton plaque", onclick: () => { R.demo = true; sauverReglages(); location.reload(); } }, "Voir la démo"))))));
  serveur.focus();
}
async function demarrer() {
  appliquerEco();
  majSalut();
  majLiaisons();
  $("#badge-demo").hidden = !R.demo;
  Fond.init();
  if (!configure()) { ecranAccueil(); return; }
  const poste = $("#poste");
  initModules();
  Cadran.init();
  initParallaxe();
  majHorloge(); majSatellites(); majProchain(); majTicker();
  setInterval(majHorloge, 1000);
  let jourCourant = isoJour(new Date());
  setInterval(() => {
    libreCache.minute = -1;
    for (const m of ["cours", "libre"]) rendreModule(m);
    majSatellites(); majProchain(); majSalut();
    if (isoJour(new Date()) !== jourCourant) { jourCourant = isoJour(new Date()); for (const id of ["pronote", "agenda", "meteo", "golf"]) charger(id, true); }
  }, 60e3);

  const montrerBoot = !sessionStorage.getItem("alx.boot") && !reduit.matches;
  const boot = $("#boot");
  if (montrerBoot) {
    boot.hidden = false;
    $("#boot-lignes").append(...BOOT.map((id, i) => h("div", { "data-src": id, style: { animationDelay: `${0.25 + i * 0.12}s` } }, SOURCES[id].boot, h("em", null, "…"))));
  }
  const t0 = performance.now();
  const premiers = BOOT.map((id) => (R.demo || R.serveur || ["meteo"].includes(id) ? charger(id) : Promise.resolve()));
  for (const id of BOOT) prochainePassage[id] = Date.now() + SOURCES[id].toutes;
  charger("golf"); prochainePassage.golf = Date.now() + SOURCES.golf.toutes;
  planifier();
  poste.hidden = false;
  if (montrerBoot) {
    await Promise.race([Promise.allSettled(premiers), pause(2800)]);
    const reste = 1700 - (performance.now() - t0);
    if (reste > 0) await pause(reste);
    sessionStorage.setItem("alx.boot", "1");
    boot.classList.add("fin");
    setTimeout(() => { boot.hidden = true; }, 750);
  }
  if (!reduit.matches) { poste.classList.add("assemble"); setTimeout(() => poste.classList.remove("assemble"), 1700); }
  setTimeout(viderTampon, 4500);
}

/* Événements globaux */
$("#btn-reglages").addEventListener("click", () => ouvrirReglages());
$("#btn-alertes").addEventListener("click", ouvrirJournal);
$("#btn-ecran").addEventListener("click", basculerEcran);
$("#focus").addEventListener("click", (e) => { if (e.target.closest("[data-fermer]")) fermerFenetre(); });
addEventListener("keydown", (e) => {
  if ($("#focus").hidden) return;
  if (e.key === "Escape") { e.preventDefault(); fermerFenetre(); return; }
  if (e.key === "Tab") { // garde le focus dans la fenêtre
    const elts = $$('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])', $(".fenetre")).filter((x) => !x.disabled && x.offsetParent);
    if (!elts.length) return;
    const premier = elts[0], dernier = elts[elts.length - 1];
    if (e.shiftKey && document.activeElement === premier) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus(); }
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  if (kiosque) verrouiller();
  const t = Date.now();
  for (const [id, src] of Object.entries(SOURCES)) if (S[id].maj && t - S[id].maj > src.toutes) prochainePassage[id] = 0;
});
reduit.addEventListener?.("change", appliquerEco);

demarrer();
