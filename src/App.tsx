import ramuneLogo from './assets/ramune.svg'
import { useState } from 'react'
import './App.css'
import Tuner from './Tuner'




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
          <>
            <p className="eyebrow">METRONOME</p>
            <h1>Find your tempo.</h1>
            <p className="description">Keep a steady beat while you practise.</p>

            <div className="tempo-display">
              <span className="tempo-value">120</span>
              <span className="tempo-unit">BPM</span>
            </div>

            <button type="button" className="primary-button" disabled>Metronome coming soon</button>
            <p className="helper-text">Tempo controls and audio playback are coming next.</p>
          </>
        )}
      </section>


      <footer className="app-footer">
      </footer>
    </main>
  )
}




export default App