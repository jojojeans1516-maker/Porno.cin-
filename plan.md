# Plan — porno.pro.ciné

## Objectif
Créer une plateforme vidéo gratuite, responsive et réservée aux adultes. Les visiteurs accèdent à une galerie publique et regardent les vidéos publiées après une vérification d’âge ; le propriétaire dispose d’un espace privé pour gérer les vidéos et consulter la fréquentation.

## Approche d’implémentation
- Frontend React + TypeScript + Tailwind, routes `/` pour la vitrine et `/dashboard` pour l’espace propriétaire.
- Backend Express/tRPC + Drizzle/MySQL pour les vidéos, visites, signalements et permissions.
- Authentification Manus OAuth déjà fournie par le starter ; les mutations de gestion restent protégées.
- Phase initiale : données de démonstration côté interface afin de rendre le Preview immédiatement lisible. Les tables et procédures sont préparées pour brancher la persistance réelle.
- Les fichiers vidéo et miniatures devront utiliser le stockage objet Manus via adresses stables `/manus-storage/...`; aucune vidéo lourde ne sera ajoutée au dépôt Git.
- Vérification d’âge côté client avec consentement explicite et mémorisation locale ; rappel visible que le propriétaire doit publier uniquement du contenu légal et consensuel.
- Les statistiques affichées sont des indicateurs de fréquentation agrégés et non des données personnelles détaillées.

## Design
### Styles explorés
- **Cinéma nocturne éditorial — probabilité 0,07** : interface noire, accents corail et typographie magazine inspirée des salles de projection.
- **Néon club minimal — probabilité 0,05** : contraste violet électrique, cartes brillantes et énergie plus ludique.
- **Galerie monochrome premium — probabilité 0,08** : noir et crème, rythme calme et présentation quasi artistique.

### Style retenu : cinéma nocturne éditorial
**Mouvement de design :** magazine de cinéma indépendant + interface de streaming premium, avec une tension entre obscurité immersive et accents corail chaleureux.

**Principes :** priorité à la lisibilité des contenus ; hiérarchie éditoriale forte ; espaces respirants et surfaces sombres ; contrôles discrets mais très visibles au clavier et au mobile.

**Philosophie des couleurs :** le fond encre réduit la distraction pendant le visionnage ; le corail `#ff6b5c` sert de signature mémorable pour les actions et les indicateurs ; le sable `#f4eee7` humanise la marque ; le violet fumé réserve une profondeur aux surfaces secondaires.

**Paradigme de mise en page :** bandeau de navigation compact, grand hero éditorial asymétrique, rails horizontaux de vidéos, puis tableau de bord en panneaux latéraux plutôt qu’une grille uniforme centrée.

**Éléments signature :** monogramme `P` dans un cadre de viseur ; badge `18+` corail ; ligne de film perforée utilisée comme séparateur décoratif ; étiquettes de durée en capsule.

**Interaction :** chaque carte vidéo révèle sa durée et son bouton lecture au survol ; les actions sensibles (publier, supprimer, signaler) demandent une confirmation claire ; les états de chargement utilisent des transitions courtes, jamais de clignotements.

**Animation :** apparition douce du hero (300 ms), glissement discret des rails horizontaux, halo corail au focus ; aucune animation automatique dans le lecteur et respect de `prefers-reduced-motion`.

**Typographie :** `Space Grotesk` pour les titres et chiffres de dashboard ; `Inter` pour les textes fonctionnels ; les titres sont serrés et en casse normale, avec une micro-étiquette monospace pour les métadonnées.

**Essence de marque :** « Le cinéma adulte, présenté avec une vraie direction éditoriale. » Personnalité : nocturne, directe, responsable.

**Voix :** les titres sont courts et assurés ; les CTA sont explicites ; les mentions de sécurité sont calmes et non moralisatrices. Exemples : « Voir la sélection » et « Publiez seulement ce que vous avez le droit de publier. »

**Wordmark & logo :** un `P` géométrique dans un viseur carré, suivi du mot-symbole `porno.pro.ciné` en graisse moyenne avec le point comme repère visuel.

**Couleur propriétaire :** corail incandescent `#ff6b5c`.

## Parcours principaux
1. Le visiteur arrive sur `/`, voit l’avertissement adulte et doit confirmer avoir 18 ans ou plus.
2. Il parcourt les vidéos publiées, ouvre une fiche avec lecteur, description, durée et bouton de signalement.
3. Le propriétaire sélectionne « Espace propriétaire », se connecte via Manus OAuth, consulte ses chiffres et gère les vidéos.
4. Le propriétaire peut ajouter un brouillon, renseigner titre/description/URL de vidéo/miniature, publier ou retirer une vidéo.
5. Toute personne peut signaler un contenu problématique ; le propriétaire voit les signalements dans le dashboard.

## Structure prévue
- `client/src/pages/Home.tsx` : vitrine, gate d’âge, rails de vidéos et lecteur.
- `client/src/pages/Dashboard.tsx` : statistiques, bibliothèque, formulaire vidéo et signalements.
- `client/src/components/VideoCard.tsx` et `AgeGate.tsx` : primitives visuelles réutilisables.
- `client/src/index.css` : thème cinéma nocturne, responsive et accessibilité.
- `drizzle/schema.ts` : tables `videos`, `visits`, `reports` en plus de `users`.
- `server/db.ts` : requêtes de vidéos, statistiques et signalements.
- `server/routers.ts` : procédures publiques de lecture/signalement et procédures protégées du propriétaire.
- `public/manus-routes.json` : déclaration des routes applicatives.
