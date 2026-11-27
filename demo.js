// Données fictives pour le mode démo : même forme que les vraies réponses du serveur.

const pad = (n) => String(n).padStart(2, "0");
const isoJour = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const aMinuit = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const plusJours = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const aHeure = (d, hhmm) => { const [h, m] = hhmm.split(":").map(Number); const x = new Date(d); x.setHours(h, m, 0, 0); return x; };

// Emploi du temps type d'un lycéen (lundi = 1 … vendredi = 5)
const EDT = {
  1: [["08:30", "09:25", "Mathématiques", "B204", "M. Lambert"], ["09:25", "10:20", "Physique-Chimie", "Labo 2", "Mme Dubois"], ["10:35", "11:30", "Français", "A112", "Mme Leroy"], ["11:30", "12:25", "Anglais", "B105", "Mr Hart"], ["13:35", "14:30", "Histoire-Géographie", "A201", "M. Petit"], ["14:30", "15:25", "SES", "B210", "Mme Martin"]],
  2: [["08:30", "09:25", "Espagnol", "B108", "Sra Ruiz"], ["09:25", "10:20", "Mathématiques", "B204", "M. Lambert"], ["10:35", "12:25", "SVT", "Labo 1", "M. Girard"], ["14:30", "16:20", "EPS", "Gymnase", "M. Roux"]],
  3: [["08:30", "09:25", "Anglais", "B105", "Mr Hart"], ["09:25", "10:20", "Français", "A112", "Mme Leroy"], ["10:35", "11:30", "Mathématiques", "B204", "M. Lambert"], ["11:30", "12:25", "Histoire-Géographie", "A201", "M. Petit"]],
  4: [["08:30", "10:20", "Physique-Chimie", "Labo 2", "Mme Dubois"], ["10:35", "11:30", "SES", "B210", "Mme Martin"], ["11:30", "12:25", "Espagnol", "B108", "Sra Ruiz"], ["13:35", "14:30", "Mathématiques", "B204", "M. Lambert"], ["14:30", "15:25", "Français", "A112", "Mme Leroy"], ["15:25", "16:20", "Enseignement moral", "A015", "M. Henry"]],
  5: [["08:30", "09:25", "SVT", "Labo 1", "M. Girard"], ["09:25", "10:20", "Anglais", "B105", "Mr Hart"], ["10:35", "11:30", "Mathématiques", "B204", "M. Lambert"], ["11:30", "12:25", "Histoire-Géographie", "A201", "M. Petit"], ["13:35", "14:30", "SES", "B210", "Mme Martin"]],
};

