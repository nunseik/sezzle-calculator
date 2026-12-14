import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Calculator } from './components/Calculator'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main>
      <h1 className="visually-hidden">Calculator</h1>
      <Calculator />
    </main>
  </StrictMode>,
)
