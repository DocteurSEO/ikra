# Ikra

**La nouvelle façon d'apprendre : avec ton IA, sur ton propre projet.**

*Ikra* (اقرأ) veut dire « lis » en arabe : le premier pas pour apprendre et comprendre.

Les vidéos de dix heures et les cours qu'on ne finit jamais, on connaît. Ikra est un simple dossier. Tu l'ouvres avec ton IA, et elle devient ton coach, ton prof et ton atelier. Peu importe ce que tu veux apprendre, elle s'adapte à toi.

![L'atelier : une consigne, un éditeur de code et son exécution](docs/pratiquer.png)

## Commencer

1. Récupère le dossier : `git clone https://github.com/DocteurSEO/ikra.git ilearn`, ou le bouton **Code → Download ZIP**.
2. Ouvre-le avec ton agent IA : Claude Code, Codex, Gemini CLI, Cursor ou un autre.
3. Écris : **bonjour**.

Ton IA te pose quelques questions, choisit un vrai projet avec toi, et prépare ta première activité. Si elle a besoin d'installer un outil, elle te demande d'abord.

Envie de voir avant ? `bun outils/ui.ts demo` (ou `node outils/ui.ts demo`). Pour Monaco et la 3D, lance avant `npm install --ignore-scripts` dans `outils/`.

## Ce que ça change

- **Un vrai projet dès le premier jour.** Le tien. Le programme, c'est ton projet découpé en étapes.
- **La forme qui te convient.** Exercice, quiz, bug à réparer, jeu en 2D, scène en 3D : ton IA fabrique ce qu'il te faut, quand il le faut.
- **Un niveau qui ne ment pas.** Il se calcule à partir de ce que tu réussis sans aide, puis à nouveau des semaines plus tard. Ni toi ni l'IA ne pouvez l'écrire à la main.
- **Des indices avant les réponses.** L'IA n'écrit pas à ta place ce que tu es venu apprendre.
- **Une mémoire qui t'appartient.** Tout tient dans des fichiers lisibles, sur ta machine. Tu changes d'IA, ton parcours te suit.

| | |
|---|---|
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
exemple/      quatre activités de démonstration
apprenant/    toi : ton but, ton projet, tes preuves (créé au premier lancement)
```

Ton IA ne relit jamais tout. Elle ouvre un index, trouve ce qu'il lui faut, et garde sa concentration pour toi. Les widgets se combinent par écrans, et elle peut en fabriquer de nouveaux rien que pour toi.

## Tes données

`apprenant/` reste sur ta machine et git l'ignore. En revanche, ta conversation passe par le service d'IA que tu utilises : n'y mets rien que tu ne veux pas lui confier.

## Où on en est

Version 0.1, toute jeune. L'atelier est testé dans Chrome sur macOS ; Windows, Linux, Firefox et Safari ne le sont pas encore. Personne n'a encore mesuré si on apprend mieux avec Ikra. Si tu l'essaies, [raconte-nous](https://github.com/DocteurSEO/ikra/issues) ce qui t'a aidé et ce qui t'a perdu.

Pourquoi des indices plutôt que des réponses ? Dans [une étude sur près de 1 000 lycéens](https://pmc.ncbi.nlm.nih.gov/articles/PMC12232635/), une IA sans garde-fou améliorait l'entraînement mais faisait baisser l'examen passé sans elle.

<details>
<summary>Tester le code</summary>

```
bun test outils/ikra.test.ts
bun outils/essai-chrome.ts
```

</details>

## Licence

[MIT](LICENSE). Sers-t'en, modifie-le, partage-le.
