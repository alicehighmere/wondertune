const noteNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const violinStrings = [
  { note: 'G3', ratio: 4 / 9 },
  { note: 'D4', ratio: 2 / 3 },
  { note: 'A4', ratio: 1 },
  { note: 'E5', ratio: 3 / 2 },
]

function centsBetween(frequency: number, target: number) {
  return 1200 * Math.log2(frequency / target)
}

export function tuningReading(frequency: number, reference: number, pureFifths: boolean) {
  if (pureFifths) {
    return violinStrings
      .map(({ note, ratio }) => ({ note, cents: centsBetween(frequency, reference * ratio) }))
      .reduce((closest, current) => Math.abs(current.cents) < Math.abs(closest.cents) ? current : closest)
  }

  const midi = Math.round(69 + centsBetween(frequency, reference) / 100)
  const target = reference * 2 ** ((midi - 69) / 12)
  const name = noteNames[((midi % 12) + 12) % 12]
  return { note: name + (Math.floor(midi / 12) - 1), cents: centsBetween(frequency, target) }
}

export function detectPitch(samples: Float32Array, sampleRate: number, differences: Float32Array) {
  const minLag = Math.floor(sampleRate / 2200)
  const maxLag = Math.min(differences.length - 1, Math.ceil(sampleRate / 55))
  const window = samples.length - maxLag
  let energy = 0
  for (let i = 0; i < window; i++) energy += samples[i] ** 2
  if (energy / window < 0.000004) return null

  // Find the first strong repetition using YIN's normalized difference.
  let sum = 0
  differences[0] = 1
  let previousDifference = 0
  let earlierDifference = 0
  for (let lag = 1; lag <= maxLag; lag++) {
    let difference = 0
    for (let i = 0; i < window; i++) {
      const delta = samples[i] - samples[i + lag]
      difference += delta * delta
    }
    sum += difference
    differences[lag] = sum > 0 ? difference * lag / sum : 1
    const candidate = lag - 1
    const centre = differences[candidate]
    if (candidate >= minLag && centre < 0.15 &&
        centre < differences[candidate - 1] && centre <= differences[lag]) {
      const curvature = earlierDifference - 2 * previousDifference + difference
      const offset = curvature > 0
        ? Math.max(-1, Math.min(1, (earlierDifference - difference) / (2 * curvature)))
        : 0
      const frequency = sampleRate / (candidate + offset)
      return frequency >= 55 && frequency <= 2200 ? frequency : null
    }
    earlierDifference = previousDifference
    previousDifference = difference
  }
  return null
}
