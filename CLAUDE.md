# Encre — repères pour travailler sur ce dépôt

Un poulpe qui flotte sur le bureau (une bulle toujours au-dessus). Un clic ouvre
un panneau qui est un vrai Claude Code : il travaille dans le dossier du projet
choisi, avec ses outils, ses autorisations et ses sessions. À terme, un mode
**Parler** (voix, façon Iris) partagera la même conversation.

Encre **remplacera Iris et Calque** (Lucas, 06/11/2026). On ne retire ces deux
apps (dépôts, site Luth) qu'une fois Encre à parité, et avec son accord.

Code, commentaires, interface : **en français**. **Rien de personnel dans l'app** : Encre
sert à tout le monde (dépôt public). Aucun nom de client, d'entreprise ni de
personne dans l'interface, les exemples, les consignes à Claude ou le site
(exemple neutre : « Client · Refonte du site »). Les commentaires disent
*pourquoi*, pas *quoi*. Dépôt **public** depuis le 07/11/2026
(`Luth-infinity/encre`, choix de Lucas) : chacun utilise **son** Claude Code,
aucune clé dans le code. Ne jamais commiter de clé ni de jeton.

## Lancer

```bash
npm install
npm run dev        # electron-vite, rechargement à chaud
npm run build      # typecheck + build dans out/
npx electron .     # lance le build
npm run dist:win   # installeur dans dist/ (Encre-Setup-x.y.z.exe)
```

Icône : `assets/icon.png` (et `site/public/icon.png`) est le logo
`src/renderer/src/assets/logo.svg` rendu en 1024 px avec 100 px de marge (grille macOS).
`ENCRE_ICONE=<chemin> npx electron .` dessine encore un avatar en PNG (vue `?vue=icone`).

Journal : `%APPDATA%/Encre/journal.log` (le `console.log` du main n'atteint pas
la sortie standard sous Windows). Projets : `%APPDATA%/Encre/projets.json`.

**Vérifier sans écran** (pas d'accès à l'écran depuis une session Code) :

```bash
ENCRE_VERIF='C:\chemin\projet-test' ENCRE_VERIF_SORTIE='C:\chemin\captures' npx electron .
```

L'app ajoute le projet, ouvre le panneau, capture le hub, envoie un vrai
message à Claude (`ENCRE_VERIF_MESSAGE`, mode `ENCRE_VERIF_MODE`), autorise la
première demande, enregistre `0-hub-*.png`, `1-vide-*.png`, `2-demande-*.png`,
`3-fin-*.png` (bulle et panneau) puis quitte. Il capture aussi les vues
Réglages, Outils, Parler et le menu `/` (`4-` à `7-`). Avec
`ENCRE_VERIF_ETAPES=sans-claude`, il s'arrête avant le message et teste la
chaîne vocale sans micro : la voix d'Edge dit une phrase, Groq la retranscrit
(résultat dans le journal, `voix.mp3` dans la sortie). En mode vérif, `main/avant.ts`
met `userData` et la racine des projets dans le dossier de sortie : le test ne
touche ni aux projets de Lucas ni à l'Encre qui tourne (sinon le verrou
d'instance unique ferme le test aussitôt).

## Publier une version

1. Bumper `version` dans `package.json` (rester en `0.x`). **Jamais de `0.x.10`** : après `0.3.9` vient `0.4.0` (règle de Lucas, 09/11 ; une 0.3.10 est partie par erreur).
2. Commiter, pousser, puis pousser le tag `vX.Y.Z` : `.github/workflows/release.yml`
   construit Windows (`.exe`) et macOS (`.dmg` arm64 et x64, non signés) dans
   une release brouillon, puis la publie. Windows se met à jour seul
   (`electron-updater`) ; macOS non (Squirrel.Mac veut une app signée) : on
   reprend le `.dmg` sur le site.
   Installer à la main depuis une session lancée **dans** Encre : `Encre-Setup-x.y.z.exe /S`
   avec Encre ouvert ne remplace rien (`app.asar` reste l'ancien, sans erreur). Lancer à part un
   script qui attend, ferme Encre (`Stop-Process -Force`), installe avec `-Wait` puis relance,
   et contrôler `DisplayVersion` dans le registre (04/12).
3. **Ajouter la version au journal du site** (`site/app/journal.ts`) : un
   titre, une ou deux phrases sur ce que ça change pour l'utilisateur, les
   points. Les notes GitHub étaient vides et le journal n'affichait que des
   numéros (« il pue », 09/11). Une grosse nouveauté mérite aussi sa carte
   dans « Ce qui vient d'arriver » (`vitrine.tsx`). Les liens de
   téléchargement, eux, viennent des releases GitHub. `cd site && vercel --prod`, **puis** `vercel alias set <url> encre-app.vercel.app`
   (l'adresse publique est un alias posé à la main). Plus de fond de bulles
   3D ni de three.js (jugé « cheap », retiré le 02/12) ; les trois
   avatars en argile (`site/public/avatars/<id>-<humeur>[-entree].webm`, copies des
   `*-argile-*` de l'app ; `.mov` HEVC alpha pour Safari, faits par l'action
   « Avatars pour Safari » sur un Mac de GitHub, VideoToolbox : le libx265 de
   Windows refuse l'alpha). `Anim` dans `tako.tsx` joue le pouf puis la boucle, et
   la bulle reprend les `cadres` de `poulpe2d.ts` (`CADRES`, à recopier s'ils
   changent). Plus de geste CSS par humeur : la vidéo le fait. Captures sans
   écran : une fenêtre Electron `offscreen: true` (cachée, le poulpe ne se
   dessine pas : `document.hidden`). Protection Vercel retirée
   le 07/11 (sinon le site demande une connexion). Checklist anti
   « vibe coded UI » de Yuwen Lu : pas de dégradé, de halo ni d'apparition au défilement.

## macOS

Pas testé sur un vrai Mac. Prévu : PATH repris du shell de connexion
(`reprendrePathDuShell`, sinon une app du Finder ne trouve ni `claude` ni
`node`), identifiants Figma lus dans le trousseau (`security
find-generic-password -s "Claude Code-credentials"`), console Terminal
(`.command`) pour relier Figma, menu Édition (sans lui, Cmd+C/V ne marchent
pas), Dock caché (`LSUIElement`), fenêtres sur tous les bureaux. Premier
lancement : clic droit → Ouvrir (app non signée).

## Architecture

| Fichier | Rôle |
|---|---|
| `main/index.ts` | Démarrage, IPC, raccourci global, menus natifs, mode vérif |
| `main/fenetres.ts` | La bulle (132 px, transparente, `focusable: false`, niveau `floating`) et le panneau (420×660), placé du côté de l'écran où il tient |
| `main/agent.ts` | Le SDK Claude Agent : un `query()` par message, `resume` de la session du projet, flux partiel, demandes d'autorisation |
| `main/projets.ts` | Projets = dossier + couleur + mode + dernière session |
| `main/claude.ts` | Trouve le Claude Code installé, regarde s'il y a des identifiants (et retient une connexion expirée) |
| `main/fils.ts` | Le fil de chaque projet, gardé dans `userData/fils/<id>.json` |
| `main/voix.ts` | Voix d'Edge phrase par phrase (repris d'Iris), phrases d'attente |
| `main/outils.ts` | Comptes Figma par projet, jetons, console `claude mcp login` |
| `main/secrets.ts` | Clé Groq et jetons, chiffrés par `safeStorage` (DPAPI) |
| `main/reglages.ts` | Voix, veille, enchaîner, démarrage avec Windows ; reprend la clé Groq d'Iris/VoiceType |
| `main/updates.ts` | `electron-updater` sur les releases GitHub (installé à la fermeture) |
| `renderer/src/Saisie.tsx` | Saisie, pièces jointes (glisser, coller, trombone), menu `/` |
| `renderer/src/Parler.tsx` + `lib/parole.ts` | Mode Parler : poulpe en grand, écoute → Groq → Claude → voix → réécoute |
| `renderer/src/lib/veille.ts` | Réveil au mot « Encre » (Vosk local, repris d'Iris ; « ancre » compte aussi) |
| `renderer/src/Reglages.tsx` / `OutilsProjet.tsx` | Les deux pages de l'en-tête (⚙ et prise) |
| `renderer/src/poulpe.ts` | Le poulpe 3D (Three.js r160) |
| `renderer/src/Bulle.tsx` / `Panneau.tsx` | Les deux vues, une seule page (`?vue=bulle` ou `?vue=panneau`) |
| `design/pistes.html` | La page de pistes validée (artifact claude.ai/artifact/HaKuWJJFYGGe1U1iT3rnLS) |

### Connexion à Claude

Aucune clé, aucun identifiant : le SDK lance **le Claude Code de la machine**
(`pathToClaudeCodeExecutable`), donc le compte qui y est connecté paie.

- **Piège** : lancé depuis une session Claude Code (terminal ou app de bureau),
  Encre hérite de variables `CLAUDE_*` / `ANTHROPIC_BASE_URL` qui font croire
  à l'enfant que l'hôte gère sa connexion. `envPropre()` les retire (sauf
  `CLAUDE_CONFIG_DIR`).
- Le Claude Code en ligne de commande a **sa propre connexion**, distincte de
  l'app de bureau Claude. Si elle a expiré (« OAuth session expired »), il faut
  `claude` puis `/login` dans un terminal. Le message d'erreur le dit.

### Autorisations (le « mode auto »)

Réglées par projet, sous la zone de saisie :

| Mode | `permissionMode` du SDK |
|---|---|
| Demander | `default` : chaque action passe par la carte Autoriser / Toujours / Refuser |
| Modifs auto | `acceptEdits` : fichiers modifiés seuls, commandes demandées |
| Auto | `auto` : le classifieur de Claude Code décide, ne demande que quand il hésite |

« Toujours sur ce projet » renvoie les `suggestions` du SDK en
`updatedPermissions` (règle enregistrée par Claude Code). Le mode change aussi
en plein tour (`setPermissionMode`).

### Libre, hub et projets créés depuis le chat

- **Libre** : le projet toujours là, en premier, jamais retiré. Questions sans
  projet, dans `Documents/Encre/Libre`. Ouvert par défaut.
- **Hub** : un clic sur le nom du projet en haut du panneau affiche tous les
  projets en cartes (Libre, puis les plus récents, puis « Lier un dossier »).
  Clic droit sur une carte : ouvrir le dossier, retirer d'Encre (le dossier
  reste). Changer de projet vide le fil affiché.
- **Créer depuis le chat** : Claude a trois outils servis dans le process
  (`mcp__encre__lister_projets`, `creer_projet`, `ouvrir_projet`, toujours
  autorisés). « Je bosse sur la refonte du site de mon client » → il cherche un projet
  existant, sinon crée `Documents/Encre/Projets/<nom>` avec un CLAUDE.md qui
  porte le contexte donné. Le tour en cours reste dans son dossier : le projet
  prend la main **au message suivant** (une ligne « Projet créé » le dit).
- Ces outils exigent l'**entrée en flux** (`prompt` = générateur d'un seul
  message) ; `setPermissionMode` aussi.

### Environnement par projet

Un projet = un dossier. Le contexte client vit dans le **CLAUDE.md** du dossier
et les outils (Figma avec le bon compte, Notion…) dans son **`.mcp.json`** :
Claude Code les charge seul (`settingSources: ['user', 'project', 'local']`).
Prévu ensuite : une interface pour brancher les outils et ranger les jetons
dans le trousseau Windows, sans toucher aux fichiers.

### Fil gardé

Le main est la source du fil : chaque événement passe par `fils.noter` puis
part au panneau avec l'id du projet (`appliquer()` dans `shared/types.ts`,
même fonction des deux côtés). Un événement d'un autre projet fait recharger
le fil entier : c'est ce qui bascule le panneau sur un projet créé depuis le
chat, au message suivant. « ＋ » vide le fil et la session.

