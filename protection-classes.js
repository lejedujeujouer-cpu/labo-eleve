// Protection des fichiers de classe (Classes/<id>/classe.json) contre les modifications faites à la main.
// Le lien Nuage donne à tous (élèves compris) le droit d'écrire dans le dossier : n'importe qui peut donc ouvrir
// le lien dans un navigateur et changer une liste de classe. Pour l'empêcher :
//   - Labo Prof SIGNE chaque classe qu'il enregistre (champ « _sig » : compte de l'enseignant + signature Ed25519) ;
//   - la clé de signature est tirée de la clé Nuage de l'enseignant (même sauvegarde .labocle) ; sa partie publique
//     est publiée à côté de sa clé de chiffrement (Classes/cles/prof-<compte>.json, champ « sig ») ;
//   - chaque PC retient la clé de signature d'un enseignant la première fois qu'il la voit ; un fichier de clé
//     modifié ensuite est ignoré ;
//   - une classe dont un enseignant a une clé connue doit être signée par un de SES enseignants (ceux de la
//     version déjà présente sur le PC) : sinon elle est refusée, le PC garde la bonne version et la remet sur Nuage.
// Tant qu'un enseignant n'a pas encore la version de Labo Prof qui signe, ses classes sont acceptées comme avant.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const COMPTE_HISTORIQUE = 'prof-historique';
const PREFIXE_ED25519 = Buffer.from('302e020100300506032b657004220420', 'hex'); // PKCS#8 d'une clé Ed25519 brute
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
const EST_CLASSE = /^Classes\/([^/]+)\/classe\.json$/;
const EST_CLE_PROF = /^Classes\/cles\/prof-(.+)\.json$/;

// clé de signature Ed25519 tirée (toujours la même) de la clé privée X25519 de l'enseignant
function paireDeSignature(privX25519) {
  const graine = Buffer.from(crypto.hkdfSync('sha256', Buffer.from(privX25519, 'base64'), Buffer.from('labo-signature'), Buffer.from('ed25519-v1'), 32));
  const priv = crypto.createPrivateKey({ key: Buffer.concat([PREFIXE_ED25519, graine]), format: 'der', type: 'pkcs8' });
  return { priv, pub: crypto.createPublicKey(priv).export({ type: 'spki', format: 'der' }).toString('base64') };
}
const DOSSIER_SIG = '.labo-signatures';
const EST_MANIFESTE = /^\.labo-signatures\/([A-Za-z0-9][A-Za-z0-9_-]{0,79})--([a-f0-9]{16})\.json$/;
const TOMBES = '.labo-supprimes.json';
// Fichiers que Labo Élève écrit (copies, travaux rendus, entraînement, historique, clés des élèves, documents rendus) :
// ils ne sont pas signés par l'enseignant. Tout le reste du dossier est écrit par Labo Prof et doit être signé.
const ECRITS_PAR_ELEVES = [
  /^Classes\/[^/]+\/evaluations\/[^/]+\/copies\/[^/]+\.json$/,
  /^Classes\/[^/]+\/travaux\/[^/]+\/[^/]+\.json$/,
  /^Classes\/[^/]+\/entrainement\/suivi\/[^/]+$/,
  /^Classes\/[^/]+\/historique\/[^/]+\.json$/,
  /^Classes\/[^/]+\/cles\/[^/]+\.json$/,
  /^Classes\/[^/]+\/postes\//,
  /^Classes\/[^/]+\/Copies des élèves\//,
  /^Classes\/cles\//,
];
const contenuManifeste = (m) => { const c = { ...m }; delete c.sig; return Buffer.from('labo-manifeste-v1\n' + JSON.stringify(c)); };
const contenuSigne = (classe) => { const c = { ...classe }; delete c._sig; return Buffer.from('labo-classe-v1\n' + JSON.stringify(c)); };
const enseignants = (c) => (c && typeof c === 'object' ? [c.profId || COMPTE_HISTORIQUE, ...(Array.isArray(c.coEnseignants) ? c.coEnseignants : [])].filter((x) => typeof x === 'string' && x) : []);
const lireObjet = (o) => { try { const x = JSON.parse(Buffer.isBuffer(o) ? o.toString('utf8') : String(o)); return x && typeof x === 'object' && !Array.isArray(x) ? x : null; } catch { return null; } };

