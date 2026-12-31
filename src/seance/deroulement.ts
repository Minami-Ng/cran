/** Ordre des exercices pendant une séance. Fonctions pures : aucune ne modifie la liste reçue. */
import type { Cote, Exercice, ExerciceDeSeance, Serie } from '../modele/types'

/** Regroupe les exercices en superset : [[A1, A2], [B], [C]]. */
export function blocs(exercices: ExerciceDeSeance[]): ExerciceDeSeance[][] {
  const resultat: ExerciceDeSeance[][] = []
  let ouvert = false
  for (const exercice of exercices) {
    if (ouvert) resultat.at(-1)!.push(exercice)
    else resultat.push([exercice])
    ouvert = exercice.enchaineAvecSuivant === true
  }
  // Un dernier exercice « enchaîné » avec rien s'accrocherait à celui qu'on ajoute après lui.
  const dernierBloc = resultat.at(-1)
  if (ouvert && dernierBloc) {
    dernierBloc.push({ ...dernierBloc.pop()!, enchaineAvecSuivant: false })
  }
  return resultat
}

/** Position du bloc d'un exercice : indice du bloc, puis bornes dans la liste. */
function localiser(liste: ExerciceDeSeance[][], index: number) {
  let debut = 0
  for (const [rang, bloc] of liste.entries()) {
    if (index < debut + bloc.length) return { rang, debut, fin: debut + bloc.length - 1 }
    debut += bloc.length
  }
  throw new RangeError('Exercice hors de la séance.')
}

/** Page d'un exercice : seul, ou avec les autres exercices de son superset. */
export function pageDe(exercices: ExerciceDeSeance[], index: number) {
  const liste = blocs(exercices)
  return { ...localiser(liste, index), nombre: liste.length }
}

/** Toutes les pages de la séance, dans l'ordre. */
export function pagesDe(exercices: ExerciceDeSeance[]) {
  let debut = 0
  return blocs(exercices).map((bloc) => {
    const page = { debut, fin: debut + bloc.length - 1 }
    debut += bloc.length
    return page
  })
}

/** Repères affichés : A1, A2, B, C... */
export function reperes(exercices: ExerciceDeSeance[]): string[] {
  return blocs(exercices).flatMap((bloc, i) => {
    const lettre = String.fromCharCode(65 + (i % 26))
    return bloc.map((_, j) => (bloc.length > 1 ? `${lettre}${j + 1}` : lettre))
  })
}

/** Regroupe les séries de travail par rang ; une gauche et une droite voisines forment un seul rang. */
export function parRang(series: Serie[]): Serie[][] {
  const rangs: Serie[][] = []
  for (const serie of series.filter((s) => !s.echauffement).sort((a, b) => a.ordre - b.ordre)) {
    const dernier = rangs.at(-1)
    const complete =
      serie.cote && dernier?.length === 1 && dernier[0]!.cote && dernier[0]!.cote !== serie.cote
    if (complete) dernier.push(serie)
    else rangs.push([serie])
  }
  return rangs
}

/** Côté qui reste à faire si la dernière série n'en compte qu'un, sinon null. */
export function coteEnAttente(series: Serie[]): 'gauche' | 'droite' | null {
  const dernier = parRang(series).at(-1)
  if (dernier?.length !== 1 || !dernier[0]!.cote) return null
  return dernier[0]!.cote === 'gauche' ? 'droite' : 'gauche'
}

/** Nombre de séries encore prévues, pour chaque exercice de la séance. */
export function restantes(exercices: ExerciceDeSeance[], series: Serie[]): number[] {
  return exercices.map((prevu) => {
    if (prevu.passe) return 0
    const faites = parRang(series.filter((s) => s.exerciceId === prevu.exerciceId)).length
    return Math.max(0, prevu.series - faites)
  })
}

export interface SerieAFaire {
  index: number
  /** Numéro de la série : 1, 2, 3... */
  rang: number
  cote: Cote | null
}

/**
 * Séries à noter au prochain appui, entre deux positions de la liste. Pour un superset : une par exercice,
 * et seulement les exercices en retard s'ils n'en sont pas tous au même tour. Vide quand tout est fait.
 */
export function prochainTour(
  exercices: ExerciceDeSeance[],
  series: Serie[],
  { debut, fin }: { debut: number; fin: number },
  estSepare: (exerciceId: string) => boolean,
  enPlus = false,
): SerieAFaire[] {
  const aFaire: SerieAFaire[] = []
  for (let index = debut; index <= fin; index++) {
    const prevu = exercices[index]!
    const faites = series.filter((s) => s.exerciceId === prevu.exerciceId)
    const nombre = parRang(faites).length
    // Un côté déjà commencé se finit toujours.
    const enAttente = coteEnAttente(faites)
    if (enAttente) aFaire.push({ index, rang: nombre, cote: enAttente })
    else if (!prevu.passe && (nombre < prevu.series || enPlus)) {
      aFaire.push({ index, rang: nombre + 1, cote: estSepare(prevu.exerciceId) ? 'gauche' : null })
    }
  }
  const tour = Math.min(...aFaire.map((s) => s.rang))
  return aFaire.filter((s) => s.rang === tour)
}

