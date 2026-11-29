import { useEffect, useRef, useState } from 'react'
import { detectPitch, tuningReading } from './pitch'
import './Tuner.css'

const presets = [415, 440, 442, 443]
const defaultReference = 440

export default function Tuner() {
  const [referenceInput, setReferenceInput] = useState(String(defaultReference))
  const [reference, setReference] = useState(defaultReference)
  const [tolerance, setTolerance] = useState(5)
  const [pureFifths, setPureFifths] = useState(false)
  const [frequency, setFrequency] = useState<number | null>(null)
  const [mic, setMic] = useState<'idle' | 'starting' | 'listening'>('idle')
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
    ? inTune ? 'In tune' : cents < 0 ? 'Flat' : 'Sharp'
    : mic === 'listening' ? 'Play a steady note' : 'Microphone off'

  return (
    <div className="tuner">
      <h1>Tuner</h1>
      <div className="tuner-reading">
        <strong>{reading?.note ?? '–'}</strong>
        <span>{frequency === null ? '– Hz' : frequency.toFixed(2) + ' Hz'}</span>
      </div>
      <div className={inTune ? 'tuning-track in-tune' : 'tuning-track'} aria-hidden="true">
        <div className="tuning-rail">
          <span className="tuning-centre" />
          <span className="tuning-drop" style={{ left: position + '%' }} />
        </div>
      </div>
      <div className="tuning-labels">
        <span>Flat</span>
        <strong>{status}{reading && ' · ' + (cents >= 0 ? '+' : '') + cents.toFixed(1) + ' ¢'}</strong>
        <span>Sharp</span>
      </div>
      <button type="button" className="primary-button" onClick={mic === 'idle' ? start : stop}>
        {mic === 'idle' ? 'Start microphone' : mic === 'starting' ? 'Cancel microphone request' : 'Stop microphone'}
      </button>
      {error && <p className="tuner-error" role="alert">{error}</p>}
      <div className="tuner-settings">
        <label>
          Reference A4
          <span className="reference-input">
            <input type="number" min="400" max="480" step="any" value={referenceInput}
              onChange={event => {
                const value = event.currentTarget.valueAsNumber
                setReferenceInput(event.currentTarget.value)
                if (value >= 400 && value <= 480) setReference(value)
              }}
              onBlur={() => setReferenceInput(String(reference))} />
            <span>Hz</span>
          </span>
        </label>
        <label>
          Preset
          <select value={presets.includes(reference) ? reference : 'custom'} onChange={event => {
            setReference(Number(event.target.value))
            setReferenceInput(event.target.value)
          }}>
            <option value="custom" disabled>Custom</option>
            {presets.map(preset => <option key={preset} value={preset}>A4 = {preset} Hz</option>)}
          </select>
        </label>
        <label>
          Tolerance
          <select value={tolerance} onChange={event => setTolerance(Number(event.target.value))}>
            <option value={5}>Standard (±5 ¢)</option>
            <option value={3}>Fine (±3 ¢)</option>
            <option value={1}>Ultra Fine (±1 ¢)</option>
          </select>
        </label>
      </div>
      <details className="tuner-extras">
        <summary>More tuning options{pureFifths && ' · Pure fifths on'}</summary>
        <label><input type="checkbox" checked={pureFifths}
          onChange={event => setPureFifths(event.target.checked)} /> Pure fifths · violin</label>
        <p>Matches the nearest open string: G3, D4, A4 or E5.</p>
      </details>
    </div>
  )
}
