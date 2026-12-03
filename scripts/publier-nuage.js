// Publie la nouvelle version de Labo Élève dans le dossier Nuage des mises à jour.
// Les PC des élèves la voient (« Nouvelle version disponible → Installer ») grâce au lien EN LECTURE SEULE
// écrit dans mise-a-jour.json. Ce script, lui, utilise un AUTRE lien du même dossier, avec le droit d'écrire,
// gardé secret sur le PC du développeur : cles-signature/publication-nuage.txt (jamais dans l'application).
// Usage : npm run publier-nuage [-- --notes "Ce qui change"] [-- --lien <lien d'écriture>]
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
const FICHIER_LIEN = path.join(RACINE, 'cles-signature', 'publication-nuage.txt');
const lien = option('--lien') || (fs.existsSync(FICHIER_LIEN) ? fs.readFileSync(FICHIER_LIEN, 'utf8').trim() : '');
const a = analyserLien(lien);
if (!a) { console.error(`✗ Lien d'écriture du dossier des mises à jour introuvable : mets-le dans ${FICHIER_LIEN} (ou --lien …).`); process.exit(1); }

const source = path.join(RACINE, 'installeur', `Labo Élève Setup ${version}.exe`);
if (!fs.existsSync(source)) { console.error(`✗ Installeur introuvable : ${source} (construis-le d'abord).`); process.exit(1); }

const auth = { Authorization: 'Basic ' + Buffer.from(`${a.jeton}:`).toString('base64'), 'X-Requested-With': 'XMLHttpRequest' };
const url = (nom) => `${a.base}/public.php/webdav/${encodeURIComponent(nom)}`;
async function envoyer(nom, corps, type) {
  const r = await fetch(url(nom), { method: 'PUT', headers: { ...auth, 'Content-Type': type }, body: corps });
  if (![200, 201, 204].includes(r.status)) throw new Error(`envoi de ${nom} refusé (${r.status})${r.status === 403 ? ' : ce lien n’a pas le droit d’écrire' : ''}`);
}

(async () => {
  const NOM = 'Labo-Eleve-Setup.exe'; // toujours le même nom : le fichier est remplacé, rien ne s'accumule
  const info = { version, date: new Date().toISOString(), notes, eleve: { fichier: NOM, sha256: empreinteFichier(source), taille: fs.statSync(source).size } };
  // version Mac (image disque construite par GitHub Actions, téléchargée dans installeur/) : publiée si elle existe pour cette version
  const dmg = path.join(RACINE, 'installeur', `Labo-Eleve-${version}-mac.dmg`);
  if (fs.existsSync(dmg)) {
    info['eleve-mac'] = { fichier: 'Labo-Eleve-Mac.dmg', sha256: empreinteFichier(dmg), taille: fs.statSync(dmg).size };
    console.log(`… envoi de la version Mac (${Math.round(info['eleve-mac'].taille / 1048576)} Mo)`);
    await envoyer('Labo-Eleve-Mac.dmg', fs.readFileSync(dmg), 'application/octet-stream');
  } else console.log('  (pas de version Mac pour ' + version + ' dans installeur/ : seule la version Windows est publiée)');
  if (args.includes('--deja-envoye')) {
    // installeur déjà envoyé autrement (ex. curl -T, si Nuage coupe les gros envois) : on vérifie juste qu'il est complet
    const h = await fetch(url(NOM), { method: 'HEAD', headers: auth });
    const taille = Number(h.headers.get('content-length') || 0);
    if (h.status !== 200 || taille !== info.eleve.taille) throw new Error(`l'installeur sur Nuage n'est pas le bon (${h.status}, ${taille} octets au lieu de ${info.eleve.taille})`);
    console.log(`… installeur ${version} déjà sur Nuage (${Math.round(taille / 1048576)} Mo, taille vérifiée)`);
  } else {
    console.log(`… envoi de l'installeur ${version} (${Math.round(info.eleve.taille / 1048576)} Mo)`);
    await envoyer(NOM, fs.readFileSync(source), 'application/octet-stream');
  }
  // la fiche de version en dernier : les élèves ne voient la nouvelle version qu'une fois le fichier complet en ligne
  const texte = JSON.stringify(info, null, 2);
  await envoyer('version.sig', signer(clePrivee(), texte) + '\n', 'text/plain');
  await envoyer('version.json', texte, 'application/json');
  // vérification : on relit la fiche publiée
  const r = await fetch(url('version.json'), { headers: auth });
  const relue = r.status === 200 ? JSON.parse(await r.text()) : null;
  if (!relue || relue.version !== version) throw new Error('la fiche publiée ne se relit pas correctement');
  console.log(`✓ Version ${version} publiée sur Nuage. Les élèves la verront à la prochaine ouverture de Labo Élève (ou dans les 30 minutes).`);
})().catch((e) => { console.error('✗ ' + e.message + (e.cause ? ` (${e.cause.code || ''} ${e.cause.message || e.cause})` : '')); process.exit(1); });
