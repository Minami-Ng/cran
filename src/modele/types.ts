/** Description des données enregistrées par l'app. Toutes les charges sont en kg. */

/** Date sans heure, au format AAAA-MM-JJ, dans le fuseau du téléphone. */
export type DateJour = string

/** Heure du téléphone, au format HH:MM. */
export type Heure = string

export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const
export type Jour = (typeof JOURS)[number]

export type TypeCharge =
  | 'barre'
  | 'barre-guidee'
  | 'halteres'
  | 'machine'
  | 'poids-du-corps'
  | 'assiste'
  | 'sans-charge'

export type Mesure = 'reps' | 'secondes'
export type Cote = 'gauche' | 'droite'

export interface Exercice {
  id: string
  nom: string
  /** Autres noms possibles, utiles pour la recherche et l'import. */
  alias: string[]
  /** Muscle principal. Vide si non précisé. */
  groupe: string
  /** Autres muscles qui travaillent. */
  autresGroupes?: string[]
  typeCharge: TypeCharge
  mesure: Mesure
  /** Vrai si l'exercice se fait un côté après l'autre. */
  parCote: boolean
  /** Variation de charge des boutons - et +. */
  pas: number
  /** Facultatif : la série à réussir un jour. */
  objectif?: Objectif
}

/** Une série visée, par exemple 100 kg x 5. Même convention de charge que l'exercice. */
export interface Objectif {
  charge?: number
  /** Reps ou secondes selon l'exercice. */
  quantite: number
}

/** Un exercice tel qu'il est prévu dans une séance. L'ordre est celui de la liste. */
export interface ExercicePrevu {
  exerciceId: string
  series: number
  /** Cible en reps ou en secondes selon l'exercice. min = max si la cible est fixe. */
  cibleMin: number
  cibleMax: number
  /** Texte libre : « RIR 2 », « max »... Affiché seulement, jamais utilisé dans un calcul. */
  effort?: string
  /** Exemple : « 3-1-1-0 ». */
  tempo?: string
  consigne?: string
  chargeDepart?: number
  /** Superset : l'exercice suivant s'enchaîne sans repos (A1 puis A2), sur la même page. */
  enchaineAvecSuivant?: boolean
  /** Vrai si l'exercice gagne une série quand « Sans match » est choisi sur la page de départ. */
  serieEnPlus?: boolean
}

export interface ModeleSeance {
  id: string
  nom: string
  /** Jour où cette séance est proposée. Absent : lu au début du nom (« Lundi dos »). Null : aucun jour, c'est choisi. */
  jour?: Jour | null
  /** Échauffement, une étape par ligne. Il se valide une fois, avant le premier exercice. */
  rappel?: string
  exercices: ExercicePrevu[]
  /** Dernière modification faite dans l'app. Absent = tel qu'importé d'un fichier. */
  modifieLe?: number
}

/** Un exercice dans une séance en cours ou passée. Un même exercice n'y figure qu'une fois. */
export interface ExerciceDeSeance extends ExercicePrevu {
  /** Vrai si l'exercice a été passé ce jour-là. */
  passe?: boolean
  /** Exercice qui a pris sa place en cours de route : celui-ci ne reste que pour ses séries déjà notées. */
  remplacePar?: string
  /** Vrai si `series` compte déjà la série en plus d'une semaine sans match. */
  serieAjoutee?: boolean
}

export interface Seance {
  id: string
  date: DateJour
  /** Moment de création, en millisecondes : départage deux séances du même jour. */
  creeLe?: number
  /** Modèle d'origine, s'il y en a un. */
  modeleId?: string
  nom: string
  /** Échauffement repris du modèle, une étape par ligne. */
  rappel?: string
  /** Page de départ validée : elle ne revient pas. */
  echauffementFait?: boolean
  /** Heures choisies par l'utilisateur, jamais calculées. Absentes s'il ne les a pas indiquées. */
  heureDebut?: Heure
  heureFin?: Heure
  note?: string
  /**
   * Copie du modèle au démarrage : ajouter, passer ou remplacer un exercice pendant la séance
   * ne modifie donc jamais le modèle.
   */
  exercices: ExerciceDeSeance[]
  /** Faux tant que la séance est en cours : c'est ce qui permet de la reprendre après une fermeture. */
  terminee: boolean
}

export interface Serie {
  id: string
  seanceId: string
  exerciceId: string
  /** Rang de la série dans la séance, tous exercices confondus : 1, 2, 3... */
  ordre: number
  /** Ce qui est saisi, selon la convention du type de charge. Absent = pas de charge notée. */
  charge?: number
  /** Renseigné si l'exercice se compte en reps. */
  reps?: number
  /** Renseigné si l'exercice se compte en secondes. */
  secondes?: number
  /** Absent = les deux côtés, ou exercice sans côté. */
  cote?: Cote
  echauffement: boolean
  note?: string
}

export interface Pesee {
  /** Une seule pesée par jour : la date sert d'identifiant. */
  date: DateJour
  valeur: number
}

/** Ancien record connu mais sans date : affiché à titre indicatif, jamais dans les courbes. */
export interface Reference {
  id: string
  exerciceId: string
  /** D'où vient l'information, par exemple le nom d'une ancienne app. */
  source: string
  series?: number
  charge?: number
  reps: number
}
