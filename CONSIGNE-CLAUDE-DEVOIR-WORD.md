# Consigne pour Claude : créer un devoir Word « exercice contextualisé » prêt pour Labo Prof / Labo Élève

> **À qui s’adresse ce fichier ?** À Claude (ou toute IA) qui doit produire, à partir d’un cours, d’un sujet ou d’une idée d’exercice, une **feuille d’exercice Word (.docx)** au format de l’enseignant. Le PDF de cette feuille est ensuite importé dans **Labo Prof** (évaluation « 📄 Exercice (PDF) » ou « 📝 Travail à rendre (PDF) ») : l’enseignant y trace **une zone par question** et **une zone de réponse**, où l’écriture de l’élève apparaît en 12 pt. La mise en page doit donc rendre ce tracé **facile et précis**.
>
> **Modèle de référence** : « Exercice contextualisé : Le coût de production » (1re MCV, Chapitre 2 — Fonction polynôme de degré 2). Reproduis fidèlement son style.

---

## 1. Ce que tu dois livrer

1. **Le fichier Word (.docx)** de l’exercice, au format décrit ci-dessous (si tu ne peux pas produire de .docx, donne un script `docx` pour Node.js qui le génère).
2. **Le corrigé dans un fichier Word séparé** (« Corrigé — ne pas distribuer ») : réponse attendue pour chaque question, **une étape par ligne**. Jamais dans le même fichier que l’énoncé : le PDF de l’énoncé est importé tel quel dans Labo et distribué aux élèves.
3. **La fiche « Labo Prof »** (dans ta réponse, en texte) : un tableau qui donne, pour chaque question, ce que l’enseignant choisira dans « 📐 Placer les questions » :

| Question | Type de réponse dans Labo | Zone de réponse à tracer | Compétence | Points | Correction (une étape par ligne) |
|---|---|---|---|---|---|
| Q1 | ✏️ Réponse rédigée | l’intérieur du cadre de réponse vide sous Q1 | S’approprier | 1 | a = 2 ; b = −20 ; c = 80 |
| Q7 | 📈 Tableau de variations (variations seules, 3 valeurs de x) | **exactement** les bords du tableau imprimé | Réaliser | 2 | … |

---

## 2. Mise en page générale (identique au modèle)

- **Page A4 portrait**, marges **1,27 cm** de chaque côté (étroites). Largeur utile ≈ 18,5 cm.
- Police du texte : **Calibri 10,5 pt** (police par défaut de Word) ; formules en **éditeur d’équations Word** (Cambria Math), jamais en image ni en texte bricolé (x² oui, « x^2 » non).
- **Une à deux pages maximum** par exercice (durée indicative 30 à 45 min).
- Interligne simple ; **espacement après paragraphe 2 pt** (pas les 8 pt par défaut de Word, qui décalent tout).
- **Rien de flottant** : pas de zone de texte, pas de forme dessinée, pas d’image « devant le texte », pas de WordArt. Tout est **dans le flux** (paragraphes et tableaux), sinon le PDF ne correspond plus à ce que l’enseignant voit et les zones se décalent.

### 2.1 En-tête (tableau 2 lignes, bordure bleu foncé)

| Nom Prénom : | Classe : 1ère MCV | **Exercice contextualisé : <titre>** |
|---|---|---|
| *Chapitre n — <chapitre>* (cellule fusionnée sur 2 colonnes) | | *Durée indicative : 35 min* |

- Largeurs : 1/4, 1/4, 1/2. Texte 10,5 pt, titre en gras.
- La case « Nom Prénom » doit laisser **assez de place** pour que l’élève écrive son nom (Labo permet aussi d’y mettre une zone « Réponse rédigée »).

### 2.2 Bandeau des compétences (tableau 5 colonnes égales, 2 lignes)

Ligne 1 : en-têtes **blancs sur fond de couleur** ; ligne 2 : les numéros des questions concernées (texte noir, centré).

