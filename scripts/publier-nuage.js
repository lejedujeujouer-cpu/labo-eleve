// Publie la nouvelle version dans les dossiers Nuage des mises à jour :
// - Labo Élève → dossier « Labo mises à jour » (lien EN LECTURE SEULE dans mise-a-jour.json, connu des élèves) ;
// - Labo Prof  → dossier « Labo Prof mises à jour » (lien en lecture seule dans mise-a-jour-prof.json, livré
//   seulement avec Labo Prof : les élèves ne voient jamais l'installeur prof).
// Ce script, lui, utilise les liens AVEC LE DROIT D'ÉCRIRE, gardés secrets sur le PC du développeur
// (jamais dans l'application) : cles-signature/publication-nuage.txt et cles-signature/publication-nuage-prof.txt.
// Usage : npm run publier-nuage [-- --notes "Ce qui change"] [-- --eleve | --prof] [-- --lien … --lien-prof …]
//   sans --eleve ni --prof : les deux éditions (Labo Prof seulement si son lien d'écriture existe).
// Un installeur déjà en ligne (même taille) n'est pas renvoyé : si Nuage coupe un gros envoi, envoie-le avec
// curl -T puis relance ce script.
const fs = require('fs');
const path = require('path');
const { signer, empreinteFichier } = require('../signature');
const { clePrivee } = require('./cles');
const { analyserLien } = require('../nuage');

const RACINE = path.join(__dirname, '..');
const version = require(path.join(RACINE, 'package.json')).version;
const args = process.argv.slice(2);
const option = (nom) => { const i = args.indexOf(nom); return i >= 0 ? String(args[i + 1] || '') : null; };
const notes = option('--notes') || '';
const lireLien = (opt, fichier) => option(opt) || (fs.existsSync(fichier) ? fs.readFileSync(fichier, 'utf8').trim() : '');

const FICHIER_ELEVE = path.join(RACINE, 'cles-signature', 'publication-nuage.txt');
const FICHIER_PROF = path.join(RACINE, 'cles-signature', 'publication-nuage-prof.txt');
const seulement = args.includes('--eleve') ? 'eleve' : args.includes('--prof') ? 'prof' : null;

const CIBLES = {
  eleve: {
    nom: 'Labo Élève', qui: 'Les élèves', fichierLien: FICHIER_ELEVE, lien: lireLien('--lien', FICHIER_ELEVE),
    exe: path.join(RACINE, 'installeur', `Labo Élève Setup ${version}.exe`), distant: 'Labo-Eleve-Setup.exe',
    dmg: path.join(RACINE, 'installeur', `Labo-Eleve-${version}-mac.dmg`), distantMac: 'Labo-Eleve-Mac.dmg',
  },
  prof: {
    nom: 'Labo Prof', qui: 'Tes autres PC', fichierLien: FICHIER_PROF, lien: lireLien('--lien-prof', FICHIER_PROF),
    exe: path.join(RACINE, 'installeur', 'prof', `Labo Prof Setup ${version}.exe`), distant: 'Labo-Prof-Setup.exe',
    dmg: path.join(RACINE, 'installeur', 'prof', `Labo-Prof-${version}-mac.dmg`), distantMac: 'Labo-Prof-Mac.dmg',
  },
};

async function publier(edition) {
  const c = CIBLES[edition];
  const a = analyserLien(c.lien);
  if (!a) throw new Error(`lien d'écriture du dossier ${c.nom} introuvable : mets-le dans ${c.fichierLien}`);
  if (!fs.existsSync(c.exe)) throw new Error(`installeur introuvable : ${c.exe} (construis-le d'abord)`);
  const auth = { Authorization: 'Basic ' + Buffer.from(`${a.jeton}:`).toString('base64'), 'X-Requested-With': 'XMLHttpRequest' };
  const url = (nom) => `${a.base}/public.php/webdav/${encodeURIComponent(nom)}`;
  const envoyer = async (nom, corps, type) => {
    const r = await fetch(url(nom), { method: 'PUT', headers: { ...auth, 'Content-Type': type }, body: corps });
    if (![200, 201, 204].includes(r.status)) throw new Error(`envoi de ${nom} refusé (${r.status})${r.status === 403 ? ' : ce lien n’a pas le droit d’écrire' : ''}`);
  };
  // installeur (toujours le même nom : remplacé, rien ne s'accumule) ; pas renvoyé s'il est déjà en ligne
  const envoyerInstalleur = async (local, nom) => {
    const fiche = { fichier: nom, sha256: empreinteFichier(local), taille: fs.statSync(local).size };
    const h = await fetch(url(nom), { method: 'HEAD', headers: auth }).catch(() => null);
    if (h && h.status === 200 && Number(h.headers.get('content-length') || 0) === fiche.taille) {
      console.log(`  … ${nom} déjà sur Nuage (${Math.round(fiche.taille / 1048576)} Mo, taille vérifiée)`);
      return fiche;
    }
    console.log(`  … envoi de ${nom} (${Math.round(fiche.taille / 1048576)} Mo)`);
    try { await envoyer(nom, fs.readFileSync(local), 'application/octet-stream'); } catch (e) {
      throw new Error(`${e.message}${e.cause ? ` (${e.cause.code || ''} ${e.cause.message || e.cause})` : ''}\n  Si Nuage coupe l'envoi : curl -T "${local}" -u <jeton du lien d’écriture>: -H "X-Requested-With: XMLHttpRequest" "${url(nom)}" puis relance ce script.`);
    }
    return fiche;
  };
  console.log(`${c.nom} ${version} :`);
  const info = { version, date: new Date().toISOString(), notes };
  info[edition] = await envoyerInstalleur(c.exe, c.distant);
  // version Mac (image disque construite par GitHub Actions, téléchargée dans installeur/) : publiée si elle existe
  if (fs.existsSync(c.dmg)) info[`${edition}-mac`] = await envoyerInstalleur(c.dmg, c.distantMac);
  else console.log(`  (pas de version Mac ${version} : seule la version Windows est publiée)`);
  // la fiche de version en dernier : la nouvelle version n'est visible qu'une fois le fichier complet en ligne
  const texte = JSON.stringify(info, null, 2);
  await envoyer('version.sig', signer(clePrivee(), texte) + '\n', 'text/plain');
  await envoyer('version.json', texte, 'application/json');
  const r = await fetch(url('version.json'), { headers: auth });
  const relue = r.status === 200 ? JSON.parse(await r.text()) : null;
  if (!relue || relue.version !== version) throw new Error('la fiche publiée ne se relit pas correctement');
  console.log(`✓ ${c.nom} ${version} publiée. ${c.qui} la verront à la prochaine ouverture (ou dans les 30 minutes).`);
}

(async () => {
  const editions = seulement ? [seulement] : ['eleve', ...(analyserLien(CIBLES.prof.lien) ? ['prof'] : [])];
  if (!seulement && editions.length === 1) console.log(`  (Labo Prof non publiée : pas de lien d'écriture dans ${FICHIER_PROF})`);
  for (const e of editions) await publier(e);
})().catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