function pronote() {
  const auj = aMinuit(new Date());
  const semaine = Array.from({ length: 7 }, (_, i) => {
    const jour = plusJours(auj, i);
    const cours = (EDT[jour.getDay()] || []).map(([d, f, matiere, salle, prof], k) => ({
      debut: d, fin: f, debutISO: aHeure(jour, d).toISOString(), finISO: aHeure(jour, f).toISOString(),
      type: "cours", matiere, salle, prof,
      annule: i === 0 && k === 3, controle: (i === 1 && k === 1) || (i === 3 && k === 0), statut: i === 0 && k === 3 ? "Prof. absent" : "",
    }));
    return { jour: isoJour(jour), cours };
  });
  // Notes du trimestre
  const brut = [
    ["Mathématiques", 15.5, 20, 2, -62, 12.1], ["Français", 13, 20, 1, -58, 11.4], ["Anglais", 17, 20, 1, -55, 13.2], ["Physique-Chimie", 11.5, 20, 2, -51, 10.8],
    ["SES", 14, 20, 1, -47, 12.0], ["Mathématiques", 12, 20, 1, -43, 10.9], ["Histoire-Géographie", 15, 20, 1, -40, 12.6], ["Espagnol", 16.5, 20, 1, -36, 13.9],
    ["SVT", 13.5, 20, 1, -33, 11.7], ["Français", 14.5, 20, 2, -29, 12.3], ["Mathématiques", 8.5, 10, 1, -25, 6.7], ["Anglais", 15, 20, 1, -22, 12.8],
    ["Physique-Chimie", 14, 20, 1, -18, 11.2], ["SES", 16, 20, 2, -14, 12.5], ["Histoire-Géographie", 12.5, 20, 1, -10, 11.9], ["Mathématiques", 17.5, 20, 2, -6, 12.4],
    ["Espagnol", 15.5, 20, 1, -4, 13.1], ["SVT", 15, 20, 1, -2, 12.2],
  ];
  const notes = brut.map(([matiere, note, sur, coef, j, classe]) => ({ date: isoJour(plusJours(auj, j)), matiere, note, texte: String(note).replace(".", ","), sur, coef, classe, commentaire: "" }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const parMat = new Map();
  for (const n of notes) { const a = parMat.get(n.matiere) || { s: 0, c: 0, cl: [] }; a.s += (n.note / n.sur) * 20 * n.coef; a.c += n.coef; a.cl.push(n.classe); parMat.set(n.matiere, a); }
  const matieres = [...parMat].map(([matiere, a]) => ({ matiere, moyenne: Math.round((a.s / a.c) * 100) / 100, classe: Math.round((a.cl.reduce((x, y) => x + y, 0) / a.cl.length) * 100) / 100, min: 6.5, max: 18.5 }));
  const moyenne = Math.round((matieres.reduce((x, m) => x + m.moyenne, 0) / matieres.length) * 100) / 100;
  const prochainCours = (k) => semaine.find((j, i) => i >= k && j.cours.length) || semaine[k];
  const devoirs = [
    { pour: prochainCours(1).jour, matiere: "Mathématiques", texte: "Exercices 34 à 38 p. 112 (suites géométriques)", fait: false, duree: 40, pj: 0 },
    { pour: prochainCours(1).jour, matiere: "Anglais", texte: "Learn the vocabulary list of unit 4 + write 10 sentences", fait: true, duree: 20, pj: 1 },
    { pour: isoJour(plusJours(auj, 3)), matiere: "Français", texte: "Lire l'acte III de la pièce et préparer le commentaire du monologue", fait: false, duree: 60, pj: 0 },
    { pour: isoJour(plusJours(auj, 4)), matiere: "SES", texte: "Fiche de révision chapitre 3 : le marché du travail", fait: false, duree: 30, pj: 0 },
    { pour: isoJour(plusJours(auj, 6)), matiere: "Physique-Chimie", texte: "Compte rendu du TP sur la loi d'Ohm à rendre sur Pronote", fait: false, duree: 45, pj: 2 },
  ];
  return { maj: new Date().toISOString(), periode: "Trimestre 1", moyenne, moyenneClasse: 12.08, matieres, notes, devoirs, semaine, cours: semaine[0].cours };
}

// Marchés : prix qui bougent tout seuls à chaque appel
const ACTIFS = [
  { id: 1001, nom: "Apple", symbole: "AAPL", prix: 231.4, unites: 9.5, prixMoyen: 189.4 },
  { id: 1137, nom: "Nvidia", symbole: "NVDA", prix: 141.9, unites: 11, prixMoyen: 118.2 },
  { id: 4481, nom: "ASML", symbole: "ASML", prix: 702.5, unites: 1.4, prixMoyen: 735 },
  { id: 3302, nom: "LVMH", symbole: "MC.PA", prix: 618.2, unites: 1.2, prixMoyen: 655.4 },
  { id: 100000, nom: "Bitcoin", symbole: "BTC", prix: 93210, unites: 0.0094, prixMoyen: 97470 },
  { id: 3000, nom: "S&P 500 ETF", symbole: "SPY", prix: 598.3, unites: 2.1, prixMoyen: 541 },
];
const veille = Object.fromEntries(ACTIFS.map((a) => [a.id, a.prix * (1 + (Math.random() - 0.5) * 0.05)]));
const CASH = 812.4;
function bouger() {
  for (const a of ACTIFS) a.prix *= 1 + (Math.random() - 0.48) * (a.symbole === "BTC" ? 0.006 : 0.003);
}
// Marche aléatoire qui part de « debut » et arrive pile sur « fin » (pont brownien)
function serie(n, pas, debut, fin, vol) {
  const w = [0];
  for (let i = 1; i < n; i++) w.push(w[i - 1] + (Math.random() - 0.5) * vol * fin);
  const t0 = Date.now();
  return w.map((x, i) => {
    const k = i / (n - 1);
    return [t0 - (n - 1 - i) * pas, Math.round((debut + (fin - debut) * k + (x - w[n - 1] * k)) * 100) / 100];
  });
}
let courbes = null;
function marches() {
  bouger();
  const positions = ACTIFS.map((a) => {
    const valeur = a.prix * a.unites, investi = a.prixMoyen * a.unites, pnl = valeur - investi;
    const jour = (a.prix - veille[a.id]) * a.unites;
    return { id: a.id, nom: a.nom, symbole: a.symbole, logo: null, valeur, investi, pnl, pnlPct: (pnl / investi) * 100, jour, jourPct: ((a.prix - veille[a.id]) / veille[a.id]) * 100, unites: a.unites, prixMoyen: a.prixMoyen, levier: 1, devise: "USD", prix: a.prix };
  });
  const totalPos = positions.reduce((s, p) => s + p.valeur, 0);
  for (const p of positions) p.poids = (p.valeur / (totalPos + CASH)) * 100;
  positions.sort((a, b) => b.valeur - a.valeur);
  const jour = positions.reduce((s, p) => s + p.jour, 0);
  const total = totalPos + CASH;
  if (!courbes) courbes = { jour: serie(96, 15 * 60000, total - jour, total, 0.0022), mois: serie(60, 86400000, total * 0.93, total, 0.011) };
  courbes.jour[courbes.jour.length - 1] = [Date.now(), Math.round(total * 100) / 100];
  courbes.mois[courbes.mois.length - 1] = [Date.now(), Math.round(total * 100) / 100];
  return {
    actif: true, maj: new Date().toISOString(), devise: "USD",
    total: { valeur: total, cash: CASH, investi: positions.reduce((s, p) => s + p.investi, 0), pnl: positions.reduce((s, p) => s + p.pnl, 0), jour, jourPct: (jour / (total - jour)) * 100, veille: total - jour },
    positions, copies: [], courbes,
  };
}
function prix() {
  bouger();
  return { actif: true, maj: new Date().toISOString(), prix: Object.fromEntries(ACTIFS.map((a) => [a.id, { prix: a.prix, direct: true }])) };
}

function agenda() {
  const auj = aMinuit(new Date());
  const ev = [];
  const ajoute = (j, d, f, titre, lieu = "") => { const jour = plusJours(auj, j); ev.push({ titre, lieu, debut: aHeure(jour, d).toISOString(), fin: aHeure(jour, f).toISOString(), journee: false }); };
  for (let j = 0; j < 8; j++) {
    const jd = plusJours(auj, j).getDay();
    if (jd === 2 || jd === 4) ajoute(j, "18:00", "19:15", "Salle de sport", "Basic-Fit");
    if (jd === 6) ajoute(j, "10:00", "12:00", "Cours de golf", "Practice");
    if (jd === 0) ajoute(j, "09:30", "13:30", "Parcours 18 trous");
  }
  ajoute(0, "20:30", "21:30", "Révision maths avec Lucas", "Discord");
  ev.push({ titre: "Anniversaire de Léa", lieu: "", debut: plusJours(auj, 5).toISOString(), fin: plusJours(auj, 6).toISOString(), journee: true });
  return { actif: true, maj: new Date().toISOString(), evenements: ev.sort((a, b) => a.debut.localeCompare(b.debut)) };
}

function mails() {
  const il = (min) => new Date(Date.now() - min * 60000).toISOString();
  return {
    actif: true, maj: new Date().toISOString(), mails: [
      { id: "d1", de: "Coach Thomas", email: "thomas@example.com", sujet: "Ton créneau de samedi est confirmé", date: il(25), lien: "https://mail.google.com/" },
      { id: "d2", de: "Maman", email: "maman@example.com", sujet: "Tu rentres à quelle heure ce soir ?", date: il(80), lien: "https://mail.google.com/" },
      { id: "d3", de: "Lucas", email: "lucas@example.com", sujet: "On se fait une partie après le dîner ?", date: il(240), lien: "https://mail.google.com/" },
    ],
  };
}

function news() {
  const il = (min) => new Date(Date.now() - min * 60000).toISOString();
  const titres = [
    "Les Bourses européennes terminent la séance en légère hausse",
    "Les valeurs technologiques tirent Wall Street vers le haut",
    "Le pétrole recule, les investisseurs restent prudents",
    "Les banques centrales gardent un œil sur l'inflation",
    "Le bitcoin repasse au-dessus d'un seuil symbolique",
    "Les semi-conducteurs restent recherchés par les investisseurs",
  ];
  return { maj: new Date().toISOString(), articles: [
    { source: "eToro", titre: "Apple a dépassé ton alerte de prix", lien: "https://www.etoro.com/", date: il(12), nouveau: true, id: "n1" },
    ...titres.map((titre, i) => ({ source: "Démo", titre, lien: "https://www.ft.com/markets", date: il(30 + i * 37) })),
  ] };
}

export const Demo = { pronote, marches, prix, agenda, mails, news };