| Compétence | Icône | Couleur (fond de l’en-tête et texte dans les questions) |
|---|---|---|
| S’approprier | 🔍 | bleu **#2E74B5** |
| Analyser Raisonner | 🔬 | vert **#639922** |
| Réaliser | 🏋️ | violet **#7B3F9E** |
| Valider | ✅ | orange **#C8892A** |
| Communiquer | 💬 | rouge **#B03020** |

**Vérifie la cohérence** : chaque question citée dans le bandeau existe, et chaque question apparaît dans **une seule** compétence (le modèle d’origine contenait deux « Q8 » et citait une « Q11 » inexistante : à éviter).

### 2.3 Situation et problématique

- **SITUATION :** (mot en gras, couleur bleu foncé #1F3864) puis le contexte professionnel en 2 à 4 lignes : métier de la filière, unités précisées (« en milliers d’euros », « en centaines d’unités »).
- La fonction ou les données clés **centrées, en gras, en rouge foncé #B03020**, en équation Word, taille 13 pt (ex. *C(x) = 2x² − 20x + 80*), avec l’intervalle d’étude.
- **Problématique :** en gras italique bleu foncé, **une question ouverte** à laquelle la dernière question répond.

---

## 3. Les questions : une règle simple, une question = un bloc

Chaque question suit **exactement** ce modèle :

```
Q3. Proposer une méthode permettant de répondre à la problématique.          🔬 Analyser
┌──────────────────────────────────────────────────────────────────────────┐
│                                                                          │  ← cadre de réponse VIDE
│                                                                          │    (pas de pointillés)
└──────────────────────────────────────────────────────────────────────────┘
```

- **Ligne de la question** : « **Qn.** » + **verbe d’action en gras**, tous deux dans la couleur de la compétence ; le reste en noir ; à droite, l’**icône + le nom de la compétence en italique de la même couleur**, alignés par une **tabulation droite à 18,45 cm** (position 10460 en unités Word) — jamais avec des espaces.
- Verbes d’action selon la compétence : *Identifier, Relever, Calculer (lecture directe), Repérer* (S’approprier) ; *Proposer, Justifier, Interpréter, Expliquer* (Analyser) ; *Calculer, Représenter, Compléter, Tracer, Chercher* (Réaliser) ; *Vérifier, Dresser, Contrôler, Comparer* (Valider) ; *Répondre, Rédiger, Conclure, Présenter* (Communiquer).
- **Numérotation continue et unique** : Q1, Q2, Q3… sans doublon ni saut. Les sous-questions s’écrivent Q4a, Q4b (chacune avec son propre espace de réponse).
- **Ordre de lecture** = ordre des numéros, de haut en bas (Labo numérote les zones dans l’ordre de la feuille).
- **Garde la question et son espace de réponse sur la même page** (« Paragraphes solidaires » / *keep with next* sur la ligne de la question ; « Lignes solidaires » sur le tableau).
- Laisse **un petit espace (environ 3 mm)** entre la fin de l’espace de réponse d’une question et la question suivante : l’enseignant doit pouvoir tracer un rectangle par question **sans chevauchement**.

---

## 4. Les espaces de réponse : adapte-les au type de réponse dans Labo

L’écriture de l’élève s’affiche dans Labo **en 12 pt**. Un espace trop petit oblige l’application à rétrécir le texte ; un espace bien dimensionné donne un rendu « comme sur papier ».

| Ce que l’élève doit produire | Dans le Word | Type à choisir dans Labo Prof |
|---|---|---|
| **Phrase, justification, calcul** | **Cadre de réponse vide** sur toute la largeur (voir 4.1) | ✏️ Réponse rédigée |
| **Tableau de valeurs** | Tableau imprimé (bordures fines) avec les en-têtes déjà remplis | 🔢 Tableau de valeurs (« le tableau est déjà imprimé ») |
| **Tableau de variations** | Tableau imprimé 2 lignes : *x* et *f(x)* | 📈 Tableau de variations (variations seules) |
| **Signe de la dérivée + variations** | Tableau imprimé 3 lignes : *x*, *f′(x)*, *f(x)* | 📈 Tableau de variations (signe de la dérivée + variations) |
| **Tableau de signes** | Tableau imprimé 2 lignes : *x* et *Signe de f(x)* | 📈 Tableau de variations (tableau de signes seul) |
| **Arbre de probabilités** | Arbre dessiné **en tableau ou en image dans le flux**, avec les cases vides des événements et probabilités | 🌳 Arbre de probabilités |
| **Courbe, graphique, capture calculatrice / GeoGebra** | **Un cadre vide** (tableau 1 cellule, bordure fine grise, hauteur 5 à 7 cm) avec en petit « Colle ici la capture de ta courbe » | 🖼️ Image / capture d’écran |
| **Action sans trace écrite** (ex. « Représenter à la calculatrice ») | Ne la laisse pas sans espace : soit **fusionne-la** avec la question suivante, soit donne-lui un **cadre image** (ligne ci-dessus) | 🖼️ Image, ou rien |

### 4.1 Cadres de réponse vides (réponse rédigée) — **pas de lignes pointillées**

Dans Labo, l’écriture de l’élève s’affiche **par-dessus le PDF** : des pointillés imprimés passeraient sous son texte et rendraient la copie brouillonne. On utilise donc un **cadre vide** :

- Le cadre est un **tableau d’une seule cellule**, pleine largeur, **bordure fine gris clair** (½ pt, #BFBFBF), **sans trame de fond**, **vide** (aucun pointillé, aucun texte).
- Il **ne flotte pas** : c’est un tableau dans le flux du texte, pas une « zone de texte » Word (une zone de texte flottante se décale dans le PDF et ne s’aligne plus avec les zones tracées dans Labo).
- **Hauteur fixe** (« exactement »), **calculée à partir de la réponse de l’élève, pas de la réponse du professeur** :
  1. Rédige d’abord la réponse **comme un élève de lycée professionnel la poserait** : formule écrite en entier, valeurs remplacées, opération posée, une étape par ligne, résultat avec l’unité, phrase de conclusion si elle est demandée. Le corrigé du professeur est souvent plus court : ne t’en sers pas pour mesurer.
  2. Compte les lignes de cette réponse d’élève, **ajoute 2 lignes de marge** (ratures, écriture plus grosse, opération posée en colonne), puis multiplie par **0,8 cm**.
  3. Ne descends jamais sous les **minimums** ci-dessous. Dans le doute, **prends plus grand** : un cadre trop grand ne gêne pas, un cadre trop petit oblige l’élève à écrire en tout petit ou à déborder.

| Réponse attendue | Hauteur minimale du cadre |
|---|---|
| Relevé simple (une valeur, un mot) | 1,5 cm |
| Phrase ou petite justification | 2,5 cm |
| Justification argumentée | 3,5 cm |
| Calcul court (une formule appliquée, 2-3 lignes) | 3,5 cm |
| **Calcul en plusieurs étapes** (ex. coordonnées du sommet, résolution d’équation, opération posée) | **5 à 6 cm** |
| Réponse à la problématique (Communiquer) | 3,5 cm |

- Si le professeur indique une taille dans sa demande (ex. « Q3 : grand cadre », « Q2 : 6 cm »), **sa consigne passe avant** ce calcul.
- Si les cadres agrandis font passer le devoir à une page de plus, c’est acceptable : **ne réduis pas un cadre de calcul pour gagner de la place**. Raccourcis plutôt la situation ou regroupe deux relevés simples.

- Le cadre suit immédiatement la ligne de la question (espacement 2 pt), et un espace d’environ 3 mm le sépare de la question suivante.
- Sur papier, le cadre reste parfaitement utilisable pour écrire à la main.
- Dans Labo Prof, la **zone de réponse** se trace **exactement sur les bords intérieurs du cadre** : c’est simple et précis.

### 4.2 Tableaux imprimés (valeurs, variations, signes)

C’est l’élément le plus important pour Labo : l’enseignant cale la réponse sur les traits du tableau (« traits rouges » sur les séparations, « traits orange » sur les valeurs de *x*).

- **Pleine largeur**, bordures **fines et noires** (½ pt) sur tout le tableau — pas de bordure manquante, pas de trame dans les cases à remplir.
- **Colonne des titres à gauche** : environ **18 %** de la largeur, titres centrés en italique (*x*, *f(x)*, *f′(x)*, *Signe de f(x)*) — utilise **la même lettre que la fonction de l’énoncé** (si la fonction s’appelle *C*, écris *C(x)*, pas *f(x)*).
- **Ligne des *x*** : hauteur **0,6 cm** ; valeurs déjà connues écrites (ex. 0 et 10), valeur à trouver laissée en « *x*ₛ = …… » à sa place.
- **Lignes à compléter** : hauteur **fixe** (« exactement ») — **1 cm** pour une ligne de signes, **1,6 à 2 cm** pour une ligne de variations (il faut la place des flèches et des valeurs en haut et en bas).
- **Tableau de variations / signes** : une seule cellule par ligne à droite de la colonne des titres (cellules fusionnées), **pas de colonnes intermédiaires** dans les lignes à compléter (Labo place lui-même les valeurs et flèches) ; pour la ligne des *x*, des colonnes séparées sont acceptées.
- **Tableau de valeurs** : colonnes de largeur **égale** ; 1re ligne *x* avec les valeurs données ; 2e ligne vide (hauteur 0,8 cm).
- Si une justification est demandée après le tableau, ajoute **un cadre de réponse vide de 2 cm sous le tableau** (dans le même bloc de question).

---

## 5. Contenu pédagogique

- **Contexte professionnel réaliste** de la filière (MCV : vente, coûts, marges, stocks ; MELEC : puissances, intensités, tarifs ; etc.) ; nombres réalistes et calculables à la main ou à la calculatrice.
- **Progression** : S’approprier (1–2 questions) → Analyser (1–2) → Réaliser (3–4) → Valider (1) → Communiquer (1, la dernière, qui répond à la problématique).
- **10 questions environ** pour 35 min.
- Utilise la calculatrice / GeoGebra pour au moins une question (Labo permet de les ouvrir à côté et de faire une capture).
- Vérifie **toutes** les valeurs du corrigé (calculs exacts, arrondis indiqués, cohérence avec le contexte).
- Si un **graphique** est utile dans l’énoncé (courbe à lire), génère-le en image PNG **insérée dans le flux** (« aligné sur le texte »), largeur ≤ 12 cm, axes gradués et légendés.

---

## 6. Vérifications avant de livrer (liste à cocher)

- [ ] Une ou deux pages A4, marges 1,27 cm, rien de flottant.
- [ ] En-tête, bandeau des compétences, situation, fonction centrée en rouge, problématique.
- [ ] Numérotation Q1…Qn **continue, sans doublon**, identique dans le bandeau.
- [ ] Chaque question : verbe en couleur, compétence alignée à droite par tabulation.
- [ ] **Chaque question a son propre espace de réponse**, adapté au type (cadre vide, tableau imprimé, cadre image).
- [ ] Cadres de réponse **vides** (aucun pointillé), bordure fine gris clair, hauteur fixe **calculée sur la réponse d’un élève + 2 lignes** (minimums du 4.1 respectés, calculs en plusieurs étapes ≥ 5 cm), dans le flux du texte.
- [ ] Tableaux : pleine largeur, bordures complètes, colonne des titres ≈ 18 %, hauteurs fixes, lettre de la fonction cohérente.
- [ ] Aucune question coupée par un changement de page.
- [ ] Corrigé complet, une étape par ligne, et fiche « Labo Prof » (type, zone, compétence, points).

---

## 7. Exemple de demande à faire à Claude

> « Avec la consigne CONSIGNE-CLAUDE-DEVOIR-WORD.md, crée un exercice contextualisé pour la 1re MCV sur la fonction polynôme de degré 2, contexte : **le bénéfice d’une boutique de vélos**, B(x) = −x² + 14x − 24 sur [0 ; 12]. 10 questions, avec un tableau de variations, un tableau de signes et une question avec capture GeoGebra. Donne le .docx, le corrigé et la fiche Labo Prof. »

Ensuite : enregistrer le Word **en PDF** (Fichier › Exporter › PDF), l’importer dans Labo Prof, puis **📐 Placer les questions** en suivant la fiche Labo Prof.
