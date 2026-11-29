import ramuneLogo from './assets/ramune.svg'
import { useState } from 'react'
import './App.css'
import Tuner from './Tuner'
import Metronome from './Metronome'




type Mode = 'tuner' | 'metronome'


function App() {
  const [activeMode, setMode] = useState<Mode>('tuner')

  return (
    <main className="app">
      <header className="app-header">
      
        <a className="brand" href={import.meta.env.BASE_URL}>
          <span className="brand-icon" aria-hidden="true">
            <img src={ramuneLogo} width="24" height="34" alt="" />
          </span>
          <span>WonderTune</span>
        </a>

        <nav className="mode-nav">
          <button type="button" className={activeMode === 'tuner' ? 'nav-button active' : 'nav-button'} onClick={() => setMode('tuner')}>TUNER</button>
          <button type="button" className={activeMode === 'metronome' ? 'nav-button active' : 'nav-button'} onClick={() => setMode('metronome')}>METRONOME</button>
        </nav>      
      </header>


      <section className="mode-panel">
        {activeMode === 'tuner' ? (
          <Tuner />
        ) : (
          <Metronome />
        )}
      </section>


      <footer className="app-footer">
      </footer>
    </main>
  )
}




export default App