### Commandes `/` et pièces jointes

`agent.commandes()` ouvre une session sans message le temps de
`supportedCommands()` (rien n'est envoyé à Claude), écarte les commandes
internes, retirées ou de terminal (`HORS_ENCRE`) et garde la liste par
dossier. Les images partent en blocs base64, les autres fichiers par leur
chemin (Claude les lit lui-même). Chemin d'un fichier glissé :
`webUtils.getPathForFile`.

### Parler (façon VoiceType, dans le chat)

Lucas ne veut **pas** d'onglet « Parler » séparé ni d'écoute qui se coupe
toute seule (essai du 06/11 : ses phrases partaient à la première hésitation,
et il ne savait pas quand ça écoutait). Le modèle est **VoiceType, mais c'est
Claude qui répond** :

- **Alt+Maj+E** de n'importe où (ou le bouton micro de la saisie, quand rien
  n'est écrit) ouvre l'écoute ; un second appui envoie ; **Échap** annule
  (posé en `globalShortcut` le temps de l'échange, le panneau est souvent
  caché). Le panneau peut rester fermé : la bulle passe en humeur `ecoute`.
- Pendant l'échange, la barre `Appel.tsx` remplace la saisie (petit poulpe +
  halo au niveau du micro, état en clair, ✕ / ↑). Demande et réponse
  s'écrivent dans le fil ; seule une demande dite reçoit une réponse dite.
- Deux bips : note qui monte à l'ouverture, qui descend à l'envoi.
- Seul le réveil au mot « Encre » termine sur un silence (2,3 s, jauge
  visible) : mains libres, rien sur quoi appuyer.
- Groq whisper-large-v3-turbo dans le main, `language=fr`, `temperature=0`,
  et un filtre des hallucinations (« sous-titres… Amara.org ») ; il faut
  ~0,4 s de voix pour que ce soit une phrase.
- **Voix : jamais de multilingue** (Vivienne, Rémy) : elles devinent la langue
  à chaque phrase et partaient en espagnol. Défaut : Éloïse (voix d'enfant,
  « mignonne » demandé par Lucas).

### Tako (la mascotte)

Le poulpe s'appelle **Tako** (choisi par Lucas le 06/11 ; poulpe en
japonais, clin d'œil à son tatouage irezumi). L'app reste « Encre ». Tako se
présente dans la consigne, l'accueil et l'en-tête des réponses. Mot de
réveil : « Tako » (le petit Vosk n'a pas ce mot : on accepte taco, tacot,
tacos, takot), « Encre » marche encore. **Pas testé au vrai micro.**

Au repos, Tako **vit sa vie** : il regarde où il veut, fait coucou, sautille,
s'étire, cligne, tourne la tête. Il ne suit la souris que quand elle passe
tout près, 2,5 s. (Le suivi permanent était « relou ».)

### Avatars (09/11)

Un avatar **par compte Claude** (Réglages → Comptes Claude, menu à droite de
chaque compte) : `AVATARS` dans `shared/types.ts`. Chacun a une créature
(`espece`), ses couleurs, un nom et un ton passés dans la consigne
(`avatarActif()`) : **Tako** le poulpe, **Nori** la méduse (cloche
festonnée, filaments, bras frisés), **Momo** l'axolotl (branchies, ventre,
pattes, queue). `poulpe.ts` partage le rendu, le visage, les humeurs et les
gestes ; seuls le crâne et les membres (`forme()` par sorte) changent. Le
motif irezumi reste au poulpe. Choix gardé dans `comptes.json` (`avatars`) ;
le main recharge la bulle quand il change. Aperçu sans écran :
`ENCRE_ICONE=<png> ENCRE_ICONE_AVATAR=nori npx electron .` (marche aussi
quand Encre tourne). Restent « Tako » : voix (`STYLE_TAKO`), menu de la zone
de notification. Le mot de réveil suit l'avatar depuis le 14/12. **Animations pas encore vues en
mouvement.**

### Modèle selon la demande (09/11)

