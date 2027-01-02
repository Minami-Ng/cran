import { simplifier } from '../calculs/texte'
import type { Exercice, TypeCharge } from './types'
import { TYPES_CHARGE } from './typesCharge'

/** Nom ; muscles, le principal en premier ; autres noms. puis, si besoin, un côté à la fois ou en secondes. */
type Ligne = [nom: string, muscles: string, alias?: string, options?: 'côté' | 'secondes' | 'côté secondes']

/** Les exercices les plus courants, rangés par type de charge. Noms d'usage seulement : aucun contenu de guide. */
const LISTE: Record<TypeCharge, Ligne[]> = {
  barre: [
    ['Développé couché barre', 'pectoraux, triceps, épaules', 'développé couché, bench press'],
    ['Développé incliné barre', 'pectoraux, épaules, triceps', 'incline bench press'],
    ['Développé couché prise serrée', 'triceps, pectoraux', 'close grip bench press'],
    ['Développé militaire barre', 'épaules, triceps', 'développé militaire, overhead press'],
    ['Rowing barre', 'haut du dos, biceps', 'barbell row, rowing'],
    ['Rowing T-bar', 'haut du dos, biceps', 't-bar row'],
    ['Soulevé de terre', 'bas du dos, fessiers, ischios', 'deadlift, sdt'],
    ['Soulevé de terre sumo', 'fessiers, adducteurs, bas du dos', 'deadlift sumo'],
    ['Soulevé de terre barre hexagonale', 'quadriceps, fessiers, bas du dos', 'trap bar'],
    ['Soulevé de terre roumain barre', 'ischios, fessiers, bas du dos', 'soulevé de terre roumain, rdl, romanian deadlift'],
    ['Good morning', 'ischios, fessiers, bas du dos', 'flexion du buste'],
    ['Squat barre', 'quadriceps, fessiers', 'squat, back squat, squat complet'],
    ['Front squat', 'quadriceps, fessiers', 'squat avant'],
    ['Hip thrust barre', 'fessiers, ischios', 'hip thrust, relevé de bassin'],
    ['Curl barre', 'biceps', 'barbell curl'],
    ['Curl au pupitre', 'biceps', 'curl larry scott, preacher curl'],
    ['Barre au front', 'triceps', 'skull crusher'],
  ],
  'barre-guidee': [
    ['Squat Smith', 'quadriceps, fessiers', 'squat barre guidée'],
    ['Développé couché Smith', 'pectoraux, triceps, épaules', 'développé couché barre guidée'],
    ['Développé incliné Smith', 'pectoraux, triceps, épaules', 'développé incliné barre guidée'],
  ],
  halteres: [
    ['Développé couché haltères', 'pectoraux, triceps, épaules', 'dumbbell press'],
    ['Développé incliné haltères', 'pectoraux, épaules, triceps', 'incline dumbbell press'],
    ['Écartés haltères', 'pectoraux', 'dumbbell fly'],
    ['Développé épaules assis haltères', 'épaules, triceps', 'développé épaules'],
    ['Développé Arnold', 'épaules, triceps', 'arnold press'],
    ['Élévations latérales haltères', 'épaules', 'élévations latérales, lateral raise'],
    ['Élévations frontales haltères', 'épaules', 'front raise'],
    ['Rowing haltère un bras', 'haut du dos, biceps', 'dumbbell row', 'côté'],
    ['Rowing haltères, buste appuyé', 'haut du dos, biceps', 'chest supported row'],
    ['Shrugs haltères', 'haut du dos', "haussements d'épaules"],
    ['Curl haltères', 'biceps', 'dumbbell curl'],
    ['Curl marteau', 'biceps, avant-bras', 'hammer curl'],
    ['Curl incliné haltères', 'biceps', 'incline curl'],
    ['Extension nuque haltère', 'triceps', 'overhead triceps extension'],
    ['Goblet squat', 'quadriceps, fessiers', 'squat gobelet'],
    ['Fentes marchées haltères', 'quadriceps, fessiers', 'lunges, fentes marchées', 'côté'],
    ['Fente arrière haltères', 'quadriceps, fessiers', 'reverse lunge', 'côté'],
    ['Split squat bulgare', 'quadriceps, fessiers', 'bulgarian split squat, fente bulgare', 'côté'],
    ['Montée sur banc haltères', 'quadriceps, fessiers', 'step-up haltères', 'côté'],
    ['Soulevé de terre roumain haltères', 'ischios, fessiers, bas du dos', 'rdl haltères'],
    ['Soulevé de terre roumain une jambe', 'ischios, fessiers', 'rdl une jambe', 'côté'],
    ['Swing kettlebell', 'fessiers, ischios', 'kettlebell swing'],
    ['Marche du fermier', 'avant-bras, abdos', 'farmer walk', 'secondes'],
  ],
  machine: [
    ['Développé assis à la machine', 'pectoraux, triceps, épaules', 'chest press'],
    ['Écartés à la poulie', 'pectoraux', 'cable fly'],
    ['Pec deck', 'pectoraux', 'butterfly'],
    ['Tirage vertical', 'haut du dos, biceps', 'lat pulldown, tirage poitrine'],
    ['Tirage horizontal', 'haut du dos, biceps', 'seated row, tirage horizontal poulie basse'],
    ['Rowing à la machine', 'haut du dos, biceps', 'machine row'],
    ['Pull-over à la poulie', 'haut du dos', 'straight arm pulldown'],
    ['Développé épaules à la machine', 'épaules, triceps', 'shoulder press'],
    ['Élévations latérales à la poulie', 'épaules', 'cable lateral raise', 'côté'],
    ['Face pull', 'épaules, haut du dos', 'tirage visage'],
    ['Rotation externe à la poulie', 'épaules', 'coiffe des rotateurs', 'côté'],
    ['Curl à la poulie', 'biceps', 'curl poulie, cable curl'],
    ['Extension triceps poulie, vers le bas', 'triceps', 'pushdown, triceps poulie haute'],
    ['Extension triceps poulie, au-dessus de la tête', 'triceps', 'triceps poulie'],
    ['Crunch à la poulie', 'abdos', 'cable crunch'],
    ['Pallof press', 'abdos', 'anti-rotation', 'côté'],
    ['Presse à cuisses', 'quadriceps, fessiers', 'leg press'],
    ['Hack squat', 'quadriceps, fessiers', 'squat machine'],
    ['Leg extension', 'quadriceps', 'quadriceps machine'],
    ['Leg curl allongé', 'ischios', 'leg curl'],
    ['Leg curl assis', 'ischios', 'seated leg curl'],
    ['Abducteurs à la machine', 'fessiers', 'abduction'],
    ['Adducteurs à la machine', 'adducteurs', 'adduction'],
    ['Extension de hanche à la poulie', 'fessiers', 'kickback', 'côté'],
    ['Mollets debout à la machine', 'mollets', 'mollets à la machine, standing calf raise'],
    ['Mollets assis à la machine', 'mollets', 'seated calf raise'],
    ['Mollets à la presse', 'mollets', 'calf press'],
  ],
  'poids-du-corps': [
    ['Tractions pronation', 'haut du dos, biceps', 'tractions, pull-up'],
    ['Tractions supination', 'haut du dos, biceps', 'chin-up'],
    ['Tractions prise neutre', 'haut du dos, biceps', 'neutral grip pull-up'],
    ['Dips', 'pectoraux, triceps, épaules', 'dips parallèles'],
  ],
  assiste: [
    ['Tractions assistées', 'haut du dos, biceps', 'traction machine, assisted pull-up'],
    ['Dips assistés', 'pectoraux, triceps, épaules', 'assisted dips'],
  ],
  'sans-charge': [
    ['Pompes', 'pectoraux, triceps, épaules', 'push-up'],
    ['Pompes serrées', 'triceps, pectoraux', 'pompes diamant'],
    ['Dips sur banc', 'triceps', 'bench dips'],
    ['Tractions australiennes', 'haut du dos, biceps', 'rowing inversé, inverted row'],
    ['Suspension à la barre', 'avant-bras, haut du dos', 'dead hang', 'secondes'],
    ['Extension au banc à lombaires', 'bas du dos, fessiers', 'hyperextension'],
    ['Superman', 'bas du dos', 'extension du dos au sol'],
    ['Planche', 'abdos', 'gainage, plank', 'secondes'],
    ['Planche latérale', 'abdos', 'gainage latéral, side plank', 'côté secondes'],
    ['Hollow hold', 'abdos', 'gainage creux', 'secondes'],
    ['Crunch', 'abdos', 'abdominaux'],
    ['Russian twist', 'abdos', 'rotation du buste'],
    ['Relevés de jambes suspendu', 'abdos', 'hanging leg raise'],
    ['Relevés de jambes au sol', 'abdos', 'leg raise'],
    ['Roue abdominale', 'abdos', 'ab wheel'],
    ['Dead bug', 'abdos', 'insecte mort'],
    ['Mountain climbers', 'abdos', 'grimpeur'],
    ['Squat au poids du corps', 'quadriceps, fessiers', 'air squat'],
    ['Fentes au poids du corps', 'quadriceps, fessiers', 'bodyweight lunge', 'côté'],
    ['Chaise contre un mur', 'quadriceps', 'wall sit', 'secondes'],
    ['Nordic curl', 'ischios', 'nordic ham'],
    ['Pont fessier', 'fessiers, ischios', 'glute bridge'],
    ['Mollets debout au poids du corps', 'mollets', 'bodyweight calf raise'],
    ['Saut sur caisse', 'quadriceps, fessiers', 'box jump'],
    ['Saut vertical', 'quadriceps, mollets', 'cmj'],
    ['Saut en longueur', 'fessiers, quadriceps', 'broad jump'],
  ],
}