/**
 * Exercice à afficher après une série : le suivant du bloc enchaîné (A1 puis A2 puis A1...),
 * ou le même s'il n'est pas enchaîné ou si tout le bloc est fini.
 */
export function apresSerie(exercices: ExerciceDeSeance[], reste: number[], index: number): number {
  const { debut, fin } = localiser(blocs(exercices), index)
  const taille = fin - debut + 1
  for (let pas = 1; pas <= taille; pas++) {
    const candidat = debut + ((index - debut + pas) % taille)
    if (reste[candidat]! > 0) return candidat
  }
  return index
}

/** Prochain exercice à faire, en revenant au début s'il en reste plus haut. Null si tout est fait. */
export function exerciceSuivant(reste: number[], index: number): number | null {
  for (let pas = 1; pas < reste.length; pas++) {
    const candidat = (index + pas) % reste.length
    if (reste[candidat]! > 0) return candidat
  }
  return null
}

/** Où reprendre une séance après une fermeture de l'app. */
export function indexDeReprise(exercices: ExerciceDeSeance[], series: Serie[]): number {
  const derniere = series.reduce<Serie | null>((a, b) => (!a || b.ordre > a.ordre ? b : a), null)
  const index = exercices.findIndex((e) => e.exerciceId === derniere?.exerciceId)
  const reste = restantes(exercices, series)
  if (!derniere || index < 0) return Math.max(0, reste.findIndex((r) => r > 0))

  const enAttente = coteEnAttente(series.filter((s) => s.exerciceId === derniere.exerciceId))
  const suivant = derniere.echauffement || enAttente ? index : apresSerie(exercices, reste, index)
  return reste[suivant]! > 0 || enAttente ? suivant : (exerciceSuivant(reste, suivant) ?? suivant)
}

/** Monte (-1) ou descend (+1) un exercice. Les exercices enchaînés bougent ensemble. */
export function deplacer(
  exercices: ExerciceDeSeance[],
  index: number,
  sens: -1 | 1,
): ExerciceDeSeance[] {
  const liste = blocs(exercices)
  const { rang } = localiser(liste, index)
  const cible = rang + sens
  if (cible < 0 || cible >= liste.length) return exercices
  ;[liste[rang], liste[cible]] = [liste[cible]!, liste[rang]!]
  return liste.flat()
}

const CIBLE_PAR_DEFAUT = {
  reps: { series: 3, cibleMin: 8, cibleMax: 8 },
  secondes: { series: 3, cibleMin: 20, cibleMax: 20 },
}

/** Ajoute un exercice juste après le bloc de l'exercice affiché. */
export function ajouter(
  exercices: ExerciceDeSeance[],
  index: number,
  nouveau: Exercice,
): ExerciceDeSeance[] {
  const liste = blocs(exercices)
  const rang = liste.length === 0 ? 0 : localiser(liste, index).rang + 1
  liste.splice(rang, 0, [{ exerciceId: nouveau.id, ...CIBLE_PAR_DEFAUT[nouveau.mesure] }])
  return liste.flat()
}

/**
 * La liste à refaire une autre fois. Un exercice remplacé en cours de route disparaît, sauf s'il a été repris, et son
 * remplaçant retrouve le nombre de séries prévu au départ.
 */
export function aRefaire(exercices: ExerciceDeSeance[]): ExerciceDeSeance[] {
  const prevues = new Map<string, number>()
  return exercices.flatMap(({ remplacePar, ...prevu }) => {
    const series = prevues.get(prevu.exerciceId) ?? prevu.series
    if (!prevu.passe || !remplacePar) return { ...prevu, series }
    prevues.set(remplacePar, series)
    return []
  })
}

/**
 * Remplace un exercice en gardant sa place et sa cible. Si des séries sont déjà notées, rien de fait n'est perdu :
 * l'ancien reste dans la séance, seul sur la page d'avant, et le nouveau ne prend que les séries qui restent.
 */
export function remplacer(
  exercices: ExerciceDeSeance[],
  index: number,
  ancien: Exercice,
  nouveau: Exercice,
  faites: number,
): ExerciceDeSeance[] {
  const liste = blocs(exercices).flat()
  const prevu = liste[index]!
  const cible =
    ancien.mesure === nouveau.mesure
      ? {
          series: Math.max(1, prevu.series - faites),
          cibleMin: prevu.cibleMin,
          cibleMax: prevu.cibleMax,
          effort: prevu.effort,
          // Sans cela, « Refaire la dernière » garderait pour toujours la série d'une semaine sans match.
          serieEnPlus: prevu.serieEnPlus,
          serieAjoutee: prevu.serieAjoutee,
        }
      : CIBLE_PAR_DEFAUT[nouveau.mesure]
  const remplacant: ExerciceDeSeance = {
    exerciceId: nouveau.id,
    ...cible,
    enchaineAvecSuivant: prevu.enchaineAvecSuivant,
  }
  if (faites === 0) return liste.with(index, remplacant)

  const garde = { ...prevu, passe: true, remplacePar: nouveau.id, enchaineAvecSuivant: false }
  return liste.with(index, remplacant).toSpliced(localiser(blocs(liste), index).debut, 0, garde)
}
