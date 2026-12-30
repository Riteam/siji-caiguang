import { createRoot } from 'react-dom/client'
import { App } from './App'
import { scene } from './scene'
import './style.css'

createRoot(document.getElementById('root')!).render(<App scene={scene} />)
