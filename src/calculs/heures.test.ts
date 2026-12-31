import { expect, it } from 'vitest'
import { dureeEnMinutes, formaterDuree, formaterHeure, heureDe } from './heures'

it.each([
  ['18:05', '19:12', 67, '1 h 07'],
  ['18:05', '18:50', 45, '45 min'],
  ['23:30', '00:15', 45, '45 min'], // après minuit
  ['18:05', '18:05', 0, '0 min'],
  ['10:00', '12:00', 120, '2 h 00'],
])('de %s à %s : %i minutes, soit %s', (heureDebut, heureFin, minutes, texte) => {
  expect(dureeEnMinutes({ heureDebut, heureFin })).toBe(minutes)
  expect(formaterDuree(minutes)).toBe(texte)
})

it('sans heure de début ou de fin, pas de durée', () => {
  expect(dureeEnMinutes({ heureDebut: '18:05' })).toBeNull()
  expect(dureeEnMinutes({ heureFin: '18:05' })).toBeNull()
})

it('écrit l’heure du téléphone', () => {
  expect(heureDe(new Date(2026, 0, 6, 9, 5).getTime())).toBe('09:05')
  expect(formaterHeure('09:05')).toBe('09 h 05')
})
