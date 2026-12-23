/**
 * Le journal des versions, écrit à la main. Les notes des releases GitHub
 * étaient vides ou techniques : la page n'affichait que des numéros. Ici,
 * chaque version dit ce qui change pour la personne qui utilise Encre.
 *
 * À compléter à chaque publication (voir « Publier une version » dans le
 * CLAUDE.md du dépôt). Une version absente d'ici reste lisible sur GitHub.
 */

export type Entree = {
  version: string;
  /** AAAA-MM-JJ. */
  date: string;
  titre: string;
  /** Une ou deux phrases : pourquoi ça compte. */
  texte: string;
  points: string[];
  /** Les versions marquantes s'affichent en grand. */
  majeure?: boolean;
};

export const JOURNAL: Entree[] = [
  {
    version: '0.9.0',
    date: '2026-12-23',
    titre: 'Les nouveaux modèles arrivent tout seuls',
    texte: 'Encre garde maintenant ton Claude Code à jour. Quand un nouveau modèle de Claude sort, tu en profites sans rien installer toi-même.',
    points: [
      'La mise à jour se fait pendant tes pauses, jamais pendant que Claude travaille.',
      'Un message envoyé à ce moment-là attend qu’elle se termine, puis part tout seul.',
      'Pour la couper : Réglages → Général → « Le garder à jour ».'
    ]
  },
  {
    version: '0.8.9',
    date: '2026-12-23',
    titre: 'Le lecteur répond au clic',
    texte: 'Après un passage en plein écran, les boutons du petit lecteur de musique ne réagissaient plus. Pause et morceau suivant marchent à nouveau, quoi qu’il arrive.',
    points: [
      'Pause, lecture et suivant répondent au clic, y compris après le plein écran.',
      'Le glisser du lecteur pour déplacer la bulle marche de nouveau.',
      'Plus besoin d’éteindre puis rallumer la musique pour s’en sortir.'
    ]
  },
  {
    version: '0.8.8',
    date: '2026-12-22',
    titre: 'De la musique pour bosser',
    texte: 'Encre peut jouer une musique calme pendant que tu travailles : dix morceaux originaux, une ambiance froide et feutrée, dans un petit lecteur sous la bulle.',
    points: [
      'À activer dans Réglages → Général : « Jouer de la musique calme ».',
      'Un petit lecteur sous la bulle : lecture, pause, morceau suivant, et la molette pour le volume.',
      'Les morceaux s’enchaînent en fondu, sans blanc ni coupure ; pause et reprise aussi.',
      'En plein écran, les commandes passent dans l’en-tête et la musique continue.',
      'Morceaux composés pour Encre, sans aucune reprise.'
    ],
    majeure: true
  },
  {
    version: '0.8.7',
    date: '2026-12-21',
    titre: 'Passer d’un style à l’autre',
    texte: 'Changer de style ne se fait plus d’un coup : une vague part de ton clic et redessine l’interface sous tes yeux.',
    points: [
      'Vers l’ASCII, l’interface se numérise : un front de caractères la traverse et les textes se décodent à son passage.',
      'Vers l’argile, les caractères s’épaississent en blocs, puis fondent en petits points.',
      'Si ton ordinateur demande moins d’animations, le style change simplement, sans vague.'
    ]
  },
  {
    version: '0.8.6',
    date: '2026-12-20',
    titre: 'Des compagnons ASCII plus expressifs',
    texte: 'En style ASCII, Tako, Nori et Momo sont dessinés plus finement, et leurs gestes se lisent du premier coup d’œil.',
    points: [
      'Traits plus fins dans la bulle et dans les petits formats : bras, yeux et contours sont plus nets.',
      'Des signes de BD selon l’humeur : un « ! » quand ils attendent ton accord, des étincelles quand c’est fini, des traits d’impact quand ils tapent.',
      'Nori se gratte le haut de la tête quand elle réfléchit, comme en argile.',
      'Un compagnon caché ou hors de l’écran ne consomme plus rien.'
    ]
  },
  {
    version: '0.8.5',
    date: '2026-12-20',
    titre: 'Un style terminal',
    texte: 'Encre peut maintenant s’habiller en caractères de terminal : toute l’interface et les compagnons passent en ASCII, sans rien perdre de ce qu’ils savent faire.',
    points: [
      'Nouveau choix dans Réglages → Général → Style : Argile (par défaut) ou ASCII. Le changement s’applique tout de suite.',
      'Tako, Nori et Momo redessinés en caractères, avec leurs humeurs, leurs gestes et leurs accessoires.',
      'Police à chasse fixe, angles droits et traits fins, en clair comme en sombre.',
      'Le style Argile reste celui de base : rien ne change si tu ne touches à rien.'
    ]
  },
  {
    version: '0.8.4',
    date: '2026-12-17',
    titre: 'Un compagnon par sujet',
    texte: 'Avec plusieurs comptes Claude, chaque sujet garde son compagnon. Quand un autre travaille ailleurs, il apparaît en petit au-dessus de la bulle.',
    points: [
      'Le compagnon d’un sujet reste le sien : changer de projet ne le remplace plus par le dernier utilisé.',
      'Une petite bulle par compagnon au travail, avec son humeur et le nombre de sujets en cours.',
      'Un clic sur elle mène à son sujet, ou propose de choisir parmi les siens.',
      'Chaque compagnon répond avec son nom, son ton et sa voix, même quand deux travaillent en même temps.'
    ]
  },
  {
    version: '0.8.3',
    date: '2026-12-14',
    titre: 'Des réglages rangés',
    texte: 'Les réglages tiennent maintenant en quatre onglets clairs, et les outils du projet y ont leur place.',
    points: [
      'Quatre onglets : Général, Outils, Voix et Comptes. « Outils du projet » ouvre directement le bon.',
      'Le modèle se choisit sur des cartes, la police dans une liste où chaque nom s’écrit dans sa police.',
      'La voix choisie s’affiche en carte, les autres se déplient sous la flèche. Les clés tiennent sur une ligne.',
      'Un outil se reconnecte ou se retire au survol, et le retrait demande confirmation.'
    ]
  },
  {
    version: '0.8.2',
    date: '2026-12-14',
    titre: 'Des réglages plus sûrs',
    texte: 'Plus rien ne disparaît sur un clic de travers : chaque retrait demande confirmation. Et ton compagnon répond à son propre nom.',
    points: [
      'Retirer une clé, un compte, une voix ou un jeton demande maintenant de confirmer, en disant ce que tu perds.',
      'Le réveil à la voix suit le compagnon choisi : on dit « Nori » ou « Momo », plus seulement « Tako ».',
      'Trois modèles au choix (Auto, Sonnet, Opus) : Auto fait déjà ce que faisait « Claude Code ».',
      'Les libellés des réglages parlent de ton compagnon par son nom, et les boutons d’ajout se voient mieux.'
    ]
  },
  {
    version: '0.8.1',
    date: '2026-12-06',
    titre: 'Des gestes plus lisibles',
    texte: 'Les gestes des compagnons ont été retouchés pour qu’on comprenne du premier coup ce que fait Claude, même dans la petite bulle.',
    points: [
      'Quand il t’écoute, ton compagnon tend l’oreille et on voit les ondes du son.',
      'Le point d’interrogation est bien rond, le clavier est à l’endroit.',
      'Pour prendre des notes, le carnet est posé devant lui, tourné vers lui.',
      'La bulle recule un peu plus pendant qu’il tape : on voit le clavier en entier.'
    ]
  },
  {
    version: '0.8.0',
    date: '2026-12-04',
    titre: 'Tako, Nori et Momo en argile',
    texte: 'Les trois compagnons ont été refaits en pâte à modeler 3D, mate et douce. Ils ne se contentent plus de respirer : chacun fait un geste qui dit ce que Claude est en train de faire.',
    points: [
      'Au repos, la bulle montre le visage de ton compagnon en gros plan.',
      'Pendant une action, il recule juste assez pour qu’on voie son geste : il tend l’oreille, réfléchit sous un point d’interrogation, tape au clavier, fait coucou, prend des notes ou saute de joie.',
      'Chaque objet apparaît dans un petit nuage, façon bande dessinée.',
      'Même compagnon partout : bulle, accueil, plein écran, barre d’appel et réglages.'
    ],
    majeure: true
  },
  {
    version: '0.7.9',
    date: '2026-12-02',
    titre: 'Chaque projet garde son compte, et la limite ne t’arrête plus',
    texte: 'Avec deux comptes Claude, un projet pouvait partir sur le mauvais, et une conversation reprise après un changement de compte se perdait. Chaque projet tourne maintenant sur le sien, et quand un compte atteint sa limite, un autre prend la suite tout seul.',
    points: [
      'Chaque projet travaille sur le compte que tu lui as donné, même quand tu regardes un autre projet.',
      'Limite atteinte : Encre continue sur ton autre compte connecté, sans que tu retapes ton message.',
      'Plus de « No conversation found » : la conversation suit le compte, et repart de tes notes si elle est vraiment perdue.',
      'Ton compagnon ne clignote plus à la fin de chaque boucle.'
    ]
  },
  {
    version: '0.7.8',
    date: '2026-12-02',
    titre: 'En plein écran, ton compagnon se met sur le côté',
    texte: 'En grand, la tête de ton compagnon dépassait du champ et gênait la lecture. Il se tient maintenant en entier dans la marge de droite, à côté de la conversation.',
    points: [
      'En plein écran, ton compagnon est dessiné en pied dans la marge de droite. Il flotte et saute de joie quand c’est fini, comme sur l’accueil.',
      'Le champ et le fil restent dégagés.',
      'Si la fenêtre est trop étroite pour la marge, la petite tête revient au-dessus du champ, comme avant.',
    ],
  },
  {
    version: '0.7.7',
    date: '2026-11-28',
    titre: 'Tes projets en cartes',
    texte: 'La liste des projets (Ctrl+K, ou un clic sur le nom du projet) était devenue trop chargée. Ce sur quoi tu travailles cette semaine s’affiche maintenant en cartes, avec ses sujets juste dessous.',
    points: [
      'Une carte par projet de la semaine, avec ses sujets en puces sur une ligne. « +N sujets » montre les autres.',
      'Le ＋ de chaque carte ouvre un sujet directement dans ce projet : plus de doute sur l’endroit où il part.',
      'Les projets plus anciens sont rangés sur une seule ligne, qui les ouvre en un clic. La recherche les trouve tous, comme avant.',
    ],
  },
  {
    version: '0.7.6',
    date: '2026-11-28',
    titre: 'Nori dessinée à la main, et la bulle ne se perd plus',
    texte: 'Nori la méduse rejoint Tako et Momo : un vrai dessin, qui bouge. Et la bulle revient d’elle-même quand Windows la fait disparaître.',
    points: [
      'Nori a un nouveau dessin, fait à la main : sa cloche se resserre et se relâche, ses filaments ondulent, elle cligne de l’œil.',
      'Les trois avatars sont maintenant dessinés et animés de la même façon, à l’accueil, dans la bulle et dans la barre d’appel.',
      'La bulle disparaissait parfois après « Afficher le bureau », une mise en veille ou une app en plein écran : elle revient maintenant toute seule en quelques secondes, sans passer par l’icône près de l’horloge.',
    ],
  },
  {
    version: '0.7.5',
    date: '2026-11-27',
    titre: 'Tako dessiné à la main, et il bouge',
    texte: 'Tako a un nouveau dessin, fait à la main, comme Momo. Ses bras ondulent, sa tête respire, il cligne de l’œil : partout où il apparaît, c’est le même Tako.',
    points: [
      'À l’accueil, Tako en entier dans le coin : ses huit bras ondulent doucement, et il saute de joie quand un travail est fini.',
      'Dans la bulle, Tako de trois-quarts qui respire et déborde du rond, avec l’anneau de son humeur autour.',
      'En conversation, sa tête guette au-dessus du champ ; le fil et le choix du compte ont son nouveau portrait.',
    ],
  },
  {
    version: '0.7.4',
    date: '2026-11-27',
    titre: 'Tout se règle sous le champ',
    texte: 'Plus besoin de fouiller dans les menus ou les réglages : le compte, ce que l’avatar peut faire seul, le modèle et tes limites sont juste sous le champ. L’en-tête respire, et la liste des projets se replie.',
    points: [
      'Sous le champ : ce que l’avatar peut faire seul (Demander, Modifs auto, Tout auto), le modèle (Auto, Sonnet, Opus) et tes limites, chacun avec une phrase qui explique.',
      'Le choix du compte descend sous le champ lui aussi : son menu n’est plus coupé.',
      'L’en-tête ne garde que le projet, ＋ et ⋯. Le fil que tu viens de quitter se retrouve en tête de la palette.',
      'Dans la palette, les sujets se replient d’un chevron (ou avec ← et →) : seuls ceux du projet ouvert restent dépliés.',
    ],
  },
  {
    version: '0.7.3',
    date: '2026-11-26',
    titre: 'Plusieurs sujets en parallèle, et un Momo dessiné à la main',
    texte: 'Tu peux de nouveau passer d’un sujet à l’autre sans rien perdre et voir tous tes projets d’un coup. Et Momo a enfin son vrai dessin, fait à la main.',
    points: [
      'La palette montre tous tes projets, chacun avec ses sujets, du plus récent au plus ancien.',
      '« Nouveau sujet » te dit dans quel projet il part, et tu peux en choisir un autre.',
      '« ← Sujet » te ramène au fil que tu viens de quitter, et Ctrl+Tab bascule entre tes derniers fils.',
      'Tu peux demander à l’avatar d’ouvrir un nouveau sujet dans un autre projet.',
      'Momo est dessiné à la main : il respire, agite ses branchies et cligne des yeux, et dans la bulle il passe la tête et le bras par-dessus le bord.',
    ],
  },
  {
    version: '0.7.2',
    date: '2026-11-26',
    titre: 'Changer de compte ne fige plus la bulle',
    texte: 'Passer sur un compte qui a un autre avatar laissait la bulle bloquée, impossible à cliquer. Et Nori et Momo passent eux aussi en 2D, chacun avec sa tête.',
    points: [
      'La bulle reste cliquable quand tu changes de compte.',
      'Nori et Momo ont leur version 2D, avec leur visage et leur couleur : on les reconnaît dans la bulle, sur l’accueil et dans l’appel vocal.',
      'Dans Réglages → Comptes, tu choisis l’avatar d’un compte d’après son visage, plus d’après son nom.',
      'Le visage de l’avatar apparaît aussi dans le fil et dans le choix du compte, en haut du panneau.',
    ],
  },
  {
    version: '0.7.1',
    date: '2026-11-26',
    titre: 'Le nouveau Tako partout, et rien qui gêne',
    texte: 'La 0.7.0 gardait l’ancien habillage autour du nouvel écran. Tout suit maintenant le même dessin, de la bulle au champ.',
    points: [
      'La bulle montre Tako en 2D, dans son anneau de couleur d’humeur.',
      'Un fond neutre partout, un champ en pilule, et sous le champ le projet où ira ta demande (un clic pour changer).',
      'Les autorisations et les limites passent dans le menu ⋯. Les limites reviennent sous le champ quand elles approchent.',
      'Dans le petit panneau, Tako ne cache plus la fin de la conversation : on clique enfin les réponses proposées.',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-11-26',
    titre: 'Un écran calme, et Tako en vrai poulpe',
    texte: 'Plus de barre ni de cartes de projets : à l’ouverture, une question et le champ. Les projets se retrouvent d’un raccourci, et Tako, redessiné en 2D, monte du coin de l’écran.',
    points: [
      'L’accueil : « Qu’est-ce qu’on fait ? », le champ, et seulement ce qui t’attend ailleurs. Dans Libre, de quoi reprendre tes derniers projets d’un clic.',
      'Les projets et sujets sont dans une palette : ⌘K (Ctrl+K sur Windows) ou un clic sur le nom en haut. En cours, récents, recherche, nouveau sujet ou projet.',
      'En haut, un seul repère (projet › sujet) et « 1 attend » quand un autre projet a besoin de toi.',
      'Tako en 2D : forme noire, grands yeux de cartoon, huit bras. En conversation, sa tête dépasse du champ.',
    ],
    majeure: true,
  },
  {
    version: '0.6.1',
    date: '2026-11-19',
    titre: 'Un compte Claude par projet',
    texte: 'Chaque projet retient le compte qui y travaille, et tu en changes en deux clics. Quand tu rouvres un projet, Encre repasse seul sur son compte.',
    points: [
      'Une pastille en haut du chat montre le compte du projet ; un clic ouvre la liste, un second change de compte.',
      'La barre du plein écran marque d’une pastille de couleur le compte de chaque projet.',
      'Si le fil est déjà long, le menu prévient que l’autre compte le relira en entier.',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-11-19',
    titre: 'Tako dépense moins pour le même travail',
    texte: 'Plusieurs réglages de Claude Code passent en mode économe : les longs fils pèsent moins, les recherches coûtent moins cher et une pause ne fait plus tout relire au prix fort.',
    points: [
      'Les sous-agents, qui lisent et résument pour Tako, tournent sur Sonnet au lieu d’Opus.',
      'Un très long tour se compacte vers 300 k au lieu de grossir jusqu’au million.',
      'Le cache tient une heure, même sur une clé API ou des crédits en plus.',
      'Plus de compactage en arrière-plan ni de suggestions en double : Encre a déjà les siens.'
    ]
  },
  {
    version: '0.5.9',
    date: '2026-11-18',
    titre: 'Barre des projets réparée, plus lisible pour tous',
    texte: "Les projets ne s'affichent plus en double dans la barre du plein écran. Et Encre se lit mieux, au clavier comme en mode sombre.",
    points: [
      'Plus de projets en double dans la barre de gauche quand l’ordre change.',
      'Le champ du chat se repère mieux, et les champs montrent où l’on tape.',
      'Mode sombre : badge Libre, bouton Supprimer et textes gris plus lisibles.',
    ],
  },
  {
    version: '0.5.8',
    date: '2026-11-18',
    titre: 'Plus clair, plus doux, plus sûr',
    texte: 'Un passage complet sur l’ergonomie et le style d’Encre, en petit panneau comme en plein écran.',
    points: [
      'Plein écran : les sujets vivent dans la barre de gauche, avec « Général » et le sujet ouvert surligné. L’en-tête suit la colonne du chat.',
      'Un seul menu ⋯, avec une section pour le sujet ouvert. Supprimer demande toujours une confirmation.',
      'Le lavande de Tako devient la couleur des choix : mode actif, sélection, bouton principal. Ton message s’affiche en lavande clair.',
      'La couleur du projet ne teinte plus que le chat : projets, réglages et outils restent nets.',
      'Des mots plus clairs : « mémoire », « ce tour », « Alléger », « Limite 5 h », « Tout auto ». Et « Lancer Encre avec macOS » sur Mac.'
    ]
  },
  {
    version: '0.5.7',
    date: '2026-11-18',
    titre: 'Des menus ⋯ qui restent à leur place',
    texte: 'Le menu ⋯ du haut ne passe plus sous le choix du sujet, et le ⋯ du sujet ouvre le même menu qu’en haut au lieu du menu du système.',
    points: [
      'Menu ⋯ du haut toujours au premier plan.',
      'Le ⋯ du sujet : Renommer, Ouvrir le dossier, Supprimer, dans le menu d’Encre.'
    ]
  },
  {
    version: '0.5.6',
    date: '2026-11-18',
    titre: 'Un vrai menu de sujets, et du contraste',
    texte: 'Le choix du sujet passe par un menu propre à Encre au lieu du menu du système, et le chat teinté reste lisible : champ, réponses proposées et modes ressortent nettement.',
    points: [
      'Menu des sujets : le sujet en cours, leur nombre, une coche, et « Nouveau sujet » en bas.',
      'Champ de saisie, réponses proposées et choix Demander / Modifs auto / Auto cerclés et contrastés sur la couleur du projet.'
    ]
  },
  {
    version: '0.5.5',
    date: '2026-11-18',
    titre: 'Projets rangés, couleurs et Tako qui ne se perd plus',
    texte: 'Tako ne disparaît plus de l’écran, les sujets se choisissent dans un menu, projets et sujets se renomment, et sur un projet de code Tako vérifie seul ce qu’il vient de modifier.',
    points: [
      'La bulle revient d’elle-même si son affichage plante, si un écran est débranché ou si l’app a été masquée.',
      'En taille normale, les sujets se choisissent dans un menu déroulant ; en plein écran, les projets se replient pour cacher leurs sujets.',
      'Clic droit (ou ⋯) sur un projet ou un sujet : le renommer ou le supprimer.',
      'Sur Mac, la bulle ne reste plus collée à la souris après une action.',
      'Le chat prend une teinte très légère de la couleur du projet.',
      'Sur un projet de code, mode débogage automatique : Tako lance build, typecheck ou tests après chaque modification et corrige jusqu’à ce que ça passe.'
    ]
  },
  {
    version: '0.5.4',
    date: '2026-11-17',
    titre: 'La cohérence de ton Figma, vérifiée à chaque fois',
    texte: 'Dès que tu travailles sur un fichier Figma, Tako vérifie que tout reste cohérent, sans que tu aies à le demander. Il relève le contexte du projet avant d’agir, compare après chaque modification et te dit ce qu’il a contrôlé.',
    points: [
      'Avant d’agir, il relève le vocabulaire, les libellés, les composants et les écrans voisins.',
      'Après chaque modification, il compare : mêmes mots, mêmes composants et icônes, mêmes formats, mêmes états, liens du prototype intacts.',
      'Il corrige les écarts évidents sans casser le prototype et te liste ceux qui demandent ton avis.',
      'Chaque réponse finit par une ligne « Cohérence : » qui dit ce qui a été vérifié.'
    ]
  },
  {
    version: '0.5.3',
    date: '2026-11-12',
    titre: 'Jetons partagés par les sujets',
    texte: 'Un jeton ajouté depuis un sujet restait sur le sujet et Claude ne le recevait jamais. Jetons et comptes Figma vivent maintenant sur le projet, visibles et utilisés depuis tous ses sujets.',
    points: [
      'La page Outils d’un sujet montre les jetons de son projet.',
      'Les jetons et comptes Figma déjà rangés sur un sujet remontent sur le projet au démarrage.'
    ]
  },
  {
    version: '0.5.2',
    date: '2026-11-12',
    titre: 'Un logo à Encre',
    texte: 'Encre a maintenant son propre logo : un carré violet avec un tentacule et ses ventouses. Tako reste le personnage du chat.',
    points: [
      'Nouvelle icône dans le Dock et sur le site.',
      'Le logo remplace la photo de Tako en haut du panneau.'
    ]
  },
  {
    version: '0.5.1',
    date: '2026-11-12',
    titre: 'Une petite bulle pour chaque réponse',
    texte: 'Répondre à un passage ne passe plus par le champ du bas : une petite bulle s’ouvre près du passage, tu écris ta réponse et tu l’ajoutes. Le champ reste libre pour le reste.',
    points: [
      '« Répondre » ouvre une bulle d’écriture juste au-dessus du passage choisi.',
      '« Ajouter » pose ta réponse au-dessus du champ, comme une image jointe. Un clic pour la corriger, ✕ pour la retirer.',
      'Le champ du bas sert à ce qui ne répond à rien de précis, et tout part dans le même message.'
    ]
  },
  {
    version: '0.5.0',
    date: '2026-11-12',
    titre: 'Réponds à plusieurs passages d’un coup',
    texte: 'Quand Tako pose plusieurs questions, tu peux maintenant répondre à chacune dans le même message : tu sélectionnes la première, tu réponds, tu sélectionnes la suivante, et tout part ensemble.',
    points: [
      'Chaque « Répondre » s’ajoute aux précédents au lieu de les remplacer.',
      'Ta réponse reste rangée sous son passage, au-dessus de la saisie, avant l’envoi.',
      'Dans le fil, chaque passage s’affiche suivi de ta réponse.'
    ]
  },
  {
    version: '0.4.9',
    date: '2026-11-12',
    titre: 'La fenêtre de connexion s’ouvre enfin',
    texte: 'En 0.4.8, « Connecter » ne faisait rien : une apostrophe dans un message empêchait la fenêtre de démarrer. C’est réparé, Notion et les autres se connectent pour de vrai.',
    points: [
      'Le bouton « Connecter » de la page Outils ouvre bien sa fenêtre.',
      'Quand tu demandes à Tako de connecter un outil, la fenêtre s’ouvre aussi.'
    ]
  },
  {
    version: '0.4.8',
    date: '2026-11-12',
    titre: 'Tes outils, connectés en un clic',
    texte: 'Notion, Linear, Sentry et les autres se branchent maintenant depuis Encre : un bouton « Connecter », et c’est fait. Tako peut aussi le proposer lui-même au lieu de t’envoyer dans un terminal.',
    points: [
      'Page Outils : chaque outil que Claude Code connaît pour le projet, avec son état (connecté, à connecter) et un bouton « Connecter ».',
      'Ajouter un outil : Notion, Linear, Jira et Confluence, Sentry, Vercel, Stripe, Canva, ou n’importe quel autre par son adresse.',
      'Tako sait connecter un outil quand tu le lui demandes.',
      'Figma et les jetons sont rangés sur la même page.'
    ]
  },
  {
    version: '0.4.7',
    date: '2026-11-10',
    titre: 'Des sujets, des réponses mises en forme',
    texte: 'Un projet se range maintenant en sujets, un par ticket ou par chantier : chacun a sa conversation, et Tako ne relit plus tout le reste à chaque action. Ça consomme beaucoup moins. Les réponses, elles, arrivent enfin mises en forme.',
    majeure: true,
    points: [
      'Sujets : une rangée sous le nom du projet, « ＋ Sujet » pour en ouvrir un. Même dossier, mêmes outils, conversation à part. Tako en ouvre un tout seul quand tu passes à autre chose.',
      'Une longue conversation est rangée d’elle-même : Tako écrit ses notes et repart léger. Un bouton « Ranger » le fait à la demande.',
      'Réponses mises en forme : titres, listes de cases à cocher, tableaux, citations, code à copier, et les images s’affichent dans le fil.',
      'Nouvelle police, Bricolage Grotesque, au choix dans les réglages.',
      'Plein écran : le bord en biais en haut à droite a disparu.'
    ]
  },
  {
    version: '0.4.6',
    date: '2026-11-09',
    titre: 'Des voix bien rangées',
    texte: 'Avec ElevenLabs, l’onglet Voix affichait des dizaines de voix d’un coup. Elles sont maintenant rangées par famille, et la tienne reste en haut.',
    points: [
      'La voix choisie en haut, avec le bouton Tester.',
      'Une famille à la fois : tes voix, ElevenLabs, Gemini, Microsoft.',
      'Recherche et filtre Femmes ou Hommes, six voix visibles puis « Voir les autres ».'
    ]
  },
  {
    version: '0.4.5',
    date: '2026-11-09',
    titre: 'Une voix par avatar',
    texte: 'Tako, Nori et Momo n’ont plus la même voix : chacun garde la sienne, et la voix suit l’avatar du compte connecté.',
    points: [
      'Choix de la voix pour chaque avatar, dans Réglages → Voix.',
      'Deux qualités ElevenLabs : Rapide (réponse quasi immédiate) ou Naturel (plus expressif).',
      'Les nombres sont écrits en toutes lettres sans tirets : « vingt-six » n’est plus lu de travers.'
    ]
  },
  {
    version: '0.4.4',
    date: '2026-11-09',
    titre: 'Il parle vraiment français',
    texte: 'Les voix lisaient « 14:30 » ou « 3e » comme un robot. Tako dit maintenant les chiffres comme toi.',
    points: [
      'Heures, dates, nombres, ordinaux et unités dits à la française (« quatorze heures trente », « troisième »).',
      'Sigles épelés à la française, abréviations développées, accords au féminin.'
    ]
  },
  {
    version: '0.4.3',
    date: '2026-11-09',
    titre: 'Une voix plus douce',
    texte: 'Certaines voix arrivaient trop fort. Le son est maintenant égalisé.',
    points: ['Un compresseur léger sur toutes les voix, y compris l’essai dans les réglages.']
  },
  {
    version: '0.4.2',
    date: '2026-11-09',
    titre: 'Moins d’attente avant la voix',
    texte: 'Les phrases sont préparées en même temps au lieu de l’une après l’autre : la réponse dite suit le texte de près.',
    points: ['Synthèse ElevenLabs en parallèle, rendue dans l’ordre.']
  },
  {
    version: '0.4.1',
    date: '2026-11-09',
    titre: 'Les voix ElevenLabs',
    texte: 'Colle ta clé ElevenLabs : les voix de ton compte (ajoutées, créées, clonées) deviennent celles de Tako.',
    majeure: true,
    points: [
      'Clé vérifiée, voix du compte listées en tête des réglages.',
      'Modèle rapide pour une latence basse, en français.',
      'Crédits épuisés : Tako répond par écrit, jamais avec une voix de rechange.',
      'Le réveil au mot « Tako » est coupé par défaut : il se déclenchait dès qu’on prononçait son nom.'
    ]
  },
  {
    version: '0.4.0',
    date: '2026-11-09',
    titre: 'Tako prend des notes, l’interface respire',
    texte: 'Un projet laissé de côté ne coûte plus cher à reprendre : Tako résume où vous en êtes, puis repart d’une page blanche avec ses notes.',
    majeure: true,
    points: [
      'Nouvelle humeur « notes » : un carnet, un crayon, des lignes d’encre qui s’écrivent.',
      'En-tête réduit à trois boutons (＋, ⋯, ✕) ; plein écran, outils et réglages dans le menu ⋯.',
      'Réglages en trois onglets : Général, Voix, Comptes.'
    ]
  },
  {
    version: '0.3.9',
    date: '2026-11-09',
    titre: 'Économie de tokens',
    texte: 'Une conversation reprise toute la journée finissait par relire des centaines de milliers de tokens à chaque action. Encre surveille maintenant ce que coûte chaque tour.',
    majeure: true,
    points: [
      'Sous chaque réponse : la taille du fil que Claude relit, et le coût estimé du tour.',
      'Un long fil encore en cache garde son modèle (changer de modèle repaierait tout l’historique).',
      'Après 45 minutes sans message, Claude écrit ses notes de reprise et la session suivante part de là.'
    ]
  },
  {
    version: '0.3.8',
    date: '2026-11-09',
    titre: 'Un tri des modèles plus juste',
    texte: 'Un simple « je teste » au milieu d’un gros chantier partait sur Opus. Le tri juge désormais la demande elle-même.',
    points: ['Douze demandes types : douze bons tris sur douze.']
  },
  {
    version: '0.3.7',
    date: '2026-11-09',
    titre: 'Le bon modèle pour chaque demande',
    texte: 'En mode Auto, une question simple part sur Sonnet et un vrai problème sur Opus, sans que tu aies à choisir.',
    majeure: true,
    points: [
      'Réglages → Modèle : Auto, Sonnet, Opus, ou le réglage de Claude Code.',
      'Les suites (« vas-y », « continue ») gardent le modèle d’avant ; pièces jointes et longs messages vont à Opus.',
      'Le reste est tranché en un mot par Haiku, pendant que Claude Code démarre.',
      'Le modèle qui a répondu s’affiche sous la réponse : « Fait en 6 s · Opus ».'
    ]
  },
  {
    version: '0.3.6',
    date: '2026-11-09',
    titre: 'Nori et Momo arrivent',
    texte: 'Chaque compte Claude a son avatar : Tako le poulpe, Nori la méduse ou Momo l’axolotl. Créature, couleurs, nom et ton changent avec lui.',
    majeure: true,
    points: [
      'Choix dans Réglages → Comptes, à droite de chaque compte.',
      'Mêmes humeurs et mêmes gestes pour les trois ; le ton de la réponse suit l’avatar.'
    ]
  },
  {
    version: '0.3.5',
    date: '2026-11-09',
    titre: 'Des réponses toutes prêtes',
    texte: 'Sous chaque réponse, trois choses que tu pourrais lui dire ensuite. Un clic, c’est envoyé.',
    points: ['Proposées par Claude dans la même réponse : aucun appel en plus.']
  },
  {
    version: '0.3.4',
    date: '2026-11-09',
    titre: 'Connecter un autre compte, vraiment',
    texte: 'Le navigateur restait sur le compte de tous les jours. La connexion d’un nouveau compte s’ouvre maintenant dans une fenêtre vierge.',
    points: ['Le code de connexion est lu tout seul, plus de console ni de copier-coller.']
  },
  {
    version: '0.3.3',
    date: '2026-11-08',
    titre: 'Mettre à jour en un clic',
    texte: 'Les mises à jour attendaient qu’on quitte Encre, ce que personne ne fait. Un bouton les installe tout de suite.',
    points: ['Dans les réglages et le menu de l’icône près de l’horloge. Encre se ferme et se rouvre seul.']
  },
  {
    version: '0.3.2',
    date: '2026-11-08',
    titre: 'Plusieurs projets en même temps',
    texte: 'Lance un travail, passe à un autre projet, lances-en un deuxième : rien ne s’arrête. Un point coloré te dit qui travaille et qui attend ton accord.',
    majeure: true,
    points: [
      'Un Claude Code par projet, en parallèle.',
      'Au survol des jauges : ce qui reste, l’heure de remise à zéro, et si ton rythme tiendra.',
      'Plusieurs comptes Claude, on passe de l’un à l’autre sans perdre les conversations.'
    ]
  },
  {
    version: '0.3.1',
    date: '2026-11-07',
    titre: 'Des liens cliquables',
    texte: 'En mode voix, Tako épelait les adresses. Il les donne maintenant en liens, et la voix ne lit que leur nom.',
    points: ['Une adresse écrite seule devient cliquable dans le fil.']
  },
  {
    version: '0.3.0',
    date: '2026-11-07',
    titre: 'Écrire pendant qu’il travaille',
    texte: 'Une idée en route ? Envoie-la sans tout arrêter : Tako la prend entre deux étapes, comme un collègue.',
    majeure: true,
    points: [
      'Répondre à un passage : sélectionne un bout de réponse, clique « Répondre ».',
      'Les jauges des 5 heures et de la semaine sous la saisie.',
      'Première version macOS, et ce site.'
    ]
  },
  {
    version: '0.2.9',
    date: '2026-11-07',
    titre: 'Des voix gratuites et illimitées',
    texte: 'Les voix Microsoft restent proposées même avec une clé Gemini, pour ne jamais tomber à court.',
    points: []
  },
  {
    version: '0.2.4',
    date: '2026-11-06',
    titre: 'Une vraie voix pour Tako',
    texte: 'Avec une clé Google gratuite, Tako parle avec une voix naturelle. Depuis la 0.2.7, on peut même la décrire pour créer la sienne.',
    points: ['Bouton « Tester la voix », création d’une voix sur mesure, respect du quota gratuit.']
  },
  {
    version: '0.2.2',
    date: '2026-11-06',
    titre: 'L’encre qui s’étale',
    texte: 'Le panneau s’ouvre comme une tache d’encre qui part de la bulle. La bulle rebondit, éclabousse, et Tako saute de joie quand c’est fini.',
    points: []
  },
  {
    version: '0.2.0',
    date: '2026-11-06',
    titre: 'Tako a un nom',
    texte: 'Le poulpe vit sa vie au repos : il regarde ailleurs, s’étire, fait coucou. Et le mode Parler arrive : Alt+Maj+E de n’importe où.',
    majeure: true,
    points: [
      'Libre : un brouillon pour les questions rapides, qui crée un projet dès qu’il y a du travail.',
      'Fil gardé, commandes « / », pièces jointes, outils par projet (Figma, jetons).',
      'Installeur Windows, démarrage avec Windows, mises à jour automatiques.'
    ]
  },
  {
    version: '0.1.0',
    date: '2026-11-06',
    titre: 'La première bulle',
    texte: 'Un poulpe qui flotte sur le bureau. Un clic, et c’est Claude Code qui travaille dans ton projet, en te demandant avant chaque action.',
    majeure: true,
    points: ['Projets, hub, carte d’autorisation avec le diff, trois modes (Demander, Modifs auto, Auto).']
  }
];

/** « 9 novembre 2026 ». */
export function dateLisible(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