const decouper = (texte: string) => texte.split(', ').filter(Boolean)

/** Bibliothèque de base. Un exercice n'entre dans la base du téléphone que lorsqu'on le choisit. */
export const BIBLIOTHEQUE: Exercice[] = Object.entries(LISTE).flatMap(([type, lignes]) =>
  lignes.map(([nom, muscles, alias = '', options = '']) => {
    const typeCharge = type as TypeCharge
    const [groupe, ...autresGroupes] = decouper(muscles)
    return {
      // L'identifiant ne dépend que du nom : le même exercice garde le même d'un appareil à l'autre.
      id: `bib-${simplifier(nom).replace(/[^a-z0-9]+/g, '-')}`,
      nom,
      alias: decouper(alias),
      groupe: groupe!,
      ...(autresGroupes.length > 0 && { autresGroupes }),
      typeCharge,
      mesure: options.includes('secondes') ? 'secondes' : 'reps',
      parCote: options.includes('côté'),
      pas: TYPES_CHARGE[typeCharge].pas,
    } satisfies Exercice
  }),
)

const nomsDe = (e: Exercice) => [e.nom, ...e.alias].map(simplifier)

/** Le même exercice dans la bibliothèque, même sous un autre nom. */
export function connuDeLaBibliotheque(exercice: Exercice): Exercice | undefined {
  const noms = nomsDe(exercice)
  return BIBLIOTHEQUE.find((e) => e.id === exercice.id || nomsDe(e).some((nom) => noms.includes(nom)))
}

/** Exercices de la bibliothèque qu'on n'a pas encore, même sous un autre nom. */
export function horsDeMaListe(miens: Exercice[]): Exercice[] {
  // L'identifiant compte aussi : un exercice de la bibliothèque a pu être renommé.
  const connus = new Set(miens.flatMap((e) => [e.id, ...nomsDe(e)]))
  return BIBLIOTHEQUE.filter((e) => ![e.id, ...nomsDe(e)].some((nom) => connus.has(nom)))
}
