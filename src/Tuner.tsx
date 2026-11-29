import { useEffect, useRef, useState } from 'react'
import { detectPitch, tuningReading } from './pitch'
import './Tuner.css'

const presets = [415, 440, 442, 443]
const defaultReference = 440

function WaterDrop({ position }: { position: number }) {
  const element = useRef<HTMLSpanElement>(null)
  const displayed = useRef(50)

  useEffect(() => {
    const drop = element.current
    if (!drop) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let last = performance.now()
    function move(now: number) {
      const distance = position - displayed.current
      const settled = reduced || Math.abs(distance) < 0.08
      displayed.current = settled ? position : displayed.current + distance * (1 - Math.exp(-(now - last) / 205))
      last = now
      const stretch = settled ? 0 : Math.min(Math.abs(distance) / 100, 0.32)
      drop!.style.left = displayed.current + '%'
      drop!.style.transform = `translate(-50%, -50%) scale(${1 + stretch}, ${1 / (1 + stretch)})`
      drop!.style.borderRadius = distance > 0 ? '63% 42% 44% 61%' : '42% 63% 61% 44%'
      if (!settled) frame = requestAnimationFrame(move)
    }
    frame = requestAnimationFrame(move)
    return () => cancelAnimationFrame(frame)
  }, [position])
  return <span ref={element} className="tuning-drop" />
}

