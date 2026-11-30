<p align="center">
  <img src="docs/img/pals-cast.jpg" alt="Pals Shorts — les habitants tout ronds de Dans cette ville" width="100%">
</p>

# Pals Shorts — *Dans cette ville*

### Une idée en une phrase → un short vertical 9:16 avec des petits personnages tout ronds.

Ce skill pour agent IA écrit l'histoire « Dans cette ville, à chaque fois que… », construit la ville, anime des **avatars ronds façon party-game de console** (grosse tête douce, visage dessiné, yeux qui clignent, bouche synchronisée sur la voix), ajoute les sous-titres mot par mot, la voix, la musique et les bruitages, puis exporte le MP4.

**Pas de Blender, pas de moteur de jeu, pas de code à écrire, pas de clé API.**

> Fork de [hackerlolord/roblox-shorts-skill-suite](https://github.com/hackerlolord/roblox-shorts-skill-suite) (licence MIT). Le moteur, les caméras, les décors et le pipeline voix/rendu viennent du projet d'origine ; les personnages « blocs » ont été remplacés par un nouvel avatar rond, et tout le workflow a été adapté au français.

---

## Le look

<table>
  <tr>
    <td width="50%"><img src="docs/img/pals-faces.jpg" alt="Expressions des avatars" width="100%"></td>
    <td width="50%" align="center"><img src="docs/img/pals-faces.gif" alt="Les expressions qui défilent" width="85%"></td>
  </tr>
</table>

▶ [Extrait de rendu (6 s, sans son)](docs/demo-6s.mp4) — l'exemple fourni dans `template/`, rendu tel quel avec les nouveaux personnages.

- **Tête ronde et visage dessiné** : yeux blancs avec iris coloré et reflet, sourcils, petit nez, lèvres colorées. Une cinquantaine d'expressions (`happy`, `laugh`, `cry`, `love`, `star`, `cool`, `shock`, `angry`, `shy`…), clignement automatique, lip-sync sur la narration.
- **Cheveux lisses façon « casque »** : `short`, `swept`, `messy`, `spiky`, `buzz`, `bob`, `long`, `bun`, `ponytail`, `pigtails`, `afro`, `curly`, `mohawk`, `balding`.
- **Proportions façon party-game** : grosse tête aux joues pleines avec un petit nez en relief, torse court et arrondi dans une couleur préférée bien franche, bras courts, mains en boule avec un pouce (pouce levé possible), longues jambes fines, chaussures rondes. Silhouettes `slim` / `normal` / `round`, enfants et adultes.
- **Accessoires** : lunettes, lunettes de soleil, moustache, barbe, taches de rousseur (dessinées sur le visage) ; casquette, bonnet, chapeau de fête, couronne, oreilles de chat, sac à dos, cape, animal sur l'épaule, ballon, baguette magique…
- **Figurants générés** : `someone(seed)` crée un habitant unique (peau, couleur, coiffure, visage, tenue) à partir d'un nombre.

**Rendu doux par défaut** : matière mate avec ombres adoucies et léger halo de contour sur les personnages, décors entièrement dessinés (couleurs propres, motifs discrets, arbres ronds, ciel pastel). L'ancien rendu photo (textures et arbres photo) reste disponible avec `globalThis.FK_PHOTO = true`.

Les avatars sont un design original *dans l'esprit* des avatars de party-games ; aucun fichier, nom ni logo de jeu n'est utilisé, et le skill interdit d'en afficher à l'écran.

---

## Comment ça marche

1. **Tu tapes une idée.** `fais-moi une vidéo dans cette ville où chaque mensonge fait pousser une plante`
2. **L'agent propose 6 idées** (en français par défaut). Tu en choisis une, ou tu colles ta propre histoire.
3. **Il écrit le script** à la bonne durée (30 s, 40 s ou 1 min). Tu valides avant toute voix.
4. **La voix** : Kokoro TTS en local (voix française `ff_siwis`), Google AI Studio dans ton navigateur, ou **ton propre audio** (ta voix, par exemple).
5. **Il planifie** : casting (une couleur par personnage), lieux, effets, ambiances.
6. **Il fait des images de contrôle** : cadrage, personnages coupés, collisions, personnages bloqués — vérifiés avant le rendu.
7. **Il rend `out/video.mp4`** avec sous-titres, musique et bruitages. Tu veux changer un plan ? Une phrase suffit.

---

## Installation

Utilise un agent IA qui sait installer un skill depuis un dossier ou un ZIP (Claude Code, OpenCode, Kilo Code…).

1. Télécharge ce dépôt (bouton **Code → Download ZIP**) ou clone-le.
2. Donne le dossier `skill/` à ton agent (ou le ZIP **`Pals Shorts - Dans cette ville.zip`** à la racine du dépôt) et dis-lui :

```
Installe le skill "Pals Shorts - Dans cette ville" depuis ce dossier,
puis lance-le et fais-moi une vidéo "Dans cette ville".
```

Au premier lancement, le skill installe Node.js si besoin (sans droits admin), puis three.js, un navigateur de rendu et ffmpeg (~400 Mo).

**Fonctionne sous** Windows, macOS et Linux. Les vieux GPU rendent plus lentement : garde la première vidéo courte.

---

## Ce qui a changé par rapport au projet d'origine

| | Origine | Ce fork |
|---|---|---|
| Personnages | blocs, visage pixel | **avatars ronds, visage dessiné, clignement, ~50 expressions** (`skill/template/lib/blocky/mii.js`) |
| Langue | anglais | **français par défaut** (« Dans cette ville… »), anglais possible ; accents gérés dans les sous-titres et le timing des mots |
| Rythme du script | 4,3 mots/s | **3,6 mots/s en français** (30 s ≈ 110 mots) |
| Voix Kokoro | voix anglaise | **voix française `ff_siwis`**, instructions Mac/Linux en plus de Windows |
| Étape « abonne-toi à la chaîne » | bloquait le rendu | **supprimée** |
| Caméras / contrôle qualité | calés sur la tête-bloc | recalés pour la grosse tête ronde |
| Scénario | liste de gags | **méthode de rétention** : question ouverte, compte à rebours, twist, indices pour le revisionnage, passe de logique, carte des spoilers, auto-notation |
| Voix | une seule prise à refaire en entier | voix ElevenLabs naturelle en option, calage sur les vrais silences, **`cut-line` / `replace-line`** pour couper ou refaire une seule phrase |
| Vérification | une image par phrase | **3 images par phrase** en planches lisibles (`stills lines`), personnage coincé dans un meuble = erreur bloquante, ciel qui suit la caméra |
| Accessoires | à construire à la main | **chien animé, vrai bouquet, avis de recherche flouté, maison avec porte et vestibule**, `d.hold`, `c.sit`, `c.spin` |
| Rendu | un seul processus | **morceaux en parallèle** avec relance automatique (4 fois plus rapide) |

Les scènes écrites pour l'ancien avatar marchent toujours : `Classic(...)` est un alias de `Pal(...)`.

---

## Structure

```
skill/
├── SKILL.md        les instructions de l'agent (le workflow complet)
├── script.md       les 5 formes d'histoire + règles pour le français
├── examples.md     scripts d'exemple (anglais)
├── look.md         rythme, plans, jeu d'acteur, sous-titres, son
├── api.md          personnages Pal, décors, kits, effets, contrôles
└── template/       le moteur de rendu complet
    ├── lib/blocky/mii.js   les avatars ronds (corps, visage, cheveux, accessoires)
    ├── setup.mjs · voice.mjs · render.mjs · pf.mjs
    ├── scenes/ · audio/ · fonts/ · textures/ · install/
```

---

## Licence

MIT — voir [`LICENSE`](LICENSE). Projet d'origine © MyLisaAi et contributeurs ; modifications de ce fork sous la même licence.
