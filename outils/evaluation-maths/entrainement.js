// Entraînement de l'élève (hors évaluation) :
//   - séries de questions de la banque de l'enseignant (un chapitre › Cours, ou un automatisme), corrigées tout de suite
//     avec l'explication ; les nombres changent à chaque série ;
//   - modules d'exercices (fiche PDF + correction de l'enseignant), dans exercice.js.
// Seul ce que l'enseignant a ouvert pour la classe est proposé. Le résumé (séries faites, réussite) est envoyé à l'enseignant.
(function () {
  const api = window.parent && window.parent.labo && window.parent.labo.evaluations;
  const app = document.getElementById('app');
  const EQ = window.Equations, M = window.CalculatriceMoteur, TQ = window.TypesQuestions;
  const petit = (x) => !!(TQ && TQ.gere(x.type)); // vrai/faux, relier, ordre… (types-questions.js)
  const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tm = (t) => (EQ && EQ.texteAvecMaths ? EQ.texteAvecMaths(t) : echapper(t));
  const maths = (t) => { try { return EQ && String(t || '').trim() ? EQ.rendre(String(t)) : echapper(t); } catch { return echapper(t); } };
  const etapesHtml = (t) => (EQ && EQ.etapesHtml ? EQ.etapesHtml(t) : echapper(t));
  const LETTRES = 'ABCDEFGH';
  const pc = (j, t) => (t ? Math.round((100 * j) / t) : null);
  function ecran(ic, titre, texte) { app.innerHTML = `<div class="centre"><div class="ic">${ic}</div><h1>${echapper(titre)}</h1><p>${texte}</p></div>`; }
  const images = new Map();
  async function chargerImages(racine) {
    for (const img of racine.querySelectorAll('img[data-image]')) {
      const n = img.dataset.image;
      if (!images.has(n)) { const r = await api.entrImage(n); images.set(n, r.ok ? r.url : ''); }
      img.src = images.get(n);
    }
  }

  // ---------- Accueil : « Je souhaite me tester » ----------
  // Trois entrées : petits exercices (modules), automatismes (l'élève coche ceux qu'il veut), leçon (QCM de cours).
  // « 📚 Revoir le cours » ouvre, à côté, les documents des thèmes de la classe (côte à côte de Labo Élève).
  const coursACote = () => window.parent && typeof window.parent.ouvrirCoursACote === 'function';
  const boutonCours = (id = 'voir-cours') => (coursACote() ? `<button class="btn" id="${id}" title="Ouvre à côté les documents de cours de tes thèmes">📚 Revoir le cours</button>` : '');
  const brancherCours = (id = 'voir-cours') => document.getElementById(id)?.addEventListener('click', () => window.parent.ouvrirCoursACote());
  let contenu = null;
  const badgeDe = (sv, cle) => { const x = sv.series[cle]; if (!x || !x.questions) return ''; const p = pc(x.justes, x.questions); return `<span class="entr-badge ${p >= 70 ? 'ok' : p >= 40 ? 'moyen' : 'ko'}">${p} % · ${x.faites} série${x.faites > 1 ? 's' : ''}</span>`; };
  const enTete = (titre, retour) => `<div class="entete"><h1>${titre}</h1><span class="note">Ça ne compte pas dans tes notes : entraîne-toi autant que tu veux !</span>${retour ? '<button class="btn" id="retour-menu">← Retour</button>' : ''}${boutonCours()}</div>`;
  const brancherEntete = (versOu = accueil) => { document.getElementById('retour-menu')?.addEventListener('click', () => versOu()); brancherCours(); };

  // Écran où revient l'élève après une série (accueil, niveaux d'un chapitre, choix des automatismes…).
  let retour = () => accueil();
  const suiviDe = () => (contenu && contenu.suivi) || { series: {}, modules: {} };
  // Réussite cumulée sur plusieurs clés (ex. tous les automatismes d'un chapitre).
  const reussite = (cles) => { const sv = suiviDe(); let q = 0, j = 0; for (const k of cles) { const x = sv.series[k]; if (x) { q += x.questions; j += x.justes; } } return q ? pc(j, q) : null; };
  const pastille = (p) => (p === null ? '' : `<span class="entr-badge ${p >= 70 ? 'ok' : p >= 40 ? 'moyen' : 'ko'}">${p} %</span>`);
  const nomCourt = (c) => String(c).replace(/^\s*chapitre\s*[\d.]+\s*[:\-–]\s*/i, '');
  const numero = (c) => { const m = /^\s*chapitre\s*([\d.]+)/i.exec(c); return m ? m[1] : '📁'; };

  // ---------- Accueil : « Je me teste » = les dossiers de l'enseignant, et la rubrique Automatismes ----------
  const cleA = (a) => a.chapitre + ' › ' + a.notion;
  const clesDossier = (d) => [...d.lecon.map((ch) => ch + ' › cours'), ...d.automatismes.map(cleA)];
  async function accueil() {
    if (!api || !api.entrContenu) return ecran('⚠️', 'Entraînement', 'Ouvre cet outil depuis Labo Élève.');
    const r = await api.entrContenu();
    if (!r.ok) return ecran('⚠️', 'Entraînement', echapper(r.message));
    if (!r.dossiers.length && !r.rubrique.length) return ecran('🏋️', 'Entraînement', 'Ton professeur n’a encore rien ouvert à l’entraînement pour ta classe.');
    contenu = r; retour = () => accueil();
    app.innerHTML = '<div class="principal-zone" style="height:100vh">' + enTete('🏋️ S’entraîner', false)
      + '<div class="question"><h2 class="entr-titre-menu">Je me teste</h2>'
      + (r.dossiers.length ? '<p class="entr-consigne">Choisis un dossier : tu progresses niveau par niveau, de la leçon jusqu’à la préparation au CCF.</p><div class="entr-chapitres">' + r.dossiers.map((d, i) => {
          const parties = [d.cours && '📖 leçon', d.automatismes.length && '⚙️ ' + d.automatismes.length + ' automatisme' + (d.automatismes.length > 1 ? 's' : ''), d.exercices.length && '🧩 ' + d.exercices.length + ' exercice' + (d.exercices.length > 1 ? 's' : ''), d.ccf.length && '🎓 CCF'].filter(Boolean);
          return '<button class="entr-chapitre" data-dossier="' + i + '"><span class="entr-chapitre-num">' + echapper(numero(d.nom)) + '</span><b>' + echapper(nomCourt(d.nom)) + '</b><span class="entr-chapitre-parties">' + parties.join(' · ') + '</span>' + pastille(reussite(clesDossier(d))) + '</button>'; }).join('') + '</div>' : '')
      + (r.rubrique.length ? '<button class="entr-bouton-autos" id="tous-autos"><span class="entr-menu-ic">⚙️</span><span><b>Automatismes</b><small>Choisis des automatismes et mélange-les dans une série</small></span><span class="entr-fleche">›</span></button>' : '')
      + '</div></div>';
    brancherEntete();
    app.querySelectorAll('[data-dossier]').forEach((b) => b.addEventListener('click', () => niveaux(r.dossiers[+b.dataset.dossier])));
    document.getElementById('tous-autos')?.addEventListener('click', () => menuAutomatismes(r.rubrique, null));
  }

  // ---------- Un dossier : 4 niveaux, de la leçon (en bas) à la préparation au CCF (en haut) ----------
  function niveaux(d) {
    retour = () => niveaux(d);
    const sv = suiviDe(), faits = (ids) => ids.filter((id) => (sv.modules || {})[id]).length;
    const nb = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
    const detailMods = (ids, mot) => (ids.length ? nb(ids.length, mot) + (faits(ids) ? ' · ' + faits(ids) + ' fait' + (faits(ids) > 1 ? 's' : '') : '') : 'Bientôt disponible');
    const NIV = [
      { n: 1, id: 'lecon', ic: '📖', titre: 'Leçon', texte: 'Un QCM sur le cours', actif: !!d.cours, detail: d.cours ? nb(d.cours, 'question') : 'Pas encore de leçon', p: reussite(d.lecon.map((ch) => ch + ' › cours')) },
      { n: 2, id: 'autos', ic: '⚙️', titre: 'Automatismes liés', texte: 'Les automatismes de ce dossier', actif: d.automatismes.length > 0, detail: d.automatismes.length ? nb(d.automatismes.length, 'automatisme') : 'Pas encore d’automatisme', p: reussite(d.automatismes.map(cleA)) },
      { n: 3, id: 'exercices', ic: '🧩', titre: 'Petits exercices', texte: 'Environ 5 minutes, par capacité du programme', actif: d.exercices.length > 0, detail: detailMods(d.exercices, 'exercice'), p: null },
      { n: 4, id: 'ccf', ic: '🎓', titre: 'Je me prépare au CCF', texte: 'Des exercices type CCF', actif: d.ccf.length > 0, detail: detailMods(d.ccf, 'sujet'), p: null },
    ];
    app.innerHTML = '<div class="principal-zone" style="height:100vh">' + enTete('📁 ' + echapper(d.nom), true)
      + '<div class="question"><p class="entr-consigne">Commence par le niveau 1, puis monte quand tu te sens prêt(e).</p><div class="entr-escalier">'
      + NIV.slice().reverse().map((x) => '<div class="entr-marche" style="--n:' + x.n + '"><span class="entr-niveau">Niveau ' + x.n + '</span>'
        + '<button class="entr-menu-carte ' + x.id + '" data-niveau="' + x.id + '" ' + (x.actif ? '' : 'disabled') + '><span class="entr-menu-ic">' + x.ic + '</span>'
        + '<span class="entr-marche-txt"><b>' + x.titre + '</b><span class="entr-menu-texte">' + x.texte + '</span><span class="entr-menu-detail">' + x.detail + '</span></span>' + pastille(x.p) + '</button></div>').join('')
      + '</div></div></div>';
    brancherEntete(accueil);
    const ici = () => niveaux(d);
    app.querySelectorAll('[data-niveau]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.niveau === 'lecon') serie({ partie: 'cours', chapitres: d.lecon, chapitre: d.lecon.length === 1 ? d.lecon[0] : '', titre: d.nom, notion: '' });
      else if (b.dataset.niveau === 'autos') menuAutomatismes(d.automatismes, ici);
      else if (b.dataset.niveau === 'exercices') menuExercices(d.exercices, '🧩 Petits exercices', ici);
      else if (b.dataset.niveau === 'ccf') menuExercices(d.ccf, '🎓 Je me prépare au CCF', ici);
    }));
  }

  // 🧩 Petits exercices / 🎓 CCF : des modules d'exercices ouverts par le professeur.
  function menuExercices(ids, titre, precedent) {
    const sv = suiviDe(), mods = ids.map((id) => contenu.modules.find((m) => m.id === id)).filter(Boolean);
    app.innerHTML = '<div class="principal-zone" style="height:100vh">' + enTete(titre, true) + '<div class="question"><div class="entr-cartes">'
      + mods.map((m) => { const fait = (sv.modules || {})[m.id];
        return '<button class="entr-carte module" data-module="' + echapper(m.id) + '"><b>🧩 ' + echapper(m.titre) + '</b><span>' + (m.notions.map(echapper).join(' · ') || 'exercices') + ' · ' + m.questions + ' question' + (m.questions > 1 ? 's' : '') + '</span>' + (fait ? '<span class="entr-badge ' + (fait.faux ? 'moyen' : 'ok') + '">fait · ✔ ' + fait.juste + '/' + fait.total + '</span>' : '') + '</button>'; }).join('')
      + '</div></div></div>';
    brancherEntete(precedent);
    app.querySelectorAll('[data-module]').forEach((b) => b.addEventListener('click', async () => {
      const ex = window.EvalExercice || await new Promise((ok) => window.addEventListener('exercice-pret', () => ok(window.EvalExercice), { once: true }));
      ex.module(b.dataset.module, () => menuExercices(ids, titre, precedent));
    }));
  }

  // ⚙️ Automatismes : l'élève coche ceux qu'il veut travailler (ceux d'un dossier, ou ceux de la rubrique).
  let cochesAutos = null;
  function menuAutomatismes(liste, precedent = null) {
    const sv = suiviDe(), dossier = !!precedent;
    precedent = precedent || (() => accueil());
    retour = () => menuAutomatismes(liste, dossier ? precedent : null);
    const chapitres = [...new Set(liste.map((a) => a.chapitre))].sort((x, y) => x.localeCompare(y, 'fr', { numeric: true }));
    if (!cochesAutos) cochesAutos = new Set();
    // Depuis un dossier : tous ses automatismes cochés au départ.
    if (dossier && !liste.some((a) => cochesAutos.has(cleA(a)))) liste.forEach((a) => cochesAutos.add(cleA(a)));
    app.innerHTML = '<div class="principal-zone" style="height:100vh">' + enTete(dossier ? '⚙️ Automatismes liés' : '⚙️ Automatismes', true) + '<div class="question">'
      + '<p class="entr-consigne">Coche les automatismes que tu veux travailler, puis lance ta série de 10 questions. Les nombres changent à chaque série.</p>'
      + chapitres.map((ch) => '<div class="entr-chap"><h2>📁 ' + echapper(ch) + ' <button class="lien-petit" data-tout="' + echapper(ch) + '">tout cocher</button></h2><div class="entr-cartes">'
        + liste.filter((a) => a.chapitre === ch).map((a) => { const k = cleA(a); return '<label class="entr-carte auto entr-coche ' + (cochesAutos.has(k) ? 'cochee' : '') + '"><input type="checkbox" data-cle="' + echapper(k) + '" data-chap="' + echapper(ch) + '" data-notion="' + echapper(a.notion) + '" ' + (cochesAutos.has(k) ? 'checked' : '') + '>'
          + '<b>⚙️ ' + echapper(a.notion) + '</b><span>' + a.n + ' question' + (a.n > 1 ? 's' : '') + '</span>' + badgeDe(sv, k) + '</label>'; }).join('')
        + '</div></div>').join('')
      + '<div class="entr-lancer"><span id="nb-coches"></span><button class="btn principal grand" id="lancer" disabled>▶ Lancer ma série</button></div></div></div>';
    brancherEntete(precedent);
    const cases = [...app.querySelectorAll('input[data-cle]')];
    const maj = () => {
      cases.forEach((x) => x.closest('label').classList.toggle('cochee', x.checked));
      for (const x of cases) { if (x.checked) cochesAutos.add(x.dataset.cle); else cochesAutos.delete(x.dataset.cle); }
      const n = cases.filter((x) => x.checked).length;
      document.getElementById('nb-coches').textContent = n ? n + ' automatisme' + (n > 1 ? 's' : '') + ' choisi' + (n > 1 ? 's' : '') : 'Coche au moins un automatisme.';
      document.getElementById('lancer').disabled = !n;
    };
    cases.forEach((x) => x.addEventListener('change', maj));
    app.querySelectorAll('[data-tout]').forEach((b) => b.addEventListener('click', () => {
      const du = cases.filter((x) => x.dataset.chap === b.dataset.tout), tous = du.every((x) => x.checked);
      du.forEach((x) => { x.checked = !tous; }); maj();
    }));
    document.getElementById('lancer').addEventListener('click', () => {
      const choix = cases.filter((x) => x.checked).map((x) => ({ chapitre: x.dataset.chap, notion: x.dataset.notion }));
      serie(choix.length === 1 ? { ...choix[0], partie: 'automatisme' } : { partie: 'automatisme', choix });
    });
    maj();
  }

  // ---------- Une série de questions, corrigées tout de suite ----------
  async function serie(choix, questionsImposees = null) {
    let questions = questionsImposees;
    if (!questions) {
      ecran('⏳', 'Entraînement', 'Préparation de ta série…');
      const r = await api.entrSerie({ ...choix, nombre: 10 });
      if (!r.ok) return ecran('⚠️', 'Entraînement', echapper(r.message));
      questions = r.questions;
    }
    const titre = choix.partie === 'cours' ? `📖 ${choix.titre || choix.chapitre} — Leçon` : choix.choix ? `⚙️ ${choix.choix.length} automatismes` : `⚙️ ${choix.notion}`;
    // Résultat noté par automatisme (une série peut en mélanger plusieurs).
    const cleDe = (x) => (choix.partie === 'cours' ? `${x.chapitre || choix.chapitre} › cours` : `${x.chapitre || choix.chapitre} › ${x.notion || choix.notion}`);
    const resultats = []; let n = 0;
    const afficher = () => {
      const x = questions[n];
      app.innerHTML = `<div class="ev"><div class="entete"><h1>${echapper(titre)}</h1><span class="note">Question ${n + 1} / ${questions.length} · ✔ ${resultats.filter(Boolean).length}</span>${choix.choix ? `<span class="note">⚙️ ${echapper(x.notion || '')}</span>` : ''}${boutonCours('cours-q')}<button class="btn" id="quitter">← Arrêter</button></div>
        <div class="zone-question"><div class="carte ${x.type}">
          <div class="enonce">${tm(x.enonce)}</div>
          ${x.image ? `<img class="illus" data-image="${echapper(x.image)}" alt="Illustration">` : ''}
          ${petit(x) ? `<div id="zone-tq">${TQ.html(x)}</div>` : x.type === 'qcm'
            ? `<div class="tuiles">${x.choix.map((c, i) => { const im = x.choixImages && x.choixImages[i]; const t = im && /^image [A-H]$/.test(c) ? '' : c;
              return `<button class="tuile ${im ? 'avec-image' : ''}" data-choix="${i}"><span class="lettre">${LETTRES[i]}</span>${im ? `<img class="tuile-img" data-image="${echapper(im)}" alt="">` : ''}${t ? `<span>${tm(t)}</span>` : ''}</button>`; }).join('')}</div>
               <p class="aide">${x.multiple ? 'Plusieurs réponses sont justes : clique sur toutes les bonnes.' : 'Une seule réponse est juste.'}</p>`
            : `<div class="reponse-calc"><input id="rep" class="champ-maths" type="text" autocomplete="off" spellcheck="false" placeholder="ex. 12,5 ou 3/4">${x.unite ? `<b>${echapper(x.unite)}</b>` : ''}</div><div class="apercu-maths" id="rep-apercu"></div>
               <details class="ex-calc"><summary>🧮 Calculatrice</summary><div class="calc" style="max-width:420px"><div class="ecran"><input id="saisie" type="text" autocomplete="off" spellcheck="false" placeholder="Tape un calcul, puis Entrée"><div id="resultat"></div></div><div class="touches" id="touches">${M ? M.TOUCHES : ''}</div></div></details>`}
          <div class="zone-valider"><span class="aide" id="aide-v">Réponds, puis vérifie.</span><button class="btn principal grand" id="verifier" disabled>✔ Vérifier</button></div>
          <div id="retour"></div>
        </div></div></div>`;
      chargerImages(app);
      brancherCours('cours-q');
      let rep = petit(x) ? undefined : x.type === 'qcm' && x.multiple ? [] : '';
      const pret = () => { document.getElementById('verifier').disabled = petit(x) ? !TQ.complet(x, rep) : Array.isArray(rep) ? !rep.length : String(rep).trim() === ''; };
      const zoneTq = document.getElementById('zone-tq');
      if (zoneTq) {
        TQ.brancher(zoneTq, x, rep, (r) => { rep = r; pret(); });
        zoneTq.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input') && !document.getElementById('verifier').disabled) document.getElementById('verifier').click(); });
        zoneTq.querySelector('input')?.focus();
      }
      app.querySelectorAll('[data-choix]').forEach((b) => b.addEventListener('click', () => {
        if (b.disabled) return;
        const i = +b.dataset.choix;
        if (x.multiple) rep = rep.includes(i) ? rep.filter((k) => k !== i) : [...rep, i].sort(); else rep = i;
        app.querySelectorAll('[data-choix]').forEach((t) => t.classList.toggle('choisie', x.multiple ? rep.includes(+t.dataset.choix) : +t.dataset.choix === rep));
        pret();
      }));
      const champ = document.getElementById('rep');
      if (champ) {
        champ.addEventListener('input', () => { rep = champ.value.trim(); document.getElementById('rep-apercu').innerHTML = /[\/^√]/.test(champ.value) ? maths(champ.value) : ''; pret(); });
        champ.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !document.getElementById('verifier').disabled) document.getElementById('verifier').click(); });
        champ.focus();
        const calc = document.getElementById('saisie'), res = document.getElementById('resultat');
        const calculer = () => { try { res.textContent = '= ' + M.formater(M.evaluer(calc.value, { degres: true })); res.className = ''; } catch (e) { res.textContent = e.message; res.className = 'erreur'; } };
        calc.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); calculer(); } });
        document.getElementById('touches').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
        document.getElementById('touches').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i) calc.value += b.dataset.i; else if (b.dataset.a === 'egal') calculer(); else if (b.dataset.a === 'tout') { calc.value = ''; res.textContent = ''; } else if (b.dataset.a === 'retour') calc.value = calc.value.slice(0, -1); calc.focus(); });
      }
      document.getElementById('quitter').addEventListener('click', () => (resultats.length ? fin() : retour()));
      document.getElementById('verifier').addEventListener('click', async () => {
        const v = await api.entrVerifier(x, rep);
        if (!v.ok) return;
        resultats[n] = v.juste;
        if (zoneTq) TQ.corriger(zoneTq, x, v.detail);
        app.querySelectorAll('[data-choix]').forEach((t) => { const i = +t.dataset.choix; t.disabled = true; if (x.justes && x.justes.includes(i)) t.classList.add('bonne-rep'); else if (t.classList.contains('choisie')) t.classList.add('mauvaise-rep'); });
        if (champ) champ.disabled = true;
        document.querySelector('.zone-valider').style.display = 'none';
        const der = n === questions.length - 1;
        document.getElementById('retour').innerHTML = `<div class="entr-retour ${v.juste ? 'juste' : 'faux'}">
          <div class="entr-verdict">${v.juste ? '✔ Bravo, c’est juste !' : '✘ Ce n’est pas ça.'}</div>
          ${v.juste ? '' : `<div>Bonne réponse : <b class="bonne">${tm(v.attendu)}</b></div>`}
          ${x.explication ? `<details ${v.juste ? '' : 'open'}><summary>💡 Explication</summary><div class="explication">${etapesHtml(x.explication)}</div></details>` : ''}
          <div class="rangee-conf" style="margin-top:12px"><span></span><button class="btn principal grand" id="suivante">${der ? 'Voir mon résultat' : 'Question suivante →'}</button></div></div>`;
        document.getElementById('suivante').addEventListener('click', () => { if (der) fin(); else { n++; afficher(); } });
        document.getElementById('suivante').focus();
      });
    };
    const fin = async () => {
      const faites = resultats.filter((x) => x !== undefined), justes = faites.filter(Boolean).length;
      const parCle = {};
      questions.forEach((q, i) => { if (resultats[i] === undefined) return; const k = cleDe(q); const v = (parCle[k] = parCle[k] || { cle: k, questions: 0, justes: 0 }); v.questions++; if (resultats[i]) v.justes++; });
      if (faites.length) await api.entrProgres({ series: Object.values(parCle) });
      const ratees = questions.filter((_q, i) => resultats[i] === false);
      const p = pc(justes, faites.length);
      app.innerHTML = `<div class="centre"><div class="ic">${p >= 80 ? '🏆' : p >= 50 ? '👍' : '💪'}</div><h1>${justes} / ${faites.length}</h1>
        <p>${p >= 80 ? 'Excellent ! Tu es prêt(e).' : p >= 50 ? 'C’est bien parti : refais une série pour progresser.' : 'Continue à t’entraîner : relis les explications, puis recommence.'}</p>
        <div class="rangee-conf" style="justify-content:center;gap:10px">
          ${ratees.length ? '<button class="btn" id="ratees">🔁 Refaire les questions ratées</button>' : ''}
          <button class="btn principal grand" id="nouvelle">🎲 Nouvelle série</button>${boutonCours()}<button class="btn" id="accueil">← Retour</button></div>
        ${p < 80 && coursACote() ? '<p class="entr-conseil">💡 Pour progresser : <b>📚 Revoir le cours</b> l’ouvre à côté, puis refais une série.</p>' : ''}</div>`;
      brancherCours();
      document.getElementById('nouvelle').addEventListener('click', () => serie(choix));
      document.getElementById('accueil').addEventListener('click', () => retour());
      document.getElementById('ratees')?.addEventListener('click', () => serie(choix, ratees));
    };
    afficher();
  }

  window.Entrainement = { accueil, serie };
})();
