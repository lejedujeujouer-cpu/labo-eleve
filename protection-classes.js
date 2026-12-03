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
  // clé publique de signature d'un enseignant pour ce dossier (Classes/) : retenue, sinon lue dans son fichier de clé
  function cleDe(dossierClasses, compte) {
    if (!dossierClasses || typeof compte !== 'string' || !ID.test(compte)) return null;
    const t = lireConnues()[path.resolve(dossierClasses).toLowerCase()];
    if (t && t[compte]) return t[compte];
    const moi = maPaire(compte);
    if (moi) return retenir(dossierClasses, compte, moi.pub);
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

  // ---- pour la synchronisation Nuage (nuage.js) ----
  const protege = (rel) => EST_CLASSE.test(rel) || EST_CLE_PROF.test(rel);
  // octets reçus de Nuage → accepter ? (ancien : octets de la version déjà sur ce PC, ou null)
  function accepter(miroir, rel, octets, ancien) {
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

  return { signer, acceptable, estSigneePar, cleDe, maPaire, protege, accepter, pubSignature: (compte) => { const p = maPaire(compte); return p ? p.pub : null; } };
}

module.exports = { creerProtection, paireDeSignature };
