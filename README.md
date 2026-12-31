<h1><picture><source media="(prefers-color-scheme: dark)" srcset="docs/logo-sombre.svg"><img src="docs/logo.svg" alt="Ikra" height="72"></picture></h1>

**La nouvelle façon d'apprendre : avec ton IA, sur ton propre projet.**

*Ikra* (اقرأ) veut dire « lis » en arabe : le premier pas pour apprendre et comprendre.

Les vidéos de dix heures et les cours qu'on ne finit jamais, on connaît. Ikra est un simple dossier. Tu l'ouvres avec ton IA, et elle devient ton coach, ton prof et ton atelier. Peu importe ce que tu veux apprendre, elle s'adapte à toi.

![Le tableau de bord : un objectif, ce qui est prouvé, la prochaine activité et un petit fennec qui fête une réussite](docs/accueil.png)

## Commencer

1. Récupère le dossier : `git clone https://github.com/DocteurSEO/ikra.git ilearn`, ou le bouton **Code → Download ZIP**.
2. Ouvre-le avec ton agent IA : Claude Code, Codex, Gemini CLI, Cursor ou un autre.
3. Écris : **bonjour**.

Ton IA te pose quelques questions, choisit un vrai projet avec toi, et prépare ta première activité. Si elle a besoin d'installer un outil, elle te demande d'abord.

Envie de voir avant ? `bun outils/ui.ts demo` (ou `node outils/ui.ts demo`). Pour Monaco et la 3D, lance avant `npm install --ignore-scripts` dans `outils/`.

## Ce que ça change

- **Un objectif, et une vraie fête.** Ton tableau de bord montre ton but, ce que tu as déjà prouvé et le prochain pas. Quand l'objectif est atteint, ça se fête.
- **Un compagnon.** Un petit fennec grandit avec les compétences que tu prouves. Il ne te reproche jamais une absence. Tu peux le nommer, ou le masquer.
- **Une interface qui s'adapte à toi.** Mode clair ou sombre, couleurs de GitHub, de VS Code ou les tiennes. Texte plus grand, nouvel outil : demande à ton IA, elle change l'atelier pour toi.
- **Un vrai projet dès le premier jour.** Le tien. Le programme, c'est ton projet découpé en étapes.
- **La forme qui te convient.** Quiz, cartes de révision, dictée, bug à réparer, page web en direct, jeu en 2D, scène en 3D, geste à faire de tes mains, oral enregistré : ton IA fabrique ce qu'il te faut, quand il le faut.
- **Un niveau qui ne ment pas.** Il se calcule à partir de ce que tu réussis sans aide, puis à nouveau des semaines plus tard. Ni toi ni l'IA ne pouvez l'écrire à la main.
- **Ton projet en ligne, gratuitement.** Demande à ton IA de le publier : elle réserve ton adresse, te montre ce qui va partir et attend ton oui. L'équipe Ikra accepte chaque nouvelle adresse à la main ; il y a 100 places.
- **Des indices avant les réponses.** L'IA n'écrit pas à ta place ce que tu es venu apprendre.
- **Une mémoire qui t'appartient.** Tout tient dans des fichiers lisibles, sur ta machine. Tu changes d'IA, ton parcours te suit.

| | |
|---|---|
| ![Un éditeur de code, un pari sur le résultat, puis l'exécution](docs/pratiquer.png) | ![Une carte de révision en espagnol](docs/cartes.png) |
| ![Un jeu 2D où l'on trie des pains à la main](docs/jeu-2d.png) | ![Une scène 3D qui compare trois programmes](docs/jeu-3d.png) |

## Ce qu'il te faut

- Un agent IA capable de lire des fichiers. C'est lui qui a un compte ou un abonnement ; Ikra n'ajoute **ni clé API, ni inscription, ni frais**.
- [Bun](https://bun.com) ou [Node](https://nodejs.org) 22.18 et plus, pour l'atelier. Sans eux, ton IA t'accompagne quand même, dans la conversation.

Dans l'atelier, JavaScript, Python et C s'exécutent directement dans le navigateur. Pour les autres langages, ton IA t'aide à utiliser les vrais outils.

## Comment c'est rangé

```
AGENTS.md     la porte d'entrée : dit à l'IA quoi lire, et rien de plus
equipe/       les rôles : coach, concepteur, tuteur, examinateur, outilleur
outils/       l'atelier et ses widgets, la mémoire
exemple/      dix activités de démonstration, avec une apprenante inventée
apprenant/    toi : ton but, ton projet, tes preuves (créé au premier lancement)
```

Ton IA ne relit jamais tout. Elle ouvre un index, trouve ce qu'il lui faut, et garde sa concentration pour toi. Les widgets se combinent par écrans, et elle peut en fabriquer de nouveaux rien que pour toi.

## Tes données

`apprenant/` reste sur ta machine et git l'ignore. En revanche, ta conversation passe par le service d'IA que tu utilises : n'y mets rien que tu ne veux pas lui confier.

Si tu publies un projet, seuls les fichiers que tu as approuvés partent sur `ikra.gogokodo.com`, et tout le monde peut les voir. Chaque envoi passe un contrôle automatique ; une page qui ressemble à un piège attend l'accord de l'équipe. Ton profil, tes preuves et ton journal ne partent jamais. Sans nouvelles de toi pendant 90 jours, le site est effacé ; tes fichiers restent chez toi.

## Où on en est

Version 0.3, toute jeune. L'atelier est testé dans Chrome sur macOS ; Windows, Linux, Firefox et Safari ne le sont pas encore. Personne n'a encore mesuré si on apprend mieux avec Ikra. Si tu l'essaies, [raconte-nous](https://github.com/DocteurSEO/ikra/issues) ce qui t'a aidé et ce qui t'a perdu.

Pourquoi des indices plutôt que des réponses ? Dans [une étude sur près de 1 000 lycéens](https://pmc.ncbi.nlm.nih.gov/articles/PMC12232635/), une IA sans garde-fou améliorait l'entraînement mais faisait baisser l'examen passé sans elle.

<details>
<summary>Tester le code</summary>

```
bun test outils/ikra.test.ts
bun outils/essai-chrome.ts      # code, langages, sécurité
bun outils/essai-interface.ts   # navigation, réglages, contrastes
bun outils/essai-progres.ts     # tableau de bord, objectifs, compagnon
bun outils/essai-widgets.ts     # cartes, dictée, ordre, page web, geste, oral
```

</details>

## Licence

[MIT](LICENSE). Sers-t'en, modifie-le, partage-le.