// trousseau : chiffrement.js (clés de ce PC) ; dossierDonnees : où retenir les clés des enseignants déjà vues
function creerProtection({ dossierDonnees, trousseau }) {
  const fichierConnues = () => path.join(dossierDonnees(), 'cles-signature-connues.json');
  let connues = null;
  const lireConnues = () => { if (!connues) { try { connues = JSON.parse(fs.readFileSync(fichierConnues(), 'utf8')) || {}; } catch { connues = {}; } } return connues; };
  const retenir = (dossierClasses, compte, pub) => {
    const t = lireConnues(), k = path.resolve(dossierClasses).toLowerCase();
    t[k] = t[k] || {};
    if (t[k][compte]) return t[k][compte]; // déjà connue : on ne la remplace jamais
    t[k][compte] = pub;
    try { fs.mkdirSync(path.dirname(fichierConnues()), { recursive: true }); fs.writeFileSync(fichierConnues(), JSON.stringify(t, null, 1)); } catch { /* disque */ }
    return pub;
  };

  // ma clé de signature pour ce compte (Labo Prof), ou null
  function maPaire(compte) {
    const c = trousseau.cle('prof:' + compte);
    return c && c.priv ? paireDeSignature(c.priv) : null;
  }
  // Enseignants de confiance d'un dossier : les comptes de professeurs.json (la version acceptée par ce PC).
  // Seules leurs clés sont retenues : un élève ne peut pas « inventer » un enseignant avec sa propre clé.
  const cacheComptes = new Map();
  function comptesDeConfiance(dossierClasses) {
    const f = path.join(dossierClasses, 'professeurs.json');
    let st = null; try { st = fs.statSync(f); } catch { /* absent */ }
    if (!st) return fs.existsSync(path.join(dossierClasses, 'professeur.json')) ? new Set([COMPTE_HISTORIQUE]) : new Set();
    const k = `${f}|${st.mtimeMs}|${st.size}`;
    if (!cacheComptes.has(k)) {
      let x = null; try { x = lireObjet(fs.readFileSync(f)); } catch { /* illisible */ }
      cacheComptes.clear();
      cacheComptes.set(k, new Set((x && Array.isArray(x.comptes) ? x.comptes : []).map((c) => c && c.id).filter((id) => typeof id === 'string' && ID.test(id))));
    }
    return cacheComptes.get(k);
  }

  // clé publique de signature d'un enseignant pour ce dossier (Classes/) : retenue, sinon lue dans son fichier de clé
  function cleDe(dossierClasses, compte) {
    if (!dossierClasses || typeof compte !== 'string' || !ID.test(compte)) return null;
    const t = lireConnues()[path.resolve(dossierClasses).toLowerCase()];
    if (t && t[compte]) return t[compte];
    const moi = maPaire(compte);
    if (moi) return retenir(dossierClasses, compte, moi.pub);
    if (!comptesDeConfiance(dossierClasses).has(compte)) return null; // pas un compte enseignant de ce dossier
    try {
      const x = JSON.parse(fs.readFileSync(path.join(dossierClasses, 'cles', `prof-${compte}.json`), 'utf8'));
      if (x && typeof x.sig === 'string' && x.sig.length > 40) return retenir(dossierClasses, compte, x.sig);
    } catch { /* pas de clé de signature publiée */ }
    return null;
  }

  // Labo Prof : classe prête à écrire, signée par le compte connecté
  function signer(compte, classe) {
    const c = { ...classe }; delete c._sig;
    const p = compte && maPaire(compte);
    if (!p) return c;
    return { ...c, _sig: { par: compte, s: crypto.sign(null, contenuSigne(c), p.priv).toString('base64') } };
  }
  const signatureValide = (dossierClasses, classe) => {
    const s = classe && classe._sig;
    if (!s || typeof s.par !== 'string' || typeof s.s !== 'string') return false;
    const pub = cleDe(dossierClasses, s.par); if (!pub) return false;
    try { return crypto.verify(null, contenuSigne(classe), crypto.createPublicKey({ key: Buffer.from(pub, 'base64'), format: 'der', type: 'spki' }), Buffer.from(s.s, 'base64')); } catch { return false; }
  };

  // Une version de classe est-elle acceptable ? reference : la version déjà présente sur ce PC (ou null)
  function acceptable(dossierClasses, classe, reference = null) {
    if (!classe || typeof classe !== 'object' || !classe.id || !classe.nom) return false;
    const profs = enseignants(reference || classe);
    const protegee = profs.some((p) => cleDe(dossierClasses, p));
    if (!protegee) return true; // aucun de ses enseignants ne signe encore : comme avant
    if (!signatureValide(dossierClasses, classe)) return false;
    // signée par un enseignant de la classe (dans la version déjà connue ET dans la nouvelle)
    if (!profs.includes(classe._sig.par) || !enseignants(classe).includes(classe._sig.par)) return false;
    // pas de retour en arrière : une ancienne version signée, renvoyée telle quelle, ne remplace pas la plus récente
    const date = (c) => Date.parse((c && (c.modifie || c.cree)) || 0) || 0;
    return !(reference && signatureValide(dossierClasses, reference) && date(classe) < date(reference));
  }
  const estSigneePar = (dossierClasses, classe, compte) => signatureValide(dossierClasses, classe) && classe._sig.par === compte;

  // ---------- Listes signées des fichiers de l'enseignant (« manifestes ») ----------
  // Chaque PC enseignant publie .labo-signatures/<compte>--<poste>.json : { date, fichiers: { chemin: SHA-256 },
  // supprimes: { chemin: date } }, signé avec la clé de l'enseignant. Un fichier écrit par Labo Prof n'est accepté
  // que si son empreinte figure dans une de ces listes ; il n'est supprimé que si une liste le dit supprimé.
  const fichierPoste = () => path.join(dossierDonnees(), 'poste-signature.json');
  let posteId = null;
  const poste = () => {
    if (posteId) return posteId;
    try { posteId = JSON.parse(fs.readFileSync(fichierPoste(), 'utf8')).id; } catch { /* nouveau */ }
    if (!/^[a-f0-9]{16}$/.test(posteId || '')) { posteId = crypto.randomBytes(8).toString('hex'); try { fs.mkdirSync(path.dirname(fichierPoste()), { recursive: true }); fs.writeFileSync(fichierPoste(), JSON.stringify({ id: posteId })); } catch { /* disque */ } }
    return posteId;
  };
  const manifesteValide = (miroir, rel, m) => {
    const r = EST_MANIFESTE.exec(rel);
    if (!r || !m || m.compte !== r[1] || m.poste !== r[2] || typeof m.date !== 'string' || !m.fichiers || typeof m.fichiers !== 'object' || typeof m.sig !== 'string') return false;
    const pub = cleDe(path.join(miroir, 'Classes'), m.compte); if (!pub) return false;
    try { return crypto.verify(null, contenuManifeste(m), crypto.createPublicKey({ key: Buffer.from(pub, 'base64'), format: 'der', type: 'spki' }), Buffer.from(m.sig, 'base64')); } catch { return false; }
  };
  // index des listes acceptées sur ce PC : chemin → { vivants: [{ h, t }], supprimes: [t] }
  const cacheIndex = { cle: null, index: null };
  function index(miroir) {
    const d = path.join(miroir, DOSSIER_SIG);
    let noms = []; try { noms = fs.readdirSync(d).filter((n) => n.endsWith('.json')).sort(); } catch { /* aucune */ }
    const stats = noms.map((n) => { try { const s = fs.statSync(path.join(d, n)); return `${n}:${s.mtimeMs}:${s.size}`; } catch { return n; } });
    const cle = miroir + '|' + stats.join('|') + '|' + [...comptesDeConfiance(path.join(miroir, 'Classes'))].join(',');
    if (cacheIndex.cle === cle) return cacheIndex.index;
    const map = new Map(); let n = 0;
    for (const nom of noms) {
      let m = null; try { m = lireObjet(fs.readFileSync(path.join(d, nom))); } catch { continue; }
      if (!manifesteValide(miroir, `${DOSSIER_SIG}/${nom}`, m)) continue;
      n++; const t = Date.parse(m.date) || 0;
      for (const [rel, h] of Object.entries(m.fichiers)) { if (!map.has(rel)) map.set(rel, { vivants: [], supprimes: [] }); map.get(rel).vivants.push({ h, t }); }
      for (const [rel, ts] of Object.entries(m.supprimes || {})) { if (!map.has(rel)) map.set(rel, { vivants: [], supprimes: [] }); map.get(rel).supprimes.push(Number(ts) || Date.parse(ts) || 0); }
    }
    cacheIndex.cle = cle; cacheIndex.index = { n, map, version: crypto.createHash('sha256').update(stats.join('|')).digest('hex').slice(0, 16) };
    return cacheIndex.index;
  }
  // état d'un fichier écrit par Labo Prof : protégé ? empreintes acceptées ? supprimé par l'enseignant ?
  function etatProf(miroir, rel) {
    const ix = index(miroir);
    if (!ix.n) return { protege: false, empreintes: new Set(), supprime: false };
    const e = ix.map.get(rel);
    if (!e) return { protege: true, empreintes: new Set(), supprime: false };
    const fin = e.supprimes.length ? Math.max(...e.supprimes) : -1;
    const vivants = e.vivants.filter((v) => v.t > fin);
    return { protege: true, empreintes: new Set(vivants.map((v) => v.h)), supprime: e.supprimes.length > 0 && !vivants.length };
  }
  const empreinte = (octets) => crypto.createHash('sha256').update(octets).digest('hex');
  const cacheEmpreintes = new Map(); // chemin local → { mtime, taille, h }
  function empreinteLocale(f, l) {
    const c = cacheEmpreintes.get(f);
    if (c && c.mtime === l.mtime && c.taille === l.taille) return c.h;
    const h = empreinte(fs.readFileSync(f)); cacheEmpreintes.set(f, { mtime: l.mtime, taille: l.taille, h }); return h;
  }

  // PC enseignant : met à jour ses listes signées d'après sa copie locale. locaux : Map chemin → { dossier, mtime, taille }
  // supprimes : { chemin: date } fichiers de l'enseignant supprimés sur ce PC depuis la dernière fois. → chemins des listes réécrites
  function manifestesDeCePC(miroir, locaux, supprimes = {}) {
    const T = comptesDeConfiance(path.join(miroir, 'Classes'));
    const comptes = trousseau.mesCles().map((k) => k.id).filter((id) => id.startsWith('prof:')).map((id) => id.slice(5)).filter((c) => T.has(c) && maPaire(c));
    if (!comptes.length) return [];
    const fichiers = {};
    for (const rel of [...locaux.keys()].sort()) {
      const l = locaux.get(rel);
      if (l.dossier || !parProf(rel)) continue;
      try { fichiers[rel] = empreinteLocale(path.join(miroir, ...rel.split('/')), l); } catch { /* disparu */ }
    }
    const ecrits = [];
    for (const compte of comptes) {
      const rel = `${DOSSIER_SIG}/${compte}--${poste()}.json`, f = path.join(miroir, ...rel.split('/'));
      let ancien = null; try { ancien = lireObjet(fs.readFileSync(f)); } catch { /* première fois */ }
      const limite = Date.now() - 120 * 86400000; // les suppressions sont oubliées après 4 mois
      const sup = {};
      for (const [r, t] of Object.entries({ ...((ancien && ancien.supprimes) || {}), ...supprimes })) if (!fichiers[r] && t > limite) sup[r] = t;
      if (ancien && JSON.stringify(ancien.fichiers) === JSON.stringify(fichiers) && JSON.stringify(ancien.supprimes || {}) === JSON.stringify(sup)) continue;
      const m = { v: 1, compte, poste: poste(), date: new Date(Math.max(Date.now(), (Date.parse(ancien && ancien.date) || 0) + 1)).toISOString(), fichiers, supprimes: sup };
      m.sig = crypto.sign(null, contenuManifeste(m), maPaire(compte).priv).toString('base64');
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const tmp = f + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(m)); fs.renameSync(tmp, f);
      ecrits.push(rel);
    }
    return ecrits;
  }

  // ---- pour la synchronisation Nuage (nuage.js) ----
  // genre d'un fichier du dossier partagé
  function genre(rel) {
    if (rel === TOMBES) return 'tombes';
    if (rel.startsWith(DOSSIER_SIG + '/')) return 'manifeste';
    if (EST_CLASSE.test(rel)) return 'classe';
    if (EST_CLE_PROF.test(rel)) return 'cle-prof';
    if (ECRITS_PAR_ELEVES.some((r) => r.test(rel))) return 'eleve';
    return 'prof';
  }
  const parProf = (rel) => ['prof', 'classe'].includes(genre(rel)); // listés dans les manifestes (empreinte, suppression)
  const protege = (rel) => !['eleve', 'tombes'].includes(genre(rel));
  // Suppression d'un fichier de l'enseignant : décidée par ses listes signées (pas par .labo-supprimes.json, que tout le
  // monde peut modifier). → true / false, ou null : règle habituelle (.labo-supprimes.json)
  function suppression(miroir, rel) {
    const g = genre(rel);
    if (g === 'manifeste' || g === 'cle-prof') return false;
    if (!parProf(rel)) return null;
    const e = etatProf(miroir, rel);
    return e.protege ? e.supprime : null;
  }
  const version = (miroir) => index(miroir).version;
  // version refusée de professeurs.json qui AJOUTE seulement des comptes (un collègue a créé le sien) → comptes ajoutés
  function comptesAjoutes(miroir, octets) {
    const x = lireObjet(octets), f = path.join(miroir, 'Classes', 'professeurs.json');
    let a = null; try { a = lireObjet(fs.readFileSync(f)); } catch { return []; }
    if (!x || !Array.isArray(x.comptes) || !a || !Array.isArray(a.comptes)) return [];
    const avant = new Map(a.comptes.map((c) => [c.id, JSON.stringify(c)]));
    if (a.comptes.some((c) => !x.comptes.some((y) => y.id === c.id && JSON.stringify(y) === avant.get(c.id)))) return []; // un compte existant a changé
    return x.comptes.filter((c) => c && typeof c.id === 'string' && ID.test(c.id) && !avant.has(c.id) && c.sel && c.empreinte);
  }

  // octets reçus de Nuage → accepter ? true / false / 'attente' (impossible de vérifier pour l'instant : réessayer)
  // ancien : octets de la version déjà sur ce PC, ou null
  function accepter(miroir, rel, octets, ancien) {
    const g = genre(rel);
    if (g === 'eleve' || g === 'tombes') return true;
    if (g === 'manifeste') {
      const m = lireObjet(octets);
      if (!EST_MANIFESTE.test(rel) || !m) return false;
      if (!cleDe(path.join(miroir, 'Classes'), m.compte)) return comptesDeConfiance(path.join(miroir, 'Classes')).size ? false : 'attente';
      if (!manifesteValide(miroir, rel, m)) return false;
      const a = ancien ? lireObjet(ancien) : null; // pas de retour à une ancienne liste
      return !(a && manifesteValide(miroir, rel, a) && Date.parse(m.date) < Date.parse(a.date));
    }
    if (g === 'prof') {
      const e = etatProf(miroir, rel);
      return !e.protege || e.empreintes.has(empreinte(octets));
    }
    // fichier de clé d'un enseignant de CE PC : seule la vraie version est acceptée (Labo Prof la remet en place)
    const k = EST_CLE_PROF.exec(rel);
    if (k) {
      const moi = maPaire(k[1]); if (!moi) return true;
      const x = lireObjet(octets);
      return !!x && x.pub === trousseau.cle('prof:' + k[1]).pub && x.sig === moi.pub;
    }
    const m = EST_CLASSE.exec(rel); if (!m) return true;
    const dossierClasses = path.join(miroir, 'Classes');
    const c = lireObjet(octets);
    if (!c || c.id !== m[1]) return false;
    const ref = ancien ? lireObjet(ancien) : null;
    return acceptable(dossierClasses, c, ref && acceptable(dossierClasses, ref) ? ref : null);
  }

  return { signer, acceptable, estSigneePar, cleDe, maPaire, protege, accepter, genre, parProf, suppression, version, manifestesDeCePC, comptesAjoutes, comptesDeConfiance, pubSignature: (compte) => { const p = maPaire(compte); return p ? p.pub : null; } };
}

module.exports = { creerProtection, paireDeSignature };
