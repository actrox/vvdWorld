import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import './styles/light-theme.css'
import './styles/notebook.css'
import './styles/workbench-layouts.css'
import './styles/character-pages.css'
import './styles/editorial-workspaces.css'
import { initializeLanguage } from './lib/i18n'

void initializeLanguage().then(() =>
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  ),
)