Réglages → Modèle : **Auto** (défaut), Sonnet ou Opus (« Claude Code », son
propre `/model`, retiré le 14/12 : un choix enregistré repart en Auto). En Auto, `main/tri.ts` choisit Sonnet (simple) ou Opus
(réfléchir) : les suites (« vas-y », « continue ») gardent le modèle d'avant,
une pièce jointe ou un long message vont à Opus, le reste est tranché par
Haiku en un mot (consigne avec exemples, réponse de l'assistant précédente en
contexte). Dans le doute, Haiku lent (6 s) ou réponse bizarre : Opus. Le tri
tourne pendant que le Claude Code du tour démarre, et `agent.ts` pose le
modèle (`setModel`) juste avant le premier message ; un Haiku attend
préchauffé pour le tri suivant. Le modèle qui a répondu s'affiche sous la
réponse (« Fait en 6 s · Opus 5.5 », lu dans le message `init`).
Mesuré le 09/11 : 22 bons tris sur 24 (les deux erreurs vers Opus, aucune
demande complexe envoyée à Sonnet) ; **1,5 à 3 s de plus** avant le premier
mot quand Haiku tranche (Claude Code fait l'essentiel de son démarrage à
l'arrivée du message, le parallèle en cache peu). Ne pas mettre de balises
autour de la demande dans le tri : essayé, Haiku se trompait deux fois plus.
**Pas encore vu dans l'app.**

### Économie de tokens (09/11)

Constat sur les journaux : une session « Modopak » reprise toute une journée
(`resume` sans fin) est montée à 660 k tokens de fil, relus à **chaque**
action (75 M tokens relus en cache). D'après la doc Claude Code (prompt
caching) : cache d'une heure sur un abonnement, **propre à chaque modèle**
(changer de modèle réécrit tout l'historique), mais l'effort et le mode
d'autorisation se changent sans le casser (modèles 5.5) ; une consigne
système changée n'est **pas appliquée** à la reprise d'une session.

- **Compteur** : sous chaque réponse, « fil 32 k » (ce que Claude relit à
  chaque action) et « coût ≈ 24 k » (tokens au prix d'une entrée : cache lu
  ×0,1, écrit ×1,25, sortie ×5), compté message par message (le
  `modelUsage` du résultat cumule toute la session reprise). Aussi dans le
  journal (`tour <projet> : …`).
- **Tri** : fil neuf, court (< 40 k) ou froid (> 55 min) → modèle libre. Long
  fil encore en cache sur Opus → Opus gardé, une demande simple passe en
  effort `medium` (`applyFlagSettings`) ; Sonnet → Opus reste permis.
  Niveau et modèle gardés dans le projet (`niveau`, `modeleVu`).
- **Consigne vocale dans le message** (`CONSIGNE_VOIX`), plus dans la
  consigne système : elle sautait dès le 2e message d'une session.
- **Rangement** (idée de Lucas) : 45 min sans message sur un projet (pas
  Libre, fil ≥ 15 k), Encre reprend la session avec les mêmes réglages
  (cache chaud), Claude écrit ses notes de reprise sans outil →
  `userData/notes/<id>.md`, et la session est lâchée. La session suivante
  les reçoit dans sa consigne. Le fil affiché ne change pas. Un message
  arrivé pendant le rangement l'attend. Vérifié le 09/11
  (`ENCRE_RANGER_APRES=8000` + `ENCRE_VERIF_SUITE`) : notes écrites pour
  ≈ 5 k, la session neuve retrouve le travail. **Pas encore vu** : le
  passage en effort moyen sur un vrai long fil, la consigne vocale au micro.

Pendant un rangement, la bulle passe en humeur **`note`** (indigo, « Écrit
ses notes ») : Tako sort un carnet, un membre tient le crayon et des lignes
d'encre s'écrivent une à une (`poulpe.ts`, marche pour les trois avatars).
Aperçu sans écran : `ENCRE_ICONE=<png> ENCRE_ICONE_HUMEUR=note ENCRE_ICONE_IMAGES=4`.

### En-tête et réglages rangés (09/11)

En-tête : **＋ · ⋯ · ✕** seulement (cinq icônes, c'était « le bordel »). Le
menu ⋯ porte Plein écran, Outils du projet, Réglages ; il reste dans la page
caché (la vérification sans écran clique `[data-vue=…]` / `[data-action=plein]`).
Sur Outils ou Réglages, ＋ devient ← (retour au fil). Réglages en trois
onglets (Général : Claude Code, modèle, démarrage · Voix : voix, réveil,
clés · Comptes). Les choix de modèle tiennent sur **une ligne** (segments,
la phrase d'aide suit le choix) : les puces qui passaient à la ligne
n'étaient « pas clean ».

### Libre = brouillon

Libre repart **à vide** (fil + session) chaque fois qu'on y va et au
démarrage. Une question rapide s'y traite ; une demande de travail fait créer
(ou ouvrir) un projet par Tako, sans demander. En fin de tour, `envoyer()` voit
que le projet actif a changé : le fil de Libre déménage dans le projet
(`fils.deplacer`), et un tour de relance part aussitôt là-bas avec la demande
(sans réafficher la bulle de l'utilisateur). Vérifié le 06/11 :
`ENCRE_VERIF_LIBRE="<demande>"` (autorise tout, trace les événements).

### Interface

Accueil : Tako en grand, « Salut, moi c'est Tako », trois suggestions
cliquables, rappel du raccourci. Fil : en-tête « Tako » + avatar à chaque
réponse, actions consécutives regroupées (« 5 étapes », Tout voir), tableaux
Markdown. Plein écran : barre de projets à gauche. Ombre du panneau neutre
(teintée, elle faisait un halo « dégueu » sur les fenêtres).

### Bulle

Toujours `setBounds` avec la taille fixe : `setPosition` la faisait gonfler
pendant le glisser (Windows mis à l'échelle). Elle reste où on la pose (plus
d'aimant au bord), ramenée seulement si elle sort de l'écran.

### Voix de Tako (Gemini, Edge en secours)

Edge gratuit jugé « robotique, fait peur » (06/11), et il refuse `<lang>`
(impossible de tenir les voix multilingues en français). Voix principale :
**Gemini** `gemini-3.8-flash-tts` (API `v1beta/interactions`, WAV 24 kHz en
base64, offre gratuite), clé Google AI Studio saisie par Lucas dans
Réglages (chiffrée, `secrets` « gemini »). Le ton passe par
`annotations[].speech_metadata.style` (`STYLE_TAKO` dans `voix.ts`), pas
dans le texte (lu tel quel). Voix `gemini:<Nom>` (`VOIX_GEMINI`). En échec
(quota, réseau), la phrase part en Edge Vivienne et le journal le dit. Les
phrases Gemini sont synthétisées en parallèle et rendues dans l'ordre.
« Tester la voix » dans les réglages (gardé en mémoire par voix, jamais de
remplaçante Edge : message clair si quota). **Gratuit = 3 requêtes par
minute** (mesuré le 06/11) : une seule requête par prise de parole (pas de
découpage en phrases), aucune phrase d'attente en Gemini, attente auto si
Google demande ≤ 6 s, et le tour attend la fin de la voix avant `tour-fini`. VoiceStudio étudié et écarté (10 Go,
AMD non pris en charge par défaut, pas d'API de synthèse documentée, pas de
temps réel prouvé). **Pas encore testé avec une vraie clé.**

### Voix sur mesure et « sans relais »

Réglages → « Créer la voix de Tako » : description (pré-remplie,
`DESCRIPTION_TAKO`) → `POST /v1beta/voices` (`type: prompted`,
`language_code: fr-FR`, `store: true`) → id `voice_…` gardé dans
`reglages.voixPerso`, choisi aussitôt, échantillon joué. Gardée un an après
le dernier usage, 200 voix max par projet. La réplication d'une vraie voix
exige la facturation et une phrase de consentement : pas proposée.
**Jamais de voix de relais** : Gemini en échec (quota) → Tako se tait, la
réponse reste écrite, le panneau affiche « Tako répond par écrit… »
(`voix-muette`). L'alternance Gemini/Edge était « ultra perturbante ».
Non vérifié : la création de voix en offre gratuite (à voir au premier essai).

### Voix ElevenLabs (09/11)

Lucas prend ElevenLabs (essai en gratuit, 10 000 crédits/mois, puis Creator).
Clé dans Réglages → Voix → Clés (secret « eleven », vérifiée en listant les
voix). Les voix du **compte** (`GET /v1/voices` : celles ajoutées depuis la
Voice Library, créées ou clonées) s'affichent en tête, relues à chaque
ouverture de l'onglet ; id `eleven:<voice_id>`. Synthèse
`POST /v1/text-to-speech/<id>` en `eleven_flash_v2_5` (latence basse, moitié
moins de crédits), `language_code: fr`, MP3, phrase par phrase, synthèses lancées en parallèle et rendues dans l’ordre (en file unique, chaque phrase attendait la précédente : délai entendu par Lucas). Durée de chaque synthèse dans le journal (`ElevenLabs : … ms`).
Pas de phrases d'attente (des crédits à chaque lancement). Crédits épuisés →
`voix-muette` (-2), réponse écrite, **jamais de relais**. **Pas encore testé
avec une vraie clé.** Réveil au mot « Tako » **coupé par défaut** : il se
déclenchait dès que Lucas prononçait le nom.

### Choix de la voix rangé (09/11)

L'onglet Voix affichait toutes les voix d'un bloc (les voix par défaut
d'ElevenLabs en plus de celles du compte : « il y en a 36 000 »).
`ChoixVoix` (`Reglages.tsx`) : la voix choisie en haut avec ▶ Tester, puis
une famille à la fois (Mes voix, ElevenLabs, Gemini, Microsoft, avec leur
nombre), recherche et filtre Femmes / Hommes au-delà de six voix, six
visibles puis « Voir les N autres ». `voixEleven` donne `perso` et le genre
et le caractère traduits (`decrireEleven`). Vérif sans clé :
`ENCRE_VERIF_VOIX=1` (fausse liste de 22 voix), capture `4-reglages-2`.

### Écrire pendant que Tako travaille, répondre à un passage, limites

- **Messages glissés** : pendant un tour, la saisie reste ouverte (↑ si du
  texte, ■ sinon). Le message part dans l'entrée en flux du tour avec
  `priority: 'next'` : Claude Code le donne à Claude entre deux outils, comme
  dans le terminal (essai du 07/11 : pris en compte, un seul `result`). Après
  un `result` qui suit un message glissé, l'entrée reste ouverte 5 s au cas où
  Claude Code en ferait un nouveau tour. Trop tard (entrée fermée) : il attend
  dans `suivants` et part à la fin. Bulle `moi` cerclée (`pendant`).
- **Répondre à un passage** : sélectionner du texte dans une réponse fait
  apparaître « ↳ Répondre » ; le passage s'affiche au-dessus de la saisie,
  puis part en citation Markdown (`citer()` dans `main/index.ts`).
  **Citations cumulées (12/11)** : « Répondre » ouvre une petite bulle
  (`BulleReponse` dans `Panneau.tsx`) où l'on écrit sa réponse ; « Ajouter »
  la pose en vignette au-dessus du champ, comme une pièce jointe (clic =
  corriger, ✕ = retirer). Le champ reste au message neutre, envoyé après un
  « Par ailleurs : ». Tout part en un message. Première version (0.5.0) :
  la réponse s'écrivait dans le champ même, « ça mélange tout ». Les fils
  anciens gardent `citation` (un seul passage).
- **Limites** (5 h, semaine) : `rate_limit_event` à chaque appel
  (`unifiedWindows`, part de 0 à 1, absent des types du SDK) ; hors tour,
  `usage_EXPERIMENTAL_…` sur une session sans message, relu à l'ouverture du
  panneau s'il date de plus d'une minute. API expérimentale : à surveiller
  aux mises à jour du SDK.

### Plusieurs projets à la fois (08/11)

Un tour **par projet** (`tours` dans `agent.ts`) : changer de projet ne coupe
rien, les autres continuent derrière. Un message dans un projet qui
travaille y est glissé ; dans un autre, il part en parallèle. `Etat.enCours`
et `Etat.attend` listent les projets ; hub et barre montrent un point
(orange = travaille, jaune = attend ton accord), l'en-tête un compteur des
autres. La bulle prend l'humeur la plus pressante (`humeurDe`). Un projet
ouvert par Tako ne prend l'écran que si on regardait celui du tour.
`tour-fini` ne part que pour un tour lancé à la voix. **Pas encore vu sur
deux vrais tours en même temps.**

### Comptes Claude (08/11)

Réglages → Comptes Claude (`main/comptes.ts`). Le principal = celui du
terminal ; chaque autre a son dossier `userData/comptes/<id>` passé en
`CLAUDE_CONFIG_DIR`. Les dossiers `projects`, `skills`, `plugins`… y sont
des **jonctions** vers ceux du principal (sessions reprises d'un compte à
l'autre) ; `settings.json` et CLAUDE.md sont copiés. Connexion (09/11) :
la console ouvrait le navigateur habituel, déjà connecté au compte de
Lucas (impossible d'en choisir un autre) et demandait de recopier un code.
Désormais Encre lance `claude auth login` en tuyaux, ouvre l'adresse dans
une **fenêtre à session neuve** (agent Chrome, sinon Google refuse), lit
`code` et `state` dans l'adresse de `/oauth/code/callback` et écrit
`code#state` sur l'entrée de la commande. Vérifié : la fenêtre s'ouvre sur la
page de connexion vierge (`ENCRE_VERIF_CONNEXION=1`) ; la lecture du code
n'a pas encore été vue avec une vraie connexion.
Retirer défait les jonctions avant d'effacer (jamais les dossiers du
principal). **Pas encore essayé avec un deuxième vrai compte.**

Fiche des limites au survol des jauges : reste, remise à zéro, part du
temps écoulé et projection au rythme actuel.

### Réponses proposées (09/11)

La consigne demande à Claude de finir chaque réponse par
`<suites>a | b | c</suites>` : trois choses que l'utilisateur pourrait
répondre. `FiltreSuites` (`agent.ts`) retire la ligne du flux (balises
coupées entre deux morceaux comprises) avant le fil et la voix ; elles
partent dans l'événement `fin` (`suites`) et s'affichent en boutons sous la
dernière réponse, une fois le tour fini. Aucun appel en plus. **Pas encore
vu sur un vrai tour.**

### Plein écran

Bouton ⤢ du panneau : il prend l'écran de travail, n'est plus au-dessus de
tout, la bulle se cache ; le chat passe en colonne de 820 px. Fermer le
panneau le ramène contre la bulle.

### Poulpe centré

`creerPoulpe(canvas, { remplir })` cadre sur la vraie silhouette (Box3 de
la pose de repos ramenée à l'origine, qui est aussi le pivot) : centré dans
tous les cadres. Ne plus revenir à des réglages de caméra à la main.

### Outils par projet

- **Figma** : on coche les comptes déjà reliés (entrées `mcpOAuth` du
  `.credentials.json`). Encre les déclare au tour (`mcpServers`, même nom,
  même adresse) et Claude Code reprend la connexion, comme Calque. « Relier »
  ouvre une console PowerShell qui fait `claude mcp add --scope local` dans
  `Documents/Encre` puis `claude mcp login`. `figma-remote-mcp` s'affiche
  « par défaut ».
- **Jetons** : chiffrés, donnés au Claude Code du projet en variables
  d'environnement (un `.mcp.json` peut écrire `${NOM}`).
- **Serveurs** : l'état donné par le message `init` du dernier tour.

### Paquet

L'installeur exclut `@anthropic-ai/claude-agent-sdk-win32-x64` (327 Mo) :
Encre passe toujours par le Claude Code de la machine. Démarrage avec
Windows seulement dans l'app installée (`setLoginItemSettings`).

### Humeurs

`repos` (lavande), `ecoute` (bleu), `reflechit` (rose), `bosse` (orange),
`accord` (jaune, la bulle pulse), `fini` (vert, 6 s puis repos). Le main les
pousse aux deux fenêtres (`humeur`). Elles teintent l'anneau de la bulle,
l'ombre du panneau et les joues du poulpe.

## Le poulpe : ce que Lucas a validé (ne pas revenir en arrière)

- **3D toon** (contour d'encre en coque inversée), pas de SVG 2D : jugé « dégueu ».
- **Mignon, pas creepy** : grosses pupilles, deux reflets, regard qui suit à
  peine la souris, tentacules courtes et épaisses qui s'enroulent au bout.
- D'après **le tatouage de Lucas** (poulpe irezumi violet) : motifs seigaiha +
  une fleur de cerisier **uniquement sur les tentacules**, trait **léger**
  lavande foncé. **Jamais de motif sur la tête.**
- Pas de texte contouré (text-stroke) dans l'interface.

## DA

Base Hublink : gris froids `#E8EAEC` / `#F4F6F7`, cartes blanches, Inter
Tight, encre `#0B0C0E`. Plus funky et plus vivant que Hublink : la couleur
d'humeur, les entrées à ressort, la bulle qui pulse. Suit le thème de Windows.

## Raccourci

Ouvrir : Ctrl+Maj+Espace (sinon Ctrl+Maj+Alt+Espace). Parler : Alt+Maj+E
(sinon Ctrl+Maj+E). **Pas de
Ctrl+Alt** : c'est AltGr sur un clavier AZERTY (Ctrl+Alt+E tape €).

## État au 06/11/2026 (v0.1.0)

Fait : bulle 3D déplaçable, panneau, mode Libre, hub de projets, création de
projet depuis le chat, chat en flux avec Markdown et diffs, carte
d'autorisation, trois modes, reprise de session, raccourci global, **fil
gardé à la réouverture**, **commandes `/`**, **pièces jointes**, **mode
Parler** (micro, Groq, voix Edge, enchaîner, réveil au mot « Encre »),
**outils par projet** (Figma, jetons, serveurs), **réglages**, **icône**,
**installeur NSIS**, **démarrage avec Windows**, **mise à jour auto** câblée.

Vérifié le 06/11 : build et typecheck ; captures de toutes les vues en dev
et dans l'app empaquetée ; voix Edge → transcription Groq (phrase
retrouvée) ; fil enregistré sur le disque ; message « connexion expirée ».

Tour complet vérifié le 06/11 au soir (après `/login`) : message → carte
d'autorisation avec le diff → Autoriser → `bonjour.txt` créé → réponse de
Claude, « Fait en 6 s ».

**Pas encore vu** :
- un projet créé depuis le chat (outil `creer_projet`) ;
- le micro et la veille en vrai (pas d'accès au micro depuis une session
  Code) ;
- un compte Figma branché sur un projet pendant un vrai tour ;
- la mise à jour auto : il faut une release GitHub, or le dépôt est privé
  (electron-updater ne lit pas un dépôt privé sans jeton). À décider avec
  Lucas : dépôt public façon Hublink, ou mises à jour à la main.

À faire ensuite :
1. Projet créé depuis le chat, compte Figma branché sur un vrai tour.
2. Essayer le mode Parler et la veille en vrai, régler les seuils
   (`micro.ts` : `SEUIL`, `FIN_SILENCE`).
3. Décider de la publication (release, site Luth), puis retirer Iris et
   Calque une fois Encre à parité, avec l'accord de Lucas.
4. macOS : rien n'est testé (chemins, trousseau, micro).

- **Voix adoucie (0.4.3)** : toute voix jouée passe par `sortieDouce` (lib/adoucir.ts : compresseur -20 dB 4:1 + gain 0,85), ElevenLabs arrivait trop fort. L'essai des Réglages passe par la même sortie.
- **Français parlé (0.4.4)** : `direEnFrancais` (src/main/francais.ts), appelé dans `pourLaVoix` avant les symboles. Nombres, heures, dates, ordinaux, unités, sigles épelés à la française, abréviations, accords au féminin. Raison : ElevenLabs Flash ne normalise rien (option réservée à l'offre Entreprise).
- **0.4.5** : une voix par avatar (`voixAvatars` dans les réglages ; `reglages().voix` = celle de l'avatar du compte actif, et un avatar sans voix prend la voix par défaut, jamais celle d'un autre). Choix du modèle ElevenLabs Rapide (Flash v2.5) / Naturel (Multilingual v2, sans `language_code`). Nombres écrits sans tirets (« vingt-six » était lu « vinci »).
- **Réponses mises en forme et police (10/11)** : `markdown.tsx` rend titres (trois niveaux), listes imbriquées, cases `- [ ]`/`- [x]`, citations, séparateurs, barré, tableaux alignés, blocs de code avec « Copier », et les images (`![]()`, adresse d'image seule, chemin local en `file://`, galerie si plusieurs ; une image cassée redevient un lien). La consigne demande à Claude de s'en servir. Police : Bricolage Grotesque par défaut (Inter Tight jugée « nude »), au choix dans Réglages → Général (`police`). Vérif : `ENCRE_VERIF_MD=<fichier.md>` capture `8-markdown-*`.
- **Sujets (0.4.7)** : un projet se range en sujets (`Projet.parent`), un par ticket ou chantier : même dossier, outils et jetons du parent (`projets.racineDe`), mais session, fil et notes à part. Rangée de puces sous l'en-tête (`Sujets` dans `Panneau.tsx`, « Général » = le projet), sous-lignes dans la barre du plein écran, clic droit pour fermer un sujet. Tako a l'outil `creer_sujet` : quand la demande part ailleurs, il ouvre un sujet et `envoyer()` y relance la demande (l'ancien fil reste en place). Un sujet neuf reçoit aussi les notes du projet (5 000 car.). Raison : trois tickets dans une session ont monté le fil à 746 k (10/11).
- **Rangement par taille (0.4.7)** : au-delà de 200 k (`RANGER_TAILLE`, `ENCRE_RANGER_TAILLE`), la session est rangée 4 s après la fin du tour, sans attendre 45 min. Bouton « Ranger » sous la dernière réponse dès 100 k (`agent.rangerMaintenant`). Pas de plafond dur sur les retours d'outils (il casserait Figma) : la consigne demande des sous-agents pour les grosses explorations.
- **Coin du plein écran (0.4.7)** : le `clip-path` de l'ouverture en tache d'encre restait figé avec le rayon du petit panneau ; la classe `entre` est retirée à la fin de l'animation.
- **Outils à connecter (12/11)** : Notion était déclaré dans Claude Code mais jamais connecté, et Tako ne savait que dire « ouvre un terminal, tape claude mcp ». Page Outils : la liste des serveurs que Claude Code connaît pour le dossier (`outilsMachine` : `.claude.json` du compte actif, portée utilisateur et dossier, plus `.mcp.json`), état lu dans les `mcpOAuth` des identifiants (et `needs-auth` du dernier tour), bouton « Connecter » ; catalogue (`CATALOGUE` : Notion, Linear, Jira et Confluence, Sentry, Vercel, Stripe, Canva) et « Autre » (nom + adresse). `connecterOutil` ouvre la console commune (`ouvrirConsole`, aussi pour Figma) : `claude mcp add --scope user` si besoin puis `claude mcp login` (refuse de tourner sans terminal). Tako a l'outil `connecter_outil` et la consigne lui interdit de renvoyer vers un terminal. Vérifié : la page liste Notion « à connecter » (capture `5-outils`). Vérifié le 12/11 : Notion connecté par l’outil `connecter_outil`, ses outils répondent dès le message suivant. Piège : PowerShell 5 prend aussi ’ et ‘ pour des guillemets (« s’ouvrir » cassait tout le script, aucune fenêtre) : `q()` les double.
- **Cohérence Figma systématique (17/11)** : `REGLE_FIGMA` (`agent.ts`) demande à Claude de relever le contexte avant d'agir sur un Figma, de comparer après chaque modification (libellés, composants, formats, états, liens du prototype), de corriger l'évident, de lister l'arbitrage et de finir par une ligne « Cohérence : ». Elle est dans la consigne système **et** recollée au message (`CONSIGNE_FIGMA`) quand Figma est en jeu (`figmaEnJeu` : comptes Figma du projet, `figmaVu` posé dès qu'un outil `*figma*` est appelé, ou « figma » dans la demande), parce qu'une session reprise n'applique pas une consigne changée. Méthode générale, aucun nom de client. **Pas encore vu sur un vrai tour Figma.**
- **0.5.5 (18/11)** : bulle qui « disparaissait au hasard » : rendu planté (`render-process-gone`) ou contexte WebGL perdu → rechargement ; écran débranché ou changé (`suivreEcrans`) → `rangerBulle` ; l'icône près de l'horloge fait `app.show()` (Cmd+H masquait tout). Sujets en menu déroulant en taille de base (puces gardées en plein écran) avec un ⋯ ; barre du plein écran repliable par projet (`localStorage.replies`). Menu clic droit : « Renommer… » (petite fenêtre dans le panneau, IPC `renommer`) et « Supprimer ». Chat teinté à 7 % de la couleur du projet (`--teinte` sur `.colonne`). Mode débogage auto : `REGLE_CODE` dans la consigne quand le dossier (ou un sous-dossier direct) a un `package.json`, `.git`, etc. (`projetDeCode`), pas recollé au message pour ne pas payer la règle à chaque tour. Bulle « collée à la souris » sur Mac (relâché perdu) : `bouge` ne déplace que si `e.buttons & 1`. **Pas encore vu** : la bulle après une vraie veille, le renommage et le pli sur de vrais projets.
- **0.5.6 (18/11)** : le `<select>` natif des sujets était « dégueu puissance 1000 » et peu clair : menu maison (`choix-sujet`, `menu-sujets`, fermé au clic dehors ou Échap). La teinte du projet noyait les gris (suggestions, champ, modes « pas visibles », accessibilité) : dans `.colonne`, `--canvas`, `--line`, `--soft` plus marqués et `--line-fort` ; champ, suites et modes en carte cerclée.
- **0.5.7 (18/11)** : le menu ⋯ de l'en-tête passait sous la barre des sujets (`header` z-index 10 contre 15) : `header` à 16. Le ⋯ des sujets ouvrait le menu natif : il ouvre un `menu-entete` maison (`actions-sujet`), même actions que le clic droit via `actionCarte` / IPC `carte-action` (`main/index.ts`). Le clic droit reste natif.
- **Règle UX (18/11, demande de Lucas, « méga important »)** : tout changement dans Encre passe par la question « est-ce une bonne UX ? ». Vérifier en capture (`ENCRE_VERIF_MD`) en petit panneau **et** en plein écran, pas de menu système pour un menu d'Encre, toute suppression confirmée, pas de jargon sans explication.
- **0.5.8 (18/11, audits UX et UI)** : plein écran sans puces de sujets (`Sujets` = petit panneau seulement ; la `Barre` montre « Général », le sujet actif en `--sel`, « + Nouveau sujet » via `ChampSujet`) ; en-tête centré sur 820 px, « Nouvelle conversation » en texte (icône `Crayon` en petit), ✕ « Revenir à la bulle ». Un seul ⋯ : section « Sujet/Projet » (renommer, dossier, supprimer un sujet en deux clics) puis « Encre » ; le ⋯ à part de la 0.5.7 est retiré. Clic droit natif : `dialog.showMessageBox` avant de supprimer. Pastille et teinte = projet parent (un sujet affichait « T1 »). Style : accent unique lavande (`--sel`, `--lav-fort` : sélection, `.modes .on`, `.btn.pri`, bascule, carte active), segments blancs façon macOS, cartes blanches cerclées (`.lier` en pointillés), bulle `.moi` lavande clair, teinte seulement sur `.colonne.teinte` (vue chat), chevrons en SVG (`Chevron`), « Fait en… » sur une ligne (`.fait-texte`). Libellés : mémoire / ce tour, Alléger, Limite 5 h / Semaine, Tout auto, `OS` dans `Reglages.tsx`.
- **0.5.9 (18/11, correctif et accessibilité)** : `Barre` : la sous-ligne « Général » avait la même clé React que la ligne de son projet, d'où des projets en double quand l'ordre change ; clés `sous-…` et `plus-…`. Accessibilité (bloc en fin de `styles.css`) : `.tag.libre` noir dans les deux modes, `.danger` en `--del-fg`, `--soft` sombre `#A9AFB5`, contour du champ du chat `--bord-champ` (3:1, cartes gardent `--line-fort`), anneau lavande au focus des champs sans contour.
- **Réglages économes (0.6.0)** : `REGLAGES_ECO` (`agent.ts`) sur les sessions de tour et de rangement : `idleCompaction: false` (le rangement d'Encre suffit), `promptSuggestionEnabled: false` (les `<suites>` suffisent), `autoCompactWindow: 300000` (le rangement par taille n'agit qu'en fin de tour), `promptCacheTtl: '1h'` (5 min par défaut sur clé API ou crédits). `envPropre()` pose `CLAUDE_CODE_SUBAGENT_MODEL=sonnet` + `FORCE` (sans FORCE, Explore reste en Opus), sauf choix de l'utilisateur. Vérifié le 19/11 : un sous-agent Explore répond en Sonnet 5.5 sous un fil Opus. **Pas encore vu** : le compactage à 300 k.
- **Compte par projet (0.6.1)** : `Projet.compte` (porté par la racine, les sujets le partagent). `passerSur(id)` dans `index.ts` fait la bascule (limites, avatar, voix) ; `compte-choisir` la fait puis mémorise le compte sur le projet ouvert ; `choisir-projet` repasse sur le compte du projet s'il est connecté (sinon ignoré). UI : `SelecteurCompte` (`Panneau.tsx`, pastille + menu `.menu-compte`, masqué s'il n'y a qu'un compte), pastille `.pastille.compte` dans la `Barre`. Un fil de plus de 20 k : note sur la relecture du cache. Reste : « À connecter » non cliquable, pas de pastille sur les cartes du hub.
- **Piste D (0.7.0, 26/11)** : hub, `Barre` et puces de sujets retirés. Le repère de l'en-tête (`button.projet`) ou ⌘K / Ctrl+K ouvre `Palette` (`Panneau.tsx` : en cours, récents, recherche, nouveau sujet, lier un dossier, `NouveauProjet`). Accueil (`Accueil.tsx`) : « Qu'est-ce qu'on fait ? », champ, `EnAttente` (projets qui travaillent ou attendent, sinon « Reprendre » dans Libre). Poulpe 2D (`poulpe2d.ts`, silhouette `assets/tete.png`, maquettes `design/projets-calme.html` et `refonte-2d.html`, validé par Lucas le 24/11) : pose `coin` à l'accueil (contenu centré, poulpe derrière depuis le coin bas droit ; refusés : contenu décalé, poulpe centré en miroir), pose `guetteur` au-dessus du champ en conversation. Nori et Momo restent en 3D (médaillon), la bulle aussi. Vérif : `ENCRE_VERIF_THEME=dark|light`, capture `1c-libre`. Pas fait : la puce « Dans X › Y ▾ » sous le champ (routage deviné en direct).
- **Rebranding aligné sur la maquette (0.7.1, 26/11)** : la 0.7.0 mélangeait l'ancien habillage et la piste D (« ça n'a pas de sens »). Bulle : tête 2D (`poulpe2d.ts`, pose `bulle`) dans le disque, anneau d'humeur ; Nori et Momo restent en 3D. Fond neutre `--fond` (plus de teinte par projet), titre léger, champ en pilule (＋, « Demande / Réponds à Tako… », rond `--arc`). Accueil : seulement ⋯ en haut, puce « Dans X › Y ▾ » sous le champ (ouvre la palette). Plus de ✕ (Échap, la bulle ou « Revenir à la bulle »). Modes et limites dans le ⋯ ; les jauges remontent sous le champ à partir de 80 %. Tête qui guette : plein écran seulement (en petit, elle cachait les réponses proposées), le fil passe devant. La vérif ouvre la palette par ⌘K. Le passage « 3D toon / irezumi » plus haut est caduc pour Tako.
- **Plusieurs sujets en parallèle, option C (26/11)** : retour de Lucas sur la 0.7.x, « simplifié mais trop simplifié » : on ne revenait plus sur un sujet quitté, on ne voyait plus tous ses projets, et un « nouveau sujet » demandé depuis le mauvais sujet partait au mauvais endroit. **Refusé : revenir à la barre ou au hub** (« ça va re-être le bordel »), et les onglets permanents. Retenu, l'écran reste calme : (1) `Palette` sans recherche = En cours, puis **tous** les projets, chacun suivi de ses sujets (`LigneFil`, `.sous`), triés par l'activité la plus récente du projet ou de ses sujets ; (2) « ＋ Nouveau sujet » dit **dans quel projet** il part (`<select>` des projets, l'ouvert par défaut) ; (3) `creer_sujet` prend un `projet` facultatif (« nouveau sujet dans X ») et `envoyer()` relance la demande dans un sujet neuf même s'il est dans un autre projet ; (4) « ← Sujet » dans l'en-tête après chaque changement de fil (`precedent`, suivi sur `etat.actif`, donc aussi quand Tako ouvre un sujet) ; (5) **Ctrl+Tab** façon Cmd+Tab (`Bascule`, classe `.derniers` : `.bascule` est déjà l'interrupteur des réglages) : derniers fils de la session puis les autres par récence, Ctrl relâché ouvre. Survol des lignes sur `mousemove` : avec `mouseenter`, la souris posée sur le panneau volait la sélection à l'ouverture. Texte du fil en plein écran : contour couleur `--fond` (`-webkit-text-stroke` + `paint-order: stroke fill`) pour rester lisible sur la tête qui guette ; un `text-shadow` ne suffisait pas sur le noir. Vérif : `ENCRE_VERIF_SUJETS=1` (captures `s1` à `s5`, journal « actif … »).
  Finition exigée par Lucas (« pas propre ») : l'arbre des sujets est **un trait continu** qui part de la pastille du projet, avec une petite branche par sujet (porté par `button.sous::before/::after`, pas par la pastille, sinon il se coupe entre deux lignes) ; le `<select>` du projet a `appearance: none` et le `Chevron` maison avec de l'air (le chevron natif collait au nom). Zoomer les captures sur ce genre de détail avant de rendre.
- **Avatars en 2D et bulle figée au changement de compte (0.7.2, 26/11)** — **chantier ouvert, Lucas « pas encore convaincu », à reprendre.**
  - Bug : passer d'un compte (Tako, 2D) à un autre (Momo, encore en 3D WebGL) rechargeait la bulle en 3D ; elle restait figée sur la tête de Tako, impossible à cliquer. Plus aucun WebGL dans l'interface : bulle, accueil, tête qui guette et barre d'appel (`Appel.tsx`) passent tous par `creerPoulpe2D(cv, pose, humeur, espece)`. `poulpe.ts` (3D) ne sert plus qu'à la vue `?vue=icone`. Le rechargement de la bulle à la bascule (`passerSur`) est gardé.
  - Chacun doit se reconnaître partout (demande de Lucas) : `TRAITS` dans `poulpe2d.ts` (écart et taille des yeux, bouche, paupière, joues). Tako : référence. **Nori** : cloche festonnée dessinée en code (`silhouette('meduse')`), filaments fins, yeux rapprochés mi-clos ; dans la bulle, cloche entière cernée de son bleu. Lucas : « la méduse c'est nickel ».
  - **Momo** : les versions dessinées en code ont toutes été refusées (« horrible », « pas fluide », « il faut que ça fasse pro »), y compris une décalquée de son croquis (debout contre le bord droit, bras tendu, queue qui remonte). Retenu faute de mieux : **deux images Gemini** détourées (fond blanc → transparence, couleurs remises à #1E1236 / #F2558C) : `assets/momo.png` (en entier, pour le coin ; tête centrée en 539, 206, large de 390) et `assets/momo-tete.png` (tête + branchies recalées dans le cadre 579 × 592 de `tete.png`, tête centrée en 290, 330). Le visage reste dessiné en code par-dessus (`yeux()`). Gemini n'a pas suivi la pose du croquis. Perdus : les branchies qui ondulent, les gestes (saut, coucou) de Nori et Momo.
  - Portraits : `portrait(espece)` (rond noir + bulle, figé) dans le fil, le sélecteur de compte de l'en-tête et Réglages → Comptes (trois visages à cliquer au lieu d'une liste de noms). `main.tsx` attend `dessinsPrets` avant de monter React, sinon un portrait pouvait rester noir.
  - **Suite du 26/11 : Lucas a dessiné Momo à la main** (`design/momo/dessin-visage.png` et `dessin-sans-visage.png`, de trois-quarts, 2160 × 1856). Son visage (yeux ovales blancs, petit sourire, rougeurs « /// ») est **à respecter tel quel** ; le clignement = un trait courbe magenta (#C80078), jamais l'ovale écrasé (« yeux de zinzin »). **Refusé : découper en calques rigides** (la queue et les bras laissent voir leur contour à travers le corps). **Validé (« beaucoup mieux ») : déformer le dessin entier en douceur** (champ de déplacement pondéré, `design/momo/warp.py`, vidéo `momo-apercu.mp4`). Bulle : Lucas veut Momo **de face** ; essai `face_on.py`/`face_anim.py` (tête redressée, visage recentré, branchies de droite en miroir, buste ovale en code, `momo-bulle-face.mp4`). Puis **Lucas a dessiné la version de face** (`design/momo/bulle-face-visage.png` / `-sans-visage.png`, dessinés couchés : tourner de 90° horaire ; un trait parasite sur une branchie retiré par `nettoie.py`). Il **déborde du rond exprès** (branchies, bras posé sur le bord) : à garder.
  - **Branché (26/11)** : deux boucles **WebM VP9 avec transparence**, 4 s, 24 i/s, rendues par `design/momo/export.py` (`coin` depuis `warp.py`, `bulle` depuis `anim_front.py`) : `assets/momo-coin.webm` (745 × 870, Momo entier, coin de l'accueil) et `assets/momo-bulle.webm` (264 × 264 = la fenêtre de 132 autour du rond de 96), plus `assets/momo-portrait.png` (rond noir + Momo de face, 192 px). Pas de déformation en direct (trop lourd en canvas 2D, WebGL banni depuis la bulle figée) ni d'images une à une (centaines de Mo en mémoire). Dans `poulpe2d.ts`, `boucle(src)` crée la vidéo au premier besoin ; coin = `momoCoin`, guetteur = `momoGuette` (bulle de face, bras posés sur le champ), barre d'appel = `bulle()` coupée au rond. `Bulle.tsx` : pour Momo, pas de canvas mais une `<video class="debord">` en `inset: -18px` au-dessus de l'anneau. Momo n'a plus d'expressions selon l'humeur (seulement le saut de joie « fini ») : son visage est celui du dessin. `momo.png` / `momo-tete.png` (Gemini) supprimés. Vérifié en mode vérif avec `comptes.json` = `{"avatars":{"principal":"momo"}}` : bulle, accueil, plein écran, barre d'appel, Réglages → Comptes. Non vérifié : l'app installée sur le Mac.
  - **À reprendre** : un Momo vraiment pro (idéalement dessiné par Lucas, comme `tete.png`, ou une meilleure génération qui suive le croquis) ; voir si Nori mérite aussi un dessin plutôt que du code ; refaire les icônes d'avatar (`?vue=icone`, encore en 3D) ; non vérifié : mode sombre, et la bascule de compte sur un vrai Mac après correctif.
- **Réglette sous le champ (27/11)** : `Reglette.tsx` réunit, sous la saisie, le compte (s'il y en a plusieurs ; pastille seule en petit panneau), les autorisations (`MODES`), le modèle (`reglages.modele`, aides courtes) et les limites (`Jauges court` : en petit panneau, une seule jauge « Limites », la plus remplie des deux, détail au survol ; les deux côte à côte débordaient). Les choix rétrécissent (…) plutôt que de sortir du panneau ; la vérif mesure la réglette (journal `verif réglette : … ok`, ou `DÉBORDE`). Chaque choix ouvre un menu vers le haut, calé sur toute la largeur de la réglette, pour ne jamais sortir du panneau. Avant, il fallait passer par le ⋯ et les Réglages, et le menu du compte, accroché à l'en-tête, était coupé. L'en-tête ne garde que le projet, ＋ et ⋯ ; « ← fil précédent » reste en plein écran, et en petit il passe dans la palette (« Juste avant »). Palette : les sujets sont repliés sauf ceux du projet ouvert, avec un chevron et leur nombre, ← → au clavier, et les plis sont gardés (`localStorage` `palette-plis`). Vérif : `8-reglette-mode`, `8-reglette-modele`, `s1-palette-pliee`.
- **Tako dessiné à la main et animé (27/11)** : Lucas a redessiné Tako comme Momo (`design/tako/dessin-*.png` en entier, `bulle-*.png` de trois-quarts dans le rond, avec et sans visage). Même méthode que Momo : le dessin entier déformé en douceur (`design/tako/anim.py` : onde qui part de la base des bras vers les bouts, tête qui se balance et respire ; bulle : tête qui respire, bout de bras qui frétille, bas calé sur le rond), clignement = trait courbe lavande `#B45EFF`. `detoure.py` (transparence prise de la version sans visage, gris du rond retiré), `apercu.py` (vidéo et GIF montrés à Lucas avant de brancher, validé), `export.py` → `tako-coin.webm` (954 × 858), `tako-bulle.webm` (264), `tako-portrait.png`. `poulpe2d.ts` : `ANIMES` (Tako et Momo) pour coin, bulle, guetteur (`GUETTE`), barre d'appel et portrait ; `bulleAnimee` pour `Bulle.tsx`. `tako.png` retiré. Tako n'a plus d'expressions selon l'humeur (son visage est celui du dessin), seulement le saut de joie et l'anneau. Vérifié en captures, clair et sombre. Le Tako du site (`site/public/tako.png`, `site/app/poulpe.ts`) n'est pas encore aligné.
- **Nori dessinée à la main et animée (27/11)** : quatre dessins de Lucas (`design/nori/`), même chaîne que Tako (`detoure.py`, `anim.py`, `apercu.py`, `export.py`) : la cloche se resserre et se relâche deux fois par boucle et remonte un peu, une onde descend le long des filaments. Clignement : le blanc et l'arc du haut partent, la courbe du bas de l'œil (celle du dessin) est retracée d'un trait net, d'où un œil fermé en arche. Aperçu validé avant de brancher. Les trois avatars sont désormais en vidéo : `poulpe2d.ts` ne garde que `ANIMES` (boucles, placement dans la scène du coin, repères du guetteur) et pose la vidéo ; le dessin en code (tête, visage, bras, expressions) et `tete.png` sont retirés, la bulle n'a plus de canvas. Seul le saut de joie (« fini ») reste lié à l'humeur. Vérifié en captures, clair et sombre (accueil, plein écran, guetteur, bulle, barre d'appel, Comptes). Piège de la vérif : `comptes.json` va dans `<sortie>/donnees/` et doit être complet (`{"comptes":[],"actif":"principal","avatars":{"principal":"nori"}}`) ; lancer une vérif à la fois.
- **Bulle qui disparaît, sentinelle (28/11)** : il fallait encore passer par l'icône près de l'horloge. Cause probable : Windows réduit la bulle (Win+D, « Afficher le bureau »), la cache ou la fait passer derrière (réveil, verrouillage, app en plein écran), et une fenêtre sans focus ni bouton de barre des tâches ne revient jamais seule. `veillerBulle` (`fenetres.ts`) : toutes les 3 s et au réveil (`powerMonitor` : `resume`, `unlock-screen`), `reparerBulle` la ramène (restaurée, visible, dans l'écran, `setAlwaysOnTop` + `moveTop` sans focus), sauf quand le plein écran a la main (`bulleAttendue`) ou qu'un menu de la bulle est ouvert (`menuBulle`). Aussi : `minimize` → restaurée aussitôt (puis recalée en 132 px, Windows mis à l'échelle rendait 135), rendu figé (`unresponsive`) ou chargement raté → rechargée. Chaque réparation est notée dans le journal (`bulle : …`) : la prochaine disparition dira sa cause. Vérif : `ENCRE_VERIF_BULLE=1` (réduite, cachée, jetée hors de l'écran : ramenée chaque fois). **Pas encore vu** : une vraie veille, Win+D sur la machine.
- **Palette en cartes (0.7.7, 28/11)** : la liste de tous les projets à plat avec leurs arbres de sujets était « trop le bordel ». Trois variantes en liste puis une liste épurée ont été refusées (« ça revient au truc du début ») ; validé : `design/palette-cartes.html`. `Palette` (`Panneau.tsx`) sans recherche = les projets de la semaine en cartes (`CarteProjet`, 6 max ; le projet ouvert et ceux où Tako travaille restent toujours), le reste en une ligne « N projets rangés » (`tiroir`, qui ouvre les mêmes cartes). Dans une carte : sujets en puces (`puce-fil`) sur **une ligne** (« Général », le sujet ouvert ou qui travaille, puis les plus récents) et « +N sujets » qui déplie (« Moins » replie). Combien tiennent : mesuré sur une rangée cachée (`puces-fil mesure`), les puces ne se compriment jamais (« Gén… » illisible). Le ＋ de chaque carte (`ajout-sujet`, SVG centré : le caractère ＋ tombait trop bas) ouvre « Nom du sujet… » dans la carte : le sujet part forcément dans ce projet (le `<select>` du pied est retiré). Recherche : liste à plat (`LigneFil`) comme avant. Pied : ✦ Libre, Lier un dossier, Nouveau projet. Les lignes cliquables portent `data-fil` (nom) pour la vérif. **Pas encore vu** : plusieurs vraies cartes et le tiroir des rangés (la vérif n'a qu'un projet).
- **Comptes par projet et bascule à la limite (0.7.9, 02/12)** : l'agent prenait le compte affiché (global) et non celui du projet ; `envPropre(compte)` reçoit `compteDu(racine.compte)` (`comptes.ts`). Un `CLAUDE_CONFIG_DIR` hérité qui pointe dans `userData/comptes` est ignoré (`configHeritee`) : Encre relancé depuis un tour devenait « principal » sur un autre compte, et le compte Lucas a été relié au dossier de l'ancien « posidea ». `rapatrierSession` recopie avant chaque reprise la copie la plus récente du `.jsonl` chez le compte qui reprend. « No conversation found » → `INTROUVABLE`, session remise à zéro et relance. `LIMITE` → `index.ts` passe le projet sur un autre compte connecté et relance une fois (`essai`). `ouvrirProjet` (main) fait suivre le compte aussi quand Tako ouvre un projet. Clignotement : le canvas s'effaçait pendant le saut de boucle (`seeking`) ; la bulle passe par la pose `debord` au lieu d'un `<video loop>`. **Pas vu en vrai** (limite, second compte).
- **Perso sur le côté en plein écran (0.7.8, 02/12)** : la tête « guetteur » posée sur le champ gênait (croquis de Lucas). Nouvelle pose `cote` (`poulpe2d.ts`) : la scène « coin » de l'accueil, réduite à `min(w, h) / 640`, dans un canvas en bas à droite de `.colonne` (`styles.css`, largeur `min(340px, (100% - 820px) / 2)`). Requête de conteneur sur `.panneau.plein .colonne` : à partir de 1160 px, `cote` s'affiche et le guetteur se cache ; en dessous, le guetteur reste. Petit panneau inchangé. Vu en capture claire 1920 px ; **pas vu en sombre**.
- **Tako en argile dans l'app (04/12, pas commité, pas publié)** : les vidéos par humeur de `design/argile-blender` (`export_humeurs.py` → `tako-argile-<humeur>.webm` et `-entree.webm`, 400 px) remplacent les boucles dessinées de Tako. `poulpe2d.ts` (`TAKO_ARGILE`) : l'humeur joue l'entrée « pouf » puis la boucle ; dans la bulle, le cadrage suit l'humeur (`cadres`, cercle dans l'image source) : **gros plan du visage au repos**, Tako **recule** en ~0,6 s juste assez pour voir son geste pendant une action (pas forcément en entier, demande de Lucas), puis revient sur le visage. Fond noir peint jusqu'à l'anneau (sinon un liseré du bureau entre le rond de 96 et l'anneau). `Bulle.tsx` transmet maintenant l'humeur au dessin. Vérif : `ENCRE_VERIF_HUMEURS=1` (bulle capturée à 0,3 s et 2,5 s de chaque humeur, `h-<humeur>-<ms>-bulle.png`). Planche des cadrages : `design/argile-blender/cadrages-planche.png`.
- **Nori et Momo en argile (04/12, pas commité)** : même mécanique que Tako (`ANIMES` dans `poulpe2d.ts`, une vidéo par humeur + entrée « pouf », `<perso>-argile-*.webm`, portrait `<perso>-argile-portrait.png`). Rendus dans `design/argile-variantes/humeurs/<perso>` (`anime.py`) ; `export_humeurs.py nori momo` refait vidéos, portraits et cadrages (`design/argile-blender/cadres-<perso>.json`, à recopier dans `poulpe2d.ts`). Vérifié en captures sombres : bulle par humeur, accueil, plein écran, barre d'appel, Comptes. `ENCRE_VERIF_HUMEURS` attend que la bulle soit peinte (la première capture échouait, la suivante sortait noire). Anciens `nori-*`/`momo-*` (dessins) plus importés, à supprimer une fois validé.
- **Décisions Réglages appliquées (14/12, publié en 0.8.2)** : toute suppression passe par `Confirmer.tsx` (centrée, voile de la palette, Annuler a le focus) : clé, compte, voix sur mesure, jeton. Le réveil répond au nom de l'avatar actif (`NOMS` dans `lib/veille.ts`, `Veille.avatar(id)` posé par `Panneau.tsx`), « Encre » toujours ; libellés Réglages au nom de l'avatar (réveil, créer la voix, aide du modèle). « ＋ Ajouter un compte » et « Ajouter » (jeton) en `btn pri`. Vérif : `comptes.json` avec un second compte → capture `4-reglages-confirmer`. **Pas vu au micro** : Nori et Momo (variantes Vosk devinées).
- **Maquette des Réglages codée (14/12, publié en 0.8.3)** : reprise de la section Figma « Reprise des réglages » (34:4163). Onglets Général, Outils, Voix, Comptes : `OutilsProjet` vit dans l'onglet Outils (le menu « Outils du projet » ouvre les Réglages dessus, `depart`). Modèle en cartes (`Cartes`, sous-titres `COURTS`), police en liste déroulante (`ChoixPolice`, nom écrit dans sa police + « X range tes idées… »), voix choisie en carte avec la liste repliée sous le chevron, clés en lignes (`Cle` : ＋ pour ajouter, crayon et croix au survol), avatar du compte en menu (`ChoixAvatar`), « Reconnecter » avec la prise. Outils en `.ligne-carte` : 2 colonnes en petit panneau, 1 en plein écran ; crayon (reconnecter) et croix (retirer, confirmé, `retirerOutil` → `claude mcp remove --scope user|local` ; pas pour un outil du `.mcp.json`) n'apparaissent qu'au survol, par-dessus la fin du nom ; « Connecter » est un lien sous le nom (à droite, il coupait le nom). Menus : `useFermer` (clic dehors, Échap) ; une section qui a un menu ouvert passe devant les suivantes (`section:has(.deroulant-liste)`). Vérif : captures `4-reglages-police`, `4-reglages-2..4`, `5-outils-confirmer`, `8-plein-reglages-1..4` ; le panneau masqué par l'Encre où l'on travaille sortait blanc : `capturer` le remontre sans focus et coupe le ralentissement d'arrière-plan (encore capricieux : relancer si blanc).
- **Encre sur Android, étape 1 : Encre sans écran (11/12, pas commité, pas vu sur un vrai téléphone)**. Choix de l'utilisateur : un Encre **autonome par appareil** (Claude Code de Termux sur le téléphone, pas une télécommande du PC), les APK **compilés par GitHub Actions**, l'iPhone plus tard (Apple interdit d'y lancer Claude Code : il faudra la télécommande ou le cloud). Le `main` tourne tel quel dans Node seul : `scripts/serveur.mjs` (esbuild) remplace `electron` par `src/serveur/electron.ts` (chemins dans `~/.encre` ou `ENCRE_DONNEES`, IPC rangé dans des tables, secrets en AES-GCM avec une clé locale `cle-secrets` faute de DPAPI, bulle, menus et raccourcis sans effet), `./fenetres` par `src/serveur/fenetres.ts` (le « panneau » = les navigateurs reliés) et `./updates` par rien. `src/serveur/index.ts` sert `out/renderer` en HTTP sur `127.0.0.1:4848` et l'IPC par WebSocket (`/ws`), protégé par un jeton (`jeton-web`, passé en `#jeton=` : sur un téléphone, toute app peut joindre `127.0.0.1`). La table de `window.api` est écrite une fois dans `src/shared/api.ts` (`creerApi(transport)`), pour le preload et pour `src/serveur/api-web.ts` (WebSocket, reconnexion, octets en base64 par `codec.ts`) ; `window.api.web` et `html[data-web]` : pas de cadre de fenêtre, pas de « Plein écran », « Tous les projets » sans `Ctrl+K`. Consigne : `SUR_TELEPHONE` (`process.platform === 'android'`, ou `ENCRE_TELEPHONE=1` pour essayer) ajoute `REGLE_TELEPHONE` (réponses courtes, tout ce que Claude crée pensé mobile d'abord, APK par GitHub Actions et lien à installer). Livraison : le job `telephone` de `release.yml` joint `encre-telephone.tar.gz` (8 Mo, `package.json` limité aux modules que le bundle charge, le build échoue s'il en manque un) ; `scripts/termux.sh` installe Node, git, ripgrep, gh, Claude Code et Encre, et pose la commande `encre` (`termux-wake-lock`, ouvre le navigateur par `termux-open-url`). Essayer sur ordinateur : `npm run build:serveur` puis `ENCRE_TELEPHONE=1 npm run serveur`. Vérifié le 11/12 sur Windows : refus sans jeton, tour complet par WebSocket (dans le dépôt et depuis le paquet installé à part), captures en 390 × 844 (accueil, réponse), app de bureau inchangée (`ENCRE_VERIF_ETAPES=sans-claude`). Capture depuis une session Code : lancer Electron par `spawnSync(require('electron'), …)` hors bac à sable, paramètres en variables d'environnement (en arguments, il se fige). **Pas encore vu** : Termux sur un vrai téléphone (Claude Code y tourne-t-il ? `pkg`, `/login`), le micro dans Chrome Android, les pièces jointes (pas de chemin de fichier dans un navigateur : `cheminFichier` rend `''`), les images `file://` du fil. Étapes suivantes : APK qui lance Termux et affiche l'interface, avec la bulle par-dessus les autres apps et les notifications ; puis la télécommande du PC.
- **Un perso par fil, mini-bulles (17/12, pas commité, pas publié)** : un fil sans compte mémorisé suivait **le dernier compte utilisé** (`compteDu` retombait sur l'actif) et la consigne prenait le perso global (`avatarActif`) : un sujet lancé avec Tako repartait avec Momo. Désormais le compte se porte **par fil** (`Projet.compte` sur le sujet, sinon celui du projet : `projets.compteVoulu`), figé au premier message (`envoyer`), choisi dans la réglette pour le fil ouvert ; consigne (`avatarDu`) et voix (`reglages.voixDu`) suivent le compte du fil ; la bascule à la limite change le fil, plus la racine. Bulle : la grande = le perso du fil ouvert, avec l'humeur de **ses** fils seulement ; chaque autre perso au travail a une **mini-bulle** (80 px, même page `?vue=bulle&mini=<compte>` réduite par `setZoomFactor`, `poserMinis`/`placerMinis` dans `fenetres.ts`) empilée au-dessus (en dessous si pas de place), avec son humeur, une pastille du nombre de fils s'il en a plusieurs, et une bulle d'aide au survol ; « fini » reste 6 s puis elle part ; cachées avec la bulle en plein écran. Clic : un fil → on y va (le perso passe en grand, l'autre en mini) ; plusieurs → la palette s'ouvre sur « Momo travaille sur N sujets · choisis où aller » (canal `palette-fils`, Entrée va au premier). Vérif : `ENCRE_VERIF_MINIS=1` (compte factice « Essai » en Momo, captures `m1` à `m4`, retiré dans un `finally` : **ses dossiers sont des jonctions vers le vrai `~/.claude`**, ne jamais effacer la sortie sans les défaire). **Pas encore vu** : deux vrais tours sur deux vrais comptes.
- **Style ASCII (20/12, pas commité, pas publié)** : Réglages → Général → Style (`Reglages.style` : `argile` par défaut, `ascii`). Posé sur la racine (`data-style`, pendant le rendu du `Panneau` pour que les portraits suivent ; `Bulle.tsx` le lit dans l'état, le main recharge bulle et mini-bulles quand il change). Avatars : `ascii3d.ts`, port de `design/ascii/persos.html` (volumes en champs de distance lancés case par case, ░▒▓█ selon la lumière, ▀▄ sur les bords, mêmes gestes et accessoires que l'argile, pouf, recul de la bulle) ; `creerPoulpe2D` choisit argile ou ASCII et se refait seul si `data-style` change ; `portrait()` rend un portrait ASCII dessiné une fois. Police Cascadia Mono (OFL, `assets/cascadia-mono.ttf`, « Encre Mono »), chargée avant le montage (`dessinsPrets`). CSS en fin de `styles.css` : police à chasse fixe un cran plus petite, angles droits sauf bulle, avatars et portraits, ombres portées remplacées par un trait d'un pixel, champ cerclé (2 px d'encre au focus), invite « > » devant la question d'accueil ; la section Police s'efface (expliqué) en ASCII. Dans la bulle, « ? » et ondes sont ramenés dans le disque, deux arcs espacés sur une petite grille. Vérifié en captures (clair et sombre, petit panneau et plein écran, Tako, Nori, Momo, bulle par humeur) avec `reglages.json` = `{"style":"ascii"}` dans `<sortie>/donnees/`. **Pas encore vu** : la bascule en direct dans l'app ouverte, la charge processeur sur une vraie session (≈ 12 ms par image pour un grand perso, 24 i/s).
- **Bascule Argile ⇄ ASCII animée (21/12, publié en 0.8.7)** : la maquette `design/ascii/transition` n'était pas branchée (0.8.5 et 0.8.6 changeaient de style d'un coup). L'app n'a qu'un exemplaire de l'interface : `lib/bascule.ts` prend l'image de la fenêtre (`capturerFenetre`, IPC `capturer-fenetre` → `capturePage`), la pose par-dessus (`.bascule-photo`), change le style dessous, puis ouvre un cercle dans l'image (`mask-image`) depuis le clic sur la carte Style, avec le front de caractères de la maquette sur un canvas (`.bascule-fx`) ; vers l'ASCII, les textes visibles (`A_DECODER`) se décodent au passage. Sans animation : mouvement réduit, `window.api.web`, ou capture ratée. Vérif : `ENCRE_VERIF_BASCULE=1` (rafales `b-ascii-*`, `b-argile-*`). Vu en captures, clair et sombre, petit panneau. **Pas vu** : en plein écran, et la bulle et les mini-bulles qui se rechargent d'un coup (pas de vague).
- **Musique pour bosser (22/12, publié en 0.8.8)** : Réglages → Général → « Jouer de la musique calme » (`Reglages.musique`, `volumeMusique`). Dix morceaux **originaux** (aucune reprise d'une musique existante : dépôt public), ambiance Severance demandée par Lucas (22/12 : piano feutré en ostinato syncopé, mineur avec septième majeure et quarte augmentée, bourdon analogique, cordes lentes, mélodie rare, réverb longue et froide ; la première version « bureau feutré » était trop générique), composés et synthétisés par `design/musique/compose.py` (numpy : une recette par morceau, mélodie tirée des accords avec une graine fixe, sections intro → thème → respiration → sommet → fin, même niveau RMS partout), Opus 64 kb/s dans `src/renderer/src/assets/musique/` (~17 Mo, `clinique-01` à `10`), liste dans `musique.ts`. **Aucun titre de morceau affiché** (Lucas, 22/12 : « je préfère en termes d'ambiance ») : le lecteur montre l'ambiance (`AMBIANCE` = « Bureau clinique »). Les deux morceaux restés dans la première vibe (piano électrique, vibraphone, balais, nappe chaude) ont été remplacés par deux recettes Severance (`clinique-02`, `clinique-07`). Le lecteur est une fenêtre à part (`?vue=lecteur`, `Lecteur.tsx`, `poserLecteur` dans `fenetres.ts`) : pilule noire sous la bulle, qui la suit (`placerMinis` la place), se cache avec elle en plein écran, jamais de focus, non ralentie (la musique continue cachée). La bulle remonte de `placeSous()` pour qu'il tienne dans l'écran ; les mini-bulles posées dessous passent après lui. Enchaînements doux (22/12, « transitions smooth ») : deux `Audio` en fondu enchaîné à puissance constante, 8 s avant la fin d'un morceau (`CROISE`) et 1,8 s sur « suivant » (`CROISE_SUIVANT`), montée douce au lancement ; fondus par `setInterval` et non `requestAnimationFrame` (la fenêtre cachée en plein écran ne dessine plus d'images) ; les fichiers montent en 2,5 s et s'éteignent en 6 s (demi-cosinus). Lecture/pause en fondu, suivant, molette = volume (écrit 400 ms après le dernier cran), glisser = déplacer la bulle ; morceau et lecture gardés (`localStorage` `musique`), premier allumage = lecture. En plein écran, la pilule est cachée : `MusiqueEntete` (`Panneau.tsx`) met ▶/❚❚, le titre et « suivant » dans l'en-tête ; le son reste dans la fenêtre du lecteur, le main relaie (`musique-etat` du lecteur vers le panneau, `musique-lire` pour l'état à l'ouverture, `musique-commande` du panneau vers le lecteur). Vérif : `ENCRE_VERIF_LECTEUR=1` (captures `l1` à `l6`, journal `verif lecteur …`). Vérifié en captures clair, sombre et ASCII. **Piège Windows (0.8.9)** : une fenêtre `focusable: false` cachée (`hide()`) puis remontrée perd sa sous-fenêtre `Chrome_RenderWidgetHostHWND` ; le survol passe encore, mais clics et glisser n'arrivent plus à la page. La pilule n'est donc jamais cachée : `montrerMinis` joue sur `setOpacity(0|1)` et `setIgnoreMouseEvents`. Un `.click()` ou `sendInputEvent` ne prouve rien : la vérif (`ENCRE_VERIF_LECTEUR`) envoie de vrais clics Windows (`clicsSysteme`, PowerShell asynchrone) au départ et après un plein écran. Les mini-bulles passent encore par `hide()` : même risque. **Pas encore écouté par Lucas**, pas vu : les mini-bulles sous le lecteur, le choix d'une autre ambiance (prévu : listes par vibe).
- **Claude Code gardé à jour (23/12, publié en 0.9.0)** : c'est le Claude Code de la machine qui traduit « opus » en modèle précis ; lancé par Encre, il ne s'était pas mis à jour (2.1.319 : Opus 5.5, alors que la 2.1.356 donne Opus 5.6). `main/maj-claude.ts` lance `claude update` au plus toutes les 6 h, seulement sans tour ni rangement (`agent.occupe`) et après 3 min sans clavier ni souris. Un message arrivé pendant la mise à jour l'attend (2 min au plus, `attendreMajClaude`, fil compté « en cours » par `preparations` pour ne pas lancer deux tours). Réglages → Général → « Le garder à jour » (`Reglages.majClaude`, allumé par défaut) ; `DISABLE_AUTOUPDATER` et `DISABLE_UPDATES` sont respectés ; rien sous Android. Résultat dans le journal (`Claude Code mis à jour : x → y`). Vérif : `ENCRE_VERIF_MAJ_CLAUDE=1` (lance la commande tout de suite, **sur le vrai Claude Code**). Vu : commande lancée par l'app (« déjà à jour »), réglage en captures sombres. **Pas encore vu** : le déclenchement après une vraie pause, un vrai passage de version, un message envoyé pendant.
