import { useEffect, useRef, useState } from 'react'
import './Metronome.css'

const meters = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8']

function MeterFraction({ meter }: { meter: string }) {
  const [top, bottom] = meter.split('/')
  return <span className="meter-fraction" aria-hidden="true"><b>{top}</b><b>{bottom}</b></span>
}

export default function Metronome() {
  const [meter, setMeter] = useState('4/4')
  const [bpm, setBpm] = useState(120)
  const [panel, setPanel] = useState<'meter' | 'tempo' | null>(null)
  const [context, setContext] = useState<AudioContext | null>(null)
  const [tick, setTick] = useState(-1)
  const [barDraft, setBarDraft] = useState<string | null>(null)
  const [seekVersion, setSeekVersion] = useState(0)
  const nextTick = useRef(0)
  const [accents, setAccents] = useState<number[]>([0])
  const [error, setError] = useState('')
  const active = useRef<AudioContext | null>(null)
  const beats = Number(meter.split('/')[0])

  useEffect(() => () => {
    if (active.current) void active.current.close()
    active.current = null
  }, [])

  useEffect(() => {
    if (!context) return
    let index = nextTick.current
    let next = context.currentTime + 0.035
    const output = context.createGain()
    output.connect(context.destination)
    const visuals = new Set<number>()
    function schedule(audio: AudioContext) {
      if (next < audio.currentTime) next = audio.currentTime + 0.01
      while (next < audio.currentTime + 0.1) {
        const current = index
        const accented = accents.includes(current % beats)
        const tone = audio.createOscillator()
        const volume = audio.createGain()
        tone.frequency.value = accented ? 1320 : 880
        volume.gain.setValueAtTime(accented ? 0.27 : 0.18, next)
        volume.gain.exponentialRampToValueAtTime(0.001, next + 0.045)
        tone.connect(volume).connect(output)
        tone.start(next)
        tone.stop(next + 0.05)
        const timer = window.setTimeout(() => {
          visuals.delete(timer)
          if (active.current !== audio) return
          nextTick.current = current + 1
          setTick(current)
        }, (next - audio.currentTime) * 1000)
        visuals.add(timer)
        index += 1
        next += 60 / bpm
      }
    }
    schedule(context)
    const timer = window.setInterval(() => schedule(context), 25)
    return () => {
      clearInterval(timer)
      visuals.forEach(id => clearTimeout(id))
      output.disconnect()
    }
  }, [context, bpm, beats, accents, seekVersion])

  function pause() {
    const audio = active.current
    active.current = null
    setContext(null)
    if (audio) void audio.close()
  }

  function reset() {
    pause()
    nextTick.current = 0
    setTick(-1)
  }

  const bar = Math.floor(Math.max(0, tick) / beats)

  function commitBar() {
    if (barDraft !== null && barDraft.trim()) {
      const value = Math.max(0, Math.floor(Number(barDraft)))
      const start = value * beats
      if (Number.isSafeInteger(start)) {
        nextTick.current = start
        setTick(start)
        setSeekVersion(version => version + 1)
      }
    }
    setBarDraft(null)
  }

  async function play() {
    if (active.current) return
    setError('')
    let audio: AudioContext | undefined
    try {
      audio = new AudioContext()
      active.current = audio
      await audio.resume()
      if (active.current === audio) setContext(audio)
    } catch {
      if (audio && active.current !== audio) return
      pause()
      setError('Audio could not start. Please try again.')
    }
  }

  return <div className="tuner metronome">
    <h1 aria-label="Metronome"><span className="tuner-title metro-icon">
      <svg width="36" height="40" viewBox="0 0 36 40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 5h8l8 30H5ZM8 30h17M16 27 30 7"/>
        <path d="m23 16 3-5 4 3-4 5Z" fill="currentColor"/>
      </svg>
    </span></h1>
    <div className="tuner-reading">{barDraft === null
      ? <button className="bar-number" title="Double-click to edit bar number" aria-label={`Bar ${bar}, edit starting bar`}
          onDoubleClick={() => setBarDraft(String(bar))}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              setBarDraft(String(bar))
            }
          }}>{bar}</button>
      : <input className="bar-input" aria-label="Starting bar number" type="number" min="0"
          autoFocus onFocus={event => event.target.select()} value={barDraft}
          onChange={event => setBarDraft(event.target.value)} onBlur={commitBar}
          onKeyDown={event => {
            if (event.key === 'Enter') event.currentTarget.blur()
            if (event.key === 'Escape') setBarDraft(null)
          }} />}</div>
    <div className="beat-drops" aria-label={meter + ' time'}>
      {Array.from({length: beats}, (_, i) =>
        <button key={i} type="button" disabled={Boolean(context)}
          aria-label={`Accent beat ${i + 1}`} aria-pressed={accents.includes(i)}
          data-lit={Boolean(context) && tick % beats === i}
          onClick={() => setAccents(previous => previous.includes(i)
            ? previous.filter(value => value !== i) : [...previous, i])} />)}
    </div>
    <div className="control-row">
      <button className="mic-button" aria-label={'Time signature ' + meter} aria-expanded={panel === 'meter'}
        onClick={() => setPanel(panel === 'meter' ? null : 'meter')}><MeterFraction meter={meter} /></button>
      <button className="mic-button" aria-label={context ? 'Pause metronome' : 'Play metronome'} onClick={context ? pause : play}>
        <svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          {context ? <path d="M5 4h5v16H5zM14 4h5v16h-5z"/> : <path d="M7 3.5v17L21 12Z"/>}
        </svg>
      </button>
      <button className="mic-button" aria-label="Reset bar count" title="Reset bar count" onClick={reset}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="1" />
        </svg>
      </button>
      <button className="mic-button" aria-label={'Tempo ' + bpm + ' BPM'} aria-expanded={panel === 'tempo'}
        onClick={() => setPanel(panel === 'tempo' ? null : 'tempo')}><span><b className="setting-value">{bpm}</b> BPM</span></button>
    </div>
    {panel === 'meter' && <fieldset className="setting-menu" data-panel="reference"><legend>Time signature</legend>
      {meters.map(value => <button key={value} aria-label={value} aria-pressed={value === meter} onClick={() => { if (value !== meter) {
          nextTick.current = 0
          setTick(-1)
          setMeter(value)
          setAccents([0])
        }
        setPanel(null) }}><MeterFraction meter={value} /></button>)}
    </fieldset>}
    {panel === 'tempo' && <fieldset className="setting-menu" data-panel="tolerance"><legend>Tempo · {bpm} BPM</legend>
      <input key={bpm} aria-label="Tempo in beats per minute" type="number" inputMode="numeric"
        min="30" max="240" defaultValue={bpm} onFocus={event => event.target.select()}
        onBlur={event => {
          const value = event.currentTarget.valueAsNumber
          const tempo = Number.isFinite(value) ? Math.min(240, Math.max(30, Math.round(value))) : bpm
          event.currentTarget.value = String(tempo)
          setBpm(tempo)
        }} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} />
      <div><button aria-label="Decrease tempo" disabled={bpm <= 30} onClick={() => setBpm(value => Math.max(30, value - 1))}>−1</button>
        <button aria-label="Increase tempo" disabled={bpm >= 240} onClick={() => setBpm(value => Math.min(240, value + 1))}>+1</button></div>
    </fieldset>}
    {error && <p className="tuner-error" role="alert">{error}</p>}
  </div>
}
