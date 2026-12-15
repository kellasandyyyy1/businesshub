import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Inter with its optical-size axis: big figures get the tighter display cut,
// the way SF Pro does on Apple devices. Bundled, so it works offline.
import '@fontsource-variable/inter/opsz.css'
import './index.css'
import App from './App.jsx'
import { AssistantActionsProvider } from './context/AssistantActionsContext.jsx'
import { BreakpointProvider } from './context/BreakpointContext.jsx'
import { ProfileProvider } from './context/ProfileContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'
import { initDb } from './db/db.js'
// Imported for its side effect: starts listening for the browser's one-time
// install prompt now, before the database opens and the app renders.
import './hooks/usePWAInstall.js'

// Open IndexedDB (writing first-run defaults if new) before the app paints, so pages
// never have to render an "is the database ready?" state.
initDb()
  .catch((err) => {
    console.error('Failed to open the local database', err)
  })
  .finally(() => {
    createRoot(document.getElementById('root')).render(
      <StrictMode>
        <ToastProvider>
          <ProfileProvider>
            <BreakpointProvider>
              <AssistantActionsProvider>
                <App />
              </AssistantActionsProvider>
            </BreakpointProvider>
          </ProfileProvider>
        </ToastProvider>
      </StrictMode>,
    )
  })
