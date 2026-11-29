import ramuneLogo from './assets/ramune.svg'
import { useEffect, useRef, useState } from 'react'
import './App.css'
import Tuner from './Tuner'
import Metronome from './Metronome'




type Mode = 'tuner' | 'metronome'


function App() {
  const [activeMode, setMode] = useState<Mode>(() => {
    try { return localStorage.getItem('wondertune-mode') === 'metronome' ? 'metronome' : 'tuner' }
    catch { return 'tuner' }
  })
  useEffect(() => {
    try { localStorage.setItem('wondertune-mode', activeMode) }
    catch { /* Storage can be unavailable in private browsing. */ }
  }, [activeMode])

  const dragStart = useRef<number | null>(null)
  const dragged = useRef(false)

  return (
    <main className="app">
      <header className="app-header">
      
        <a className="brand" href={import.meta.env.BASE_URL}>
          <span className="brand-icon" aria-hidden="true">
            <img src={ramuneLogo} width="24" height="34" alt="" />
          </span>
          <span>WonderTune</span>
        </a>

        <nav className="mode-nav" aria-label="Instrument" data-mode={activeMode}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return
            dragStart.current = event.clientX
            dragged.current = false
            if (event.target instanceof HTMLButtonElement) event.target.setPointerCapture(event.pointerId)
          }}
          onPointerCancel={() => { dragStart.current = null }}
          onPointerMove={event => {
            if (!event.isPrimary || dragStart.current === null) return
            if (Math.abs(event.clientX - dragStart.current) > 8) dragged.current = true
            if (dragged.current) {
              const box = event.currentTarget.getBoundingClientRect()
              setMode(event.clientX < box.left + box.width / 2 ? 'tuner' : 'metronome')
            }
          }}
          onPointerUp={() => { dragStart.current = null }}
          onClickCapture={event => {
            if (dragged.current && event.detail) event.stopPropagation()
            dragged.current = false
          }}>
          <button type="button" aria-pressed={activeMode === 'tuner'} className={activeMode === 'tuner' ? 'nav-button active' : 'nav-button'} onClick={() => setMode('tuner')}>TUNER</button>
          <button type="button" aria-pressed={activeMode === 'metronome'} className={activeMode === 'metronome' ? 'nav-button active' : 'nav-button'} onClick={() => setMode('metronome')}>METRONOME</button>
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