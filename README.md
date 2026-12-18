# Kookia

Le stock de nourriture de la maison, partagé à deux : **frigo, congélateur, placard, fruits et légumes**. Une application web installée sur l'écran d'accueil de chaque iPhone depuis Safari : elle n'expire jamais et ne demande ni Mac ni compte développeur Apple.

- **Stock** par lieu, avec la date adaptée à chaque produit (date limite, « de préférence », estimée, congélation ou ancienneté).
- **Ajout** par code-barres (Open Food Facts), photo, ticket de caisse, grille de fruits et légumes ou saisie manuelle.
- **Recettes anti-gaspillage** proposées par Claude à partir du stock, et **liste de courses** partagée.
- **Prix et statistiques** : dépensé, consommé, jeté, mois par mois et par catégorie.
- **Historique** des changements sur 90 jours, et **partage en temps réel** entre les deux iPhone (Firebase), même hors ligne.

Tout est gratuit, sauf les fonctions Claude (facultatives, quelques centimes par usage).

## Installation (≈ 25 min, une seule fois)

Il faut un compte Google (Firebase), un compte GitHub, un ordinateur avec git ou GitHub Desktop, et iOS 16.4 ou plus récent.

### Étape 1 — Créer la base Firebase

1. [console.firebase.google.com](https://console.firebase.google.com) → **Créer un projet** (sans Google Analytics).
2. Icône **Web** `</>` → donnez un surnom, sans Firebase Hosting → **Enregistrer**.
3. Copiez le bloc qui commence par `const firebaseConfig = {` et gardez-le (dans Notes).
4. **Authentication** → *Commencer* → *Mode de connexion* → **Anonyme** → *Activer*.
5. **Firestore Database** → *Créer une base de données* → `eur3 (europe-west)` → **mode production**.
6. Onglet **Règles** : remplacez tout par le contenu du fichier `firestore.rules` → **Publier**.

L'offre gratuite « Spark » suffit, sans carte bancaire.

Facultatif : collez ce bloc dans `public/config.js` (champs de `window.FIREBASE_CONFIG`) avant l'étape 2 ; les deux iPhone n'auront alors besoin que du code du foyer. Sinon, laissez ce fichier tel quel : l'app demande la configuration au premier lancement.

### Étape 2 — Mettre l'app en ligne (GitHub Pages)

1. Sur GitHub, créez un dépôt **public**.
2. Envoyez-y le contenu du dossier `kookia` (pas le dossier lui-même), avec `git add -A`, `git commit` et `git push`.
3. **Settings → Pages → Source : GitHub Actions**.
4. Onglet **Actions** : quand « Tests et mise en ligne » est vert (1 à 2 minutes), l'adresse de l'app apparaît dans **Settings → Pages**.

### Étape 3 — Premier iPhone

Ouvrez l'adresse dans **Safari** → **Partager** → **Sur l'écran d'accueil**, puis ouvrez Kookia depuis l'écran d'accueil. Collez le bloc `firebaseConfig`, saisissez votre prénom → **Créer un foyer**, puis **Envoyer** l'invitation à l'autre personne.

### Étape 4 — Second iPhone

Ouvrez le lien de l'invitation dans Safari, ajoutez l'app à l'écran d'accueil et ouvrez-la. Collez le message d'invitation entier, saisissez votre prénom → **Rejoindre le foyer**. Gardez l'invitation (elle est aussi dans **Réglages → Foyer partagé**) pour réinstaller l'app si besoin.

### Étape 5 — Clé Claude (facultatif, sur chaque iPhone)

Créez une clé sur [console.anthropic.com](https://console.anthropic.com) et ajoutez quelques euros de crédit, puis **Réglages → Recettes et photos** → collez la clé. Sans clé, tout fonctionne sauf les recettes, le ticket de caisse et la reconnaissance d'un produit en photo (la lecture de date reste possible, moins précise).

### Étape 6 — Rappel quotidien et pastille

Une app web ne peut pas envoyer de notification une fois fermée. Créez un rappel quotidien « Vérifier le stock » dans l'app **Rappels** d'iOS, et activez **Réglages → Alertes → Afficher sur l'icône** pour la pastille du nombre de produits à consommer vite.

## Utilisation

- **Stock** : filtres par lieu ; sections *Date à compléter* (viande, volaille, poisson, charcuterie et traiteur du frigo : **+3 j**, **+1 sem** ou **+2 sem** sur la ligne en un toucher, ou **Lire les dates**, qui ouvre le premier produit sans date), *Périmés* (date limite dépassée), *À vérifier* (date estimée ou « de préférence » dépassée : souvent encore bon, à regarder), *À consommer vite*, *Oubliés depuis longtemps*, *En stock*. Dans chaque section, ce qui périme le plus tôt vient en premier, puis les produits sans date (ceux qui sont là depuis le plus longtemps d'abord). Chaque ligne montre l'essentiel en clair (« 250 g, au frigo », entamé) ; le compteur donne les jours. Le bandeau du haut compte les produits **à sauver** et mène aux **idées recettes** ; sous le titre, « Synchronisé avec Marie » rappelle avec qui le stock est partagé. Le bouton horloge ouvre l'**historique**.
- **Gestes** : le rond à gauche retire une unité. **Glisser une ligne vers la droite** fait la même chose ; **plus loin** (« Tout consommé (4) » s'affiche), toutes les unités d'un coup. **Vers la gauche**, il montre **Il reste ¾ ½ ¼** (entamé, en un toucher, sans ouvrir la fiche ; en grammes quand on connaît le poids : **750 g · 500 g · 250 g** pour un sachet de 1 kg) et **Jeté**. **Annuler** reste possible quelques secondes.
- **Fiche d'un produit** : le produit en grand (lieu, catégorie, contenance), une carte qui dit jusqu'à quand le consommer avec le nombre de jours (ou **Lire la date** si elle manque), puis les gestes du quotidien : **Consommé**, **Congeler**, **Jeté**, **Entamé ? Il en reste…** et **Remettre sur la liste de courses**. En dessous, **Modifier** (nom, catégorie, date avec **Photo**, nombre, poids, prix) et **Rangement**. La date est un vrai bouton : **Choisir la date** tant qu'il n'y en a pas, sinon la date en toutes lettres (« 27 octobre 2026 ») ; le toucher ouvre le calendrier. Les modifications s'enregistrent toutes seules à la fermeture, avec **Annuler**. Avec plusieurs unités, l'app demande combien ; **Consommé** (une partie ou tout) est noté « a consommé » dans l'historique, comme le geste de la liste. Si l'autre iPhone change le même produit au même moment (une unité consommée, même hors ligne), seul ce que vous avez modifié est enregistré : les deux changements sont gardés, et un produit qu'il a retiré entre-temps n'est pas recréé.
- **Ajouter** : bouton **+** au centre de la barre du bas, 4 choix : **Scanner**, **Ticket de caisse**, **Fruits et légumes** et **Autre produit** (saisie à la main, avec **Photo du produit** et **Code-barres** dans la fiche). L'app propose la catégorie, le rangement et la date d'après le nom (pain : date estimée, 2 jours frais, 7 jours emballé) ; si le nom est inconnu et qu'il y a une clé, elle demande à Claude. Une catégorie ou un rangement corrigé est retenu pour ce produit, sur les deux iPhone. **Vérifiez toujours la date proposée.**
- **Scanner** : **+** → *Scanner*. Le scanner reste ouvert : un bip par produit, la liste se remplit en bas (le même produit deux fois : **+** sur sa ligne ; un pack « 4 x 125 g » compte 4 pots). Un seul produit : **Ouvrir sa fiche** (ou **Terminer**) ouvre sa fiche complète, déjà remplie. Plusieurs : **Vérifier N produits** ouvre une fiche comme pour le ticket : nom, nombre, lieu, décocher ; un code inconnu attend son nom. **Ajouter** range tout d'un coup, avec le code-barres et la photo d'Open Food Facts, et la date adaptée au lieu.
- **Ticket de caisse** : la fiche s'ouvre, puis **Photographier le ticket** propose la photothèque, l'appareil photo ou un fichier ; photographiez le ticket (plusieurs photos s'il est long, jusqu'à une centaine de lignes et plus), puis choisissez-les d'un coup dans la photothèque (10 au plus), vérifiez et validez. Les images des produits suivent : sur une capture de commande en ligne (drive), l'app repère elle-même les images de la colonne de gauche (une ligne de prix ou de remise n'est pas prise pour une image) et les attribue aux articles dans l'ordre, capture après capture, chacune recadrée sur l'emballage ; sur un ticket papier, la photo d'un produit de marque est cherchée sur Open Food Facts pendant la vérification (10 au plus par ticket). Les articles non alimentaires (hygiène, entretien, animaux, sacs…) sont grisés et décochés : ils ne vont ni au stock ni dans les statistiques, sauf si vous les cochez. Claude retrouve les articles de la liste de courses achetés (« Glace » pour « Glace Nutella en pot ») ; décochez « Retirer … de la liste » pour en garder un.
- **Date à l'ajout sans fiche** (ticket, *Tout ranger*, scan en rafale, grille des fruits et légumes) : une seule règle. Congélateur : congelé le jour même ; fruits, légumes et pain : date estimée, où qu'ils soient rangés ; placard : sans date (l'app suit l'ancienneté). Les fruits et légumes déjà préparés (râpés, cuits, épluchés, coupés, prêts à consommer, sous vide) vont au frigo avec la date de l'emballage à compléter, comme la viande : ils ne se gardent pas comme le produit entier (des carottes râpées ne tiennent pas 21 jours). « Lavé » ou « en sachet » ne suffit pas : des pommes de terre lavées ou des carottes en sachet sont entières et gardent leur estimation habituelle.
- **Dates du frigo** : les autres produits du frigo (yaourts, beurre, fromage, œufs…) reçoivent une date estimée « ≈ » en attendant celle de l'emballage. C'est la durée retenue la dernière fois pour ce produit (code-barres, sinon nom), partagée entre les deux iPhone, sinon une durée prudente : lait frais 5 jours, crème et desserts 10, yaourts et fromage 14, œufs 21, beurre 30, autres 5. Saisir la date de l'emballage la remplace (date limite) et l'app retient sa durée depuis l'achat pour la prochaine fois. Une date estimée dépassée met le produit en *À vérifier*, pas en *Périmés*.
- **Fruits et légumes au frais ou non** : chacun a deux durées estimées, au frigo et hors du frigo (pommes : 45 jours au frigo, 14 hors du frigo ; fraises : 3 et 1). Rangés dans **Fruits & légumes**, la fiche demande **Au frigo** ou **Hors du frigo** (proposé selon le produit : carottes au frigo, bananes hors du frigo) ; la grille **Fruits et légumes** du bouton + le propose aussi, ligne par ligne. Changer le rangement recalcule la date estimée, comptée depuis l'ajout, tant qu'elle n'a pas été modifiée à la main. Le catalogue compte 72 fruits et légumes, dont ceux de saison souvent oubliés (endives, navets, betteraves, panais, céleri-rave, potimarron, mâche, kakis…) ; un nom qu'il ne connaît pas se garde ≈ 5 jours hors du frigo et 7 au frigo. Les légumes qu'on garde d'habitude au frais (carottes, poireaux…) comptent déjà « au frigo » dans **Fruits & légumes**, et certains se gardent mieux hors du frigo (pommes de terre, oignons, ail, courges).
- **Nombre, poids, prix** : dans la fiche, le nombre d'unités, le poids de chacune (chiffre, puis **g**, **kg**, **cl** ou **L**) et le prix à l'unité. Le dernier prix payé est proposé. Pour les fruits et légumes, poids total et prix payé sont répartis par pièce.
- **Entamé** : dans la fiche, **Entamé ? Il en reste…**. Quand on connaît le poids ou le volume d'une unité (sachet de pommes de terre de 1 kg, pot de 400 g, bouteille de 75 cl), un **curseur en grammes** (ou en ml) : on le glisse jusqu'à ce qui reste (« ≈ 700 g »), par crans adaptés (50 g pour 1 kg), puis **Enregistrer : il en reste ≈ 700 g** ; la liste affiche alors « Reste ≈ 700 g » à côté de la jauge. Sans poids connu : **¾ ½ ¼** en un toucher. Chaque produit a **deux durées après ouverture**, au frigo et hors du frigo (sauce tomate : 5 jours au frigo ; ketchup : 6 mois au frigo, 1 mois au placard ; moutarde : 1 an et 1 mois ; vin : 5 jours et 2). Pour un produit rangé hors du frigo, la fiche demande **Une fois ouvert : Au frigo / Au placard**, avec la date de chacun ; le frigo est proposé pour ce qui doit être au frais (sauce tomate, lait, crème, compote, jus…) ou s'y garde plus longtemps (ketchup), et laissé au placard, un produit à garder au frais est à finir le lendemain (« À garder au frais : hors du frigo, à finir demain »). En glissant une ligne, c'est le rangement proposé. Changer plus tard un produit entamé de place (placard ↔ frigo) recalcule sa date depuis le jour de l'ouverture ; une date d'emballage plus proche n'est jamais repoussée. Pas de date à raccourcir pour le miel, l'huile, le vinaigre, la pâte à tartiner ou les pâtes ; même durée partout pour la sauce soja ou le café (pas de choix). Le premier aliment nommé compte (« Thon à l'huile » : 2 jours au frigo, comme le thon). Un **sachet de fruits ou légumes** entamé (pommes de terre, oignons, pommes) reste entier : ni frigo, ni date raccourcie ; seuls ceux qu'on coupe (melon, potiron, chou, avocat…) et les légumes déjà préparés suivent les 3 jours au frigo. La part en moins compte comme consommée ; si on jette le reste, seul ce reste compte comme jeté. Une recette cuisinée annonce aussi ce qui reste en grammes (« Pâtes : 200 g → il en reste ≈ 300 g »).
- **Recettes** : le repas **prévu aujourd'hui** dans la Semaine (**Je l'ai cuisiné** en un toucher, ou **Pas ce soir** pour en changer), les produits à utiliser en priorité (à choisir avec une recherche par nom ou catégorie et les lieux : Frigo, Congélateur, Placard, Fruits & légumes), puis une rangée de pastilles : le nombre de personnes, des filtres rapides (**Rapide**, **Léger**, **Végé**, **Batch**) et **Filtres** pour le reste (régime, temps, difficulté, origine ou envie), et le gros bouton **Proposer 5 recettes**. Chaque recette a une vignette (l'emoji du plat) et dit ce qui manque (« Il manque crème », « Tout est dans le stock »). Les filtres restent mémorisés sur l'iPhone (sauf l'envie). *Mes recettes* se range en onglets **Réalisables** (avec le stock, gratuit), **Favoris** et **Toutes** ; les nouvelles arrivent en tête. Sans régime choisi, au moins 2 recettes sur 5 ont de la viande ou du poisson. **J'ai cuisiné** retire les quantités de la recette (200 g d'un paquet de 500 g : le paquet est entamé). Quand plusieurs produits du stock conviennent à un ingrédient, la recette prend celui qui périme le plus tôt ; un produit sans date passe après les produits datés. Un ingrédient déjà sur la liste de courses est reconnu même écrit autrement (majuscules, accents, pluriel, quantité entre parenthèses, ou fruit, légume ou produit courant noté dans une autre langue : « Apples » sur la liste pour « pommes » dans la recette, « Milk » pour « lait »).
- **Semaine** : Recettes → **Semaine** → **Préparer la semaine**. Cochez les jours et les repas (midi, soir), le nombre de personnes, **Restes du soir le lendemain midi** (coche le midi du lendemain de chaque soir) et une séance de batch cooking si vous voulez. Claude répartit le stock sur la semaine (ce qui périme d'abord, achats partagés entre recettes) et regroupe les courses, à ajouter en un toucher (**Ajouter … aux courses**). Le planning est partagé entre les deux iPhone ; chaque repas peut être remplacé (autre recette de Claude ou une de vos recettes) ou retiré, et **J'ai cuisiné** le coche (bouton direct sur le repas du jour, qui dit combien de produits il retire). En haut, une barre montre les repas déjà cuisinés ; chaque repas a la vignette de son plat, les restes sont en pointillés et le jour même porte la pastille **Aujourd'hui**. Les jours passés se replient (« Voir les jours passés ») ; le lendemain du dernier jour, le planning s'efface tout seul et ses recettes restent dans « Mes recettes ». Les filtres de l'écran Idées s'appliquent.
- **À racheter** : en haut des Courses, des pastilles proposent ce que vous avez acheté au moins 2 fois ces 3 derniers mois (2 jours différents) et qui n'est plus en stock ni sur la liste, 8 au plus, du plus souvent acheté au moins souvent. Un toucher l'ajoute à la liste.
- **Courses** : **Scanner le ticket** dans le bandeau ; un seul champ : « 2 lait », « lait x2 » ou « farine 1 kg » (le poids reste dans le nom). *À acheter* est rangé **par rayon** (fruits et légumes, boulangerie, boucherie, crèmerie, épicerie salée et sucrée, surgelés…), dans l'ordre d'un supermarché type ; **Réglages → Ordre des rayons** le met dans l'ordre de votre magasin, pour les deux iPhone. Le rayon vient du nom de l'article (catégorie retenue, sinon devinée ; « Autres » pour l'hygiène et la maison) ; s'il est faux, choisissez-le dans la fiche de l'article : il est retenu pour ce produit. Le panier reste dans l'ordre alphabétique. Sous le titre, « 3 à acheter, 2 dans le panier » (ou l'état de la synchronisation hors ligne). Les articles sont regroupés dans une carte ; l'app signale ce qui est déjà en stock (« Il en reste 6 au placard ») et « Ajouté par Marie » ce que l'autre a ajouté. Dans le panier, chaque article affiche où il sera rangé. Une fois les articles cochés, **Tout ranger dans le stock** les range d'un coup (rangement proposé, à vérifier) ; le bocal d'un article le range seul, avec sa fiche.
- **Stats** : valeur du stock actuel en grand dans le bandeau (par lieu, et ce qui est à consommer vite), puis la période, les filtres (rayon, catégorie, lieu, personne), **Sorti du stock** (consommé et jeté, avec la barre et la part jetée) et **Dépensé** (le total de la période). Le graphique « Dépensé par mois » a un axe gradué en euros ; touchez un mois pour voir ce qui a été dépensé et jeté, ou « Tableau » pour les chiffres de chaque mois. Les produits sans prix ne sont pas comptés.
- **Réglages** (votre initiale, en haut du Stock) : votre profil dans le bandeau (prénom, avec qui le foyer est partagé, **Modifier**), puis **Apparence** (clair, sombre ou comme l'iPhone, et la **langue** : français, anglais, espagnol ou portugais, celle de l'iPhone par défaut), alertes, **Ordre des rayons** des courses, clé Claude et foyer partagé ; le modèle, la synchronisation et « à propos » sont dans la sous-page **Avancé**.

## Limites

- **Pas de notification** quand l'app est fermée : voir l'étape 6.
- **Dates estimées** (fruits et légumes, produits du frigo en attendant la date de l'emballage, congélation) : ce sont des repères, marqués « ≈ ». Vérifiez l'emballage, l'aspect et l'odeur.
- **Durées après ouverture** : indicatives, d'après les étiquettes courantes ; celle imprimée sur l'emballage (« après ouverture, à consommer sous 3 jours ») prime : corrigez la date dans la fiche.
- **Propositions d'après le nom** (catégorie, produit retrouvé dans une recette) : elles peuvent se tromper ; une correction est retenue.
- **Statistiques** : elles commencent à leur mise en place. Un produit a un seul prix, le dernier, et une part entamée est estimée au quart près.
- **Recettes de Claude dans les langues du foyer** : chaque iPhone note sa langue dans le foyer ; Claude écrit les recettes et le planning de la semaine dans toutes ces langues en une fois (un peu plus long et plus cher quand le foyer en a deux), et chaque iPhone les affiche dans la sienne. Une recette qui n'existe pas encore dans la langue de l'iPhone (ancienne recette) est traduite par Claude à son ouverture, puis gardée pour le foyer. Un ancien planning reste dans la langue où il a été préparé.
- **Ticket et photos** : la photo et la liste de courses sont envoyées à Claude ; la photo n'est pas conservée. Vérifiez les prix lus (remises, produits au poids), les abréviations et les packs (« 16 × 125 g » reste un seul produit).
- **Open Food Facts** est incomplet, et la lecture de date sans Claude est moins fiable.
- **Sécurité** : toute personne qui a l'invitation peut voir et modifier vos données.
- **Une app par iPhone** : utilisez toujours celle de l'écran d'accueil, pas Safari.
- **Langues** : toute l'app est traduite (français, anglais, espagnol d'Amérique latine, portugais du Brésil), y compris l'accueil et les messages d'erreur. L'historique s'affiche dans la langue de chaque iPhone (les actions notées avant la version 2.25 restent en français). **Les fruits et légumes du catalogue s'affichent dans la langue de chaque iPhone**, quelle que soit la langue dans laquelle ils ont été enregistrés : « Apples » ajouté sur un iPhone en anglais se lit « Pommes » sur un iPhone en français, dans le stock, la fiche, la recherche, la liste de courses, le rangement, l'historique, les stats et les recettes, y compris pour ceux enregistrés avant la version 2.41. Depuis la version 2.42, c'est aussi le cas d'un **lexique de 423 produits courants** (lait, beurre, yaourt nature, pâtes, riz, farine, jambon blanc, steaks hachés, café moulu, papier toilette, lessive…) : « Milk » se lit « Lait », « Leite » aussi. Il faut le nom exact du catalogue ou du lexique, au pluriel près et avec ou sans accents (« Pommes », « pomme », « Zanahorias », « creme fraiche ») : un nom modifié (« Pommes Gala », « Pommes (1 kg) », « Lait Lactel bio ») reste tel qu'il a été tapé. Un accent tapé compte : « Pâté » reste du pâté, « Pâtes » sont des pâtes. Un nom qui existe dans la langue de l'iPhone reste tel quel, même s'il désigne autre chose dans une autre langue (« Raisins » sur un iPhone en anglais : raisins secs). Ouvrir la fiche sans changer le nom garde le nom d'origine (rien n'est réécrit ni noté dans l'historique). Un même fruit, légume ou produit du lexique enregistré dans deux langues compte pour un seul : une ligne dans « Le plus jeté », dans « À racheter », pas de doublon sur la liste de courses, « déjà en stock » reconnu, et le prix, le rangement, le rayon et la durée retenus servent dans toutes les langues (ceux retenus avant dans une autre langue sont retrouvés). Les autres produits gardent le nom saisi, scanné ou lu ; une photo ou un ticket donne des noms dans la langue de l'iPhone, et la catégorie, le rangement et la durée après ouverture sont reconnus dans les 4 langues. Les prix restent en euros.

## Dépannage

| Message ou symptôme | Solution |
|---|---|
| « Texte non reconnu » à la connexion | Collez le bloc `firebaseConfig` complet, ou le message d'invitation entier. |
| « Activez la connexion Anonyme… » ou « Authentication n'est pas activé » | Étape 1.4. |
| « Base Firestore introuvable » | Étape 1.5. |
| « Accès refusé par Firebase », ou « …pas encore autorisé » (historique, statistiques) | Recollez `firestore.rules` dans Firestore → **Règles** → **Publier** (étape 1.6), puis rouvrez l'app. |
| « Aucun foyer ne correspond à ce code » | Renvoyez l'invitation depuis **Réglages → Foyer partagé**. |
| Ancienne version affichée, écran sans mise en forme, ou « Kookia ne s'est pas chargée » | Fermez l'app (glisser vers le haut dans le sélecteur d'apps), attendez quelques minutes et rouvrez-la, ou touchez **Recharger l'app**. Le stock, enregistré en ligne, n'est pas touché. |
| Tâche rouge dans l'onglet **Actions** de GitHub | Un test a échoué : rien n'est mis en ligne, les iPhone gardent la version précédente. Ouvrez la tâche pour voir lequel. |
| Une modification de l'autre iPhone n'apparaît pas | **Réglages → Avancé → Se reconnecter**, et vérifiez que l'autre iPhone a du réseau. |
| Caméra noire ou refusée | Réglages de l'iPhone → Safari → **Caméra** → Autoriser ; sinon fermez et rouvrez l'app, ou tapez les chiffres du code-barres. |
| « Crédit Claude épuisé » | Ajoutez du crédit sur console.anthropic.com. |

## Code

Vite pour le build, Vitest pour les tests, Firebase pour les données. À chaque envoi sur GitHub, les tests tournent puis le site est construit et mis en ligne ; un test rouge bloque la mise en ligne.

```
src/
  views/            Écrans et fiches (un dossier par écran)
  components/       Éléments d'affichage réutilisables
  data/store/       État partagé, Firebase, synchronisation, historique, statistiques
  data/reference/   Données fixes (catégories, lieux, fruits et légumes, lexique des produits courants, vocabulaire)
  services/         Règles métier et services externes (Claude, Open Food Facts…)
  styles/           Feuilles de style
  sw/               Service worker (hors ligne, mises à jour)
tests/              Tests unitaires et parcours complets sur un iPhone simulé
firestore.rules     Règles de sécurité à coller dans Firebase
```

Sens des dépendances : `views` → `components` → `data/store` → `services` → `data/reference`. Un test vérifie ce sens et refuse les fichiers de plus de 200 lignes.

Le code de l'app (`src/`, `index.html`, `firestore.rules`, configuration) ne contient pas de commentaires : les noms de fichiers, de fonctions et de variables, les tests et ce README le décrivent.

Sécurité : `index.html` déclare une politique de sécurité du contenu (seuls le code de l'app, ses deux scripts de démarrage et les deux bibliothèques du CDN peuvent s'exécuter). Le lecteur de code-barres et la lecture de texte, chargés depuis jsDelivr, sont vérifiés par empreinte (SRI) avant exécution ; changer leur version demande de recalculer l'empreinte (`src/services/device/script-loader.js`). Modifier un script de `index.html` demande de mettre à jour son empreinte dans la politique : `tests/unit/csp.test.js` le signale.

Dépendances : celles de l'app (Firebase, polices) sont fixées à une version exacte dans `package.json` et mises à jour une par une, après lecture de leurs notes de version, avec les tests au vert avant et après. Avec Firebase 13.5.1, `npm audit` ne signale aucune faille.

Avec Node.js 22 ou plus récent : `npm install`, puis `npm run dev` (app en local), `npm test` (tests) ou `npm run build` (site dans `dist/`).

Données produits : © les contributeurs d'Open Food Facts, licence ODbL.
