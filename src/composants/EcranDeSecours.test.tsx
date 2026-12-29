// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { EcranDeSecours } from './EcranDeSecours'

it('un plantage affiche un message et un bouton, jamais un écran vide', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const Casse = () => {
    throw new Error('test')
  }
  render(
    <EcranDeSecours>
      <Casse />
    </EcranDeSecours>,
  )
  expect(screen.getByRole('button', { name: "Recharger l'app" })).toBeDefined()
})