export default function Tuner() {
  const [referenceInput, setReferenceInput] = useState(String(defaultReference))
  const [reference, setReference] = useState(defaultReference)
  const [tolerance, setTolerance] = useState(5)
  const [taps, setTaps] = useState(0)
  const pureFifths = taps === 3
  const holdTimer = useRef<number | undefined>(undefined)
  const held = useRef(false)
  const lastTap = useRef(0)
  const cancelHold = () => window.clearTimeout(holdTimer.current)
  useEffect(() => cancelHold, [])

  function startHold() {
    cancelHold()
    held.current = false
    if (pureFifths) holdTimer.current = window.setTimeout(() => {
      held.current = true
      lastTap.current = 0
      setTaps(0)
    }, 2000)
  }

  function tapTitle() {
    if (held.current || pureFifths) return
    const now = performance.now()
    setTaps(now - lastTap.current > 1800 ? 1 : taps + 1)
    lastTap.current = now
  }
  const [frequency, setFrequency] = useState<number | null>(null)
  const [mic, setMic] = useState<'idle' | 'starting' | 'listening'>('idle')
  const [panel, setPanel] = useState<'reference' | 'tolerance' | null>(null)
  const [manual, setManual] = useState(false)
  const [error, setError] = useState('')
  const cleanup = useRef<(() => void) | null>(null)
  useEffect(() => () => cleanup.current?.(), [])

  function stop() {
    cleanup.current?.()
    setFrequency(null)
    setMic('idle')
  }

  async function start() {
    if (cleanup.current) return
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      setError('Microphone access requires a supported browser on HTTPS or localhost.')
      return
    }

    let stream: MediaStream | undefined
    let context: AudioContext | undefined
    let timer: number | undefined
    let cancelled = false
    cleanup.current = () => {
      cancelled = true
      window.clearInterval(timer)
      stream?.getTracks().forEach(track => track.stop())
      if (context && context.state !== 'closed') void context.close().catch(() => {})
      cleanup.current = null
    }
    setMic('starting')
    try {
      context = new AudioContext()
      const resumed = context.resume().then(() => true, () => false)
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, autoGainControl: false, noiseSuppression: false },
      })
      if (cancelled) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      const audioReady = await resumed
      if (cancelled) return
      if (!audioReady) throw new Error('Could not resume the audio context')

      const analyser = context.createAnalyser()
      analyser.fftSize = 4096
      context.createMediaStreamSource(stream).connect(analyser)
      const samples = new Float32Array(analyser.fftSize)
      const sampleRate = context.sampleRate
      const differences = new Float32Array(Math.min(2048, Math.ceil(sampleRate / 55) + 1))
      stream.getAudioTracks().forEach(track => track.addEventListener('ended', () => {
        stop()
        setError('Microphone disconnected. Start it again to continue.')
      }))
      timer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(samples)
        setFrequency(detectPitch(samples, sampleRate, differences))
      }, 80)
      setMic('listening')
    } catch (failure) {
      if (cancelled) return
      stop()
      setError(failure instanceof DOMException && failure.name === 'NotAllowedError'
        ? 'Microphone permission was denied. Allow access in your browser and try again.'
        : 'Could not start the microphone. Check your input device and try again.')
    }
  }

  const reading = frequency === null ? null : tuningReading(frequency, reference, pureFifths)
  const cents = reading?.cents ?? 0
  const inTune = reading !== null && Math.abs(cents) <= tolerance
  const position = 50 + Math.max(-50, Math.min(50, cents))
  const status = reading
    ? inTune ? 'In tune' : ''
    : mic === 'listening' ? 'Play a steady note' : mic === 'starting' ? 'Waiting for permission' : ''
  const micAction = mic === 'idle' ? 'Start microphone' : mic === 'starting' ? 'Cancel microphone request' : 'Stop microphone'

  return (
    <div className="tuner">
      {pureFifths && (['left', 'right'] as const).map(side => (
        <svg key={side} className={`violin-hole violin-hole-${side}`} viewBox="-2 -2 61 112"
          aria-hidden="true" focusable="false" fill="currentColor">
          <path d="M46 9c-1-3-4-6-7-6-5 3-7 14-7 28l-.5 25 1.4 1-1.5 1
            c-.7 19-2 33-10 41-5 5-12 7-17 2C1 97 0 93 1 88c1-5 7-7 10-3
            3 4 1 8-2 10 1 3 4 7 7 7 8-3 10-15 10-32V57l-1.2-.9 1.3-.9
            c.3-21-.5-38 6-48C36 0 42-1 48 4c5 4 8 9 7 13-1 4-6 5-8 2-3-3-3-7-1-10Z" />
        </svg>
      ))}
      <h1><button className="tuner-title" aria-pressed={pureFifths}
        aria-label={pureFifths ? 'Tuner · Pure fifths, hold to return' : 'Tuner'}
        style={{color: `color-mix(in srgb, var(--ink), #123b80 ${taps * 100 / 3}%)`}}
        onClick={tapTitle} onPointerDown={startHold} onPointerUp={cancelHold}
        onPointerCancel={cancelHold} onPointerLeave={cancelHold} onBlur={cancelHold}
        onKeyDown={event => {
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault()
            if (!event.repeat) startHold()
          }
        }} onKeyUp={event => {
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault()
            cancelHold()
            tapTitle()
          }
        }}>
          <svg width="40" height="40" viewBox="0 0 200 200" aria-hidden="true">
            <g transform="translate(78 124) rotate(41)" stroke="currentColor" strokeWidth="11" fill="none">
              <path d="M-17-144V-4a17 17 0 0 0 34 0v-140M0 13v69" />
              <circle cy="82" r="11" fill="currentColor" stroke="none" />
            </g>
          </svg>
        </button></h1>
      <div className="tuner-reading">
        <strong>{reading?.note ?? '–'}</strong>
      </div>
      <div className={inTune ? 'tuning-track in-tune' : 'tuning-track'} aria-hidden="true">
        <div className="tuning-rail">
          <span className="tuning-centre" />
          <WaterDrop position={position} />
        </div>
      </div>
      <div className="tuning-labels">
        <svg role="img" aria-label="Flat" viewBox="0 0 20 20" width="18" height="18"><path d="M7 2v16c3-1 7-5 6-8-1-2-4-2-6 1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <strong>{status}{reading && (inTune ? ' · ' : '') + (cents >= 0 ? '+' : '') + cents.toFixed(1) + ' ¢'}</strong>
        <svg role="img" aria-label="Sharp" viewBox="0 0 20 20" width="18" height="18"><path d="M7 3v14m5-15v14M4 8l11-3M4 13l11-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
      <div className="control-row">
        <button className="mic-button" aria-label={`Reference A4, ${reference} Hz`}
          aria-expanded={panel === 'reference'} onClick={() => {
            setPanel(panel === 'reference' ? null : 'reference')
            setManual(false)
          }}><span><span className="setting-value">{reference}</span>Hz</span></button>
      <button type="button" className="mic-button" data-state={mic} aria-label={micAction}
        title={micAction} onClick={mic === 'idle' ? start : stop}>
        <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor"
          strokeWidth="1.65" strokeLinecap="round" aria-hidden="true">
          <rect x="9" y="2.5" width="6" height="12" rx="3" />
          <path d="M5.5 10.5v1a6.5 6.5 0 0 0 13 0v-1M12 18v3.5m-3 0h6" />
        </svg>
      </button>
        <button className="mic-button" aria-label={`Tolerance, plus or minus ${tolerance} cents`}
          aria-expanded={panel === 'tolerance'}
          onClick={() => setPanel(panel === 'tolerance' ? null : 'tolerance')}><span><span className="setting-value">±{tolerance}</span>¢</span></button>
      </div>
      {error && <p className="tuner-error" role="alert">{error}</p>}
      {panel && <fieldset className="setting-menu" data-panel={panel}>
        <legend>{panel === 'reference' ? 'Reference pitch · A4' : 'Tuning tolerance'}</legend>
        {panel === 'reference' ? <>
          {presets.map(value => <button key={value} aria-pressed={reference === value}
            onClick={() => { setReference(value); setPanel(null) }}>A4 = {value} Hz</button>)}
          <button onClick={() => { setManual(true); setReferenceInput(String(reference)) }}>Custom frequency…</button>
          {manual && <form onSubmit={event => {
            event.preventDefault()
            setReference(Number(referenceInput))
            setPanel(null)
          }}>
            <label>A4 (400–480 Hz) <input type="number" required autoFocus min="400" max="480"
              step="0.1" value={referenceInput} onChange={event => setReferenceInput(event.target.value)} /></label>
            <button>Apply</button>
          </form>}
        </> : [[1, 'Ultra fine'], [3, 'Fine'], [5, 'Standard']].map(([value, label]) =>
          <button key={value} aria-pressed={value === tolerance}
            onClick={() => { setTolerance(Number(value)); setPanel(null) }}>{label} · ±{value} cents</button>)}
      </fieldset>}

    </div>
  )
}
