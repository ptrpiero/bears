import type { Landing } from '../content';

export default {
  title: "Entraînement auditif gratuit en ligne | Bears",
  description: "Travaille ton oreille relative avec des intervalles et des degrés de la gamme. Chante avec un suivi de justesse en direct, un piano et un accordeur vocal.",
  imageAlt: "L’ours de Bears avec son casque. Formation de l’oreille et chant.",
  heading: "Exerce ton oreille avec les intervalles, les degrés de la gamme et le chant",
  intro: "Quel écart sépare deux notes ? Sur quelle note la mélodie se pose-t-elle ? Développe ton oreille relative en écoutant et en chantant. C’est gratuit et sans inscription.",
  languages: "Langues",
  open: "Ouvrir Bears",
  start: "Commencer les exercices",
  source: "Code source de Bears sur GitHub",
  sections: {
    intervals: [
      "Reconnais les intervalles à l’oreille",
      "Écoute deux notes qui se suivent en montant ou en descendant, ou qui sonnent ensemble. Identifie l’intervalle ascendant, descendant ou harmonique, puis reproduis-le au piano en partant d’une autre note.",
    ],
    functional: [
      "Travaille l’oreille fonctionnelle",
      "Une courte cadence installe la tonalité. Reconnais ou chante les degrés de la gamme en majeur et en mineur, puis écoute leur résolution vers la tonique. Essaie aussi les degrés chromatiques, les mélodies et les accords.",
    ],
    singing: [
      "Chante les intervalles juste",
      "Écoute la note de départ et chante la note demandée. Le guide indique en direct si tu chantes trop haut ou trop bas et de combien de cents. Choisis un type de voix, règle ton étendue vocale ou mesure-la en chantant tes notes extrêmes.",
    ],
    voice: [
      "Échauffe et travaille ta voix",
      "Suis un échauffement guidé de quelques minutes, de la respiration à une gamme de cinq notes. Essaie ensuite des exercices courts comme Note tenue, Gamme, Arpèges et Sauts, et vois ta voix se dessiner sur les notes. Tout reste dans ton étendue vocale.",
    ],
    progress: [
      "Reviens sur tes difficultés",
      "Les intervalles qui te posent problème reviennent plus souvent. Quand tu les maîtrises, Bears te propose de passer au niveau suivant. Choisis tes intervalles ou tes degrés et consulte tes statistiques pour suivre tes progrès et tes jours de pratique consécutifs.",
    ],
    tools: [
      "Piano et accordeur vocal en ligne",
      "Joue deux des 88 touches pour voir le nom des notes et l’intervalle qui les sépare. Tiens une note en chantant et observe la courbe de l’accordeur pour repérer les variations de hauteur.",
    ],
    privacy: [
      "Entraîne-toi hors ligne",
      "Installe Bears comme application web. Tes progrès restent sur ton appareil, qui analyse le son du micro sans le conserver ni le transmettre. Bears est disponible en six langues.",
    ],
  },
  questions: "Questions fréquentes",
  faq: {
    interval: [
      "Qu’est-ce qu’un intervalle musical ?",
      "C’est l’écart de hauteur entre deux notes. De Do au Mi supérieur, on entend une tierce majeure. De Do au Sol supérieur, une quinte juste.",
    ],
    relative: [
      "Qu’est-ce que l’oreille relative ?",
      "C’est la capacité à situer une note par rapport à une autre ou à la tonalité. Elle permet de reconnaître une mélodie même si on la chante plus haut.",
    ],
    practise: [
      "Comment développer mon oreille relative ?",
      "Joue une note, chante une quinte juste au-dessus et vérifie au piano. Change de note de départ et cherche à retrouver le même écart.",
    ],
    functional: [
      "Qu’est-ce que l’entraînement auditif fonctionnel ?",
      "On apprend à entendre le rôle de chaque note dans une tonalité. En Do majeur, par exemple, le Si a tendance à monter vers le Do.",
    ],
    difference: [
      "Quelle différence entre intervalle et degré ?",
      "Un intervalle mesure l’écart entre deux notes. Un degré indique la place d’une note dans la gamme. Mi est le troisième degré de Do majeur et le cinquième de La mineur.",
    ],
    singing: [
      "Bears peut-il m’aider à chanter juste ?",
      "Oui. Ajuste ta voix à l’aide du guide, puis recommence sans regarder. Compare la note chantée à la note de référence.",
    ],
    frequency: [
      "À quelle fréquence faut-il s’entraîner ?",
      "Essaie cinq minutes par jour. Concentre-toi sur quelques intervalles ou degrés et fais une pause quand ton attention baisse.",
    ],
    reading: [
      "Faut-il savoir lire la musique ?",
      "Non. Écoute les notes et choisis une réponse ou chante. Pas besoin de partition.",
    ],
    microphone: [
      "Faut-il un micro ?",
      "Seulement pour évaluer le chant, faire les exercices de la section Voix, mesurer ton étendue vocale et utiliser l’accordeur. L’échauffement peut se faire sans micro. Un casque évite que le micro capte la note de référence.",
    ],
    devices: [
      "Quels appareils et navigateurs puis-je utiliser ?",
      "Utilise une version récente de Chrome, Safari, Firefox ou Edge sur téléphone, tablette ou ordinateur. L’installation et l’accès au micro dépendent du navigateur.",
    ],
    offline: [
      "Puis-je m’entraîner sans connexion ?",
      "Oui. Ouvre d’abord Bears en ligne et laisse l’application se charger entièrement. Tu pourras ensuite la rouvrir hors ligne sur le même appareil tant que le navigateur conserve ses données.",
    ],
    price: [
      "Bears est-il entièrement gratuit ?",
      "Oui. Le code source est ouvert et il n’y a ni publicité, ni abonnement, ni inscription.",
    ],
  },
} satisfies Landing;
