import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { BaseCran } from './base/base'
import { EcranDeSecours } from './composants/EcranDeSecours'
import './styles.css'

const base = new BaseCran()

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <EcranDeSecours>
      <App base={base} />
    </EcranDeSecours>
  </StrictMode>,
)
