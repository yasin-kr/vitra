import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles/base.css'
import './styles/motion.css'
import './styles/gallery.css'
import './styles/home.css'
import './styles/room.css'
import './styles/artwork.css'
import './styles/transitions.css'
import './styles/finale.css'
import './styles/environment.css'
import './styles/settings.css'
import './styles/catalog.css'
import { startOffline } from './game/offline'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

startOffline()
