// Premium, lightweight procedural message tones shared by previews and live messages.
const PATTERNS = {
  chime: [{ f: 659.25, t: 0, d: 0.82, a: 0.13 }, { f: 987.77, t: 0.075, d: 0.92, a: 0.105 }, { f: 1318.51, t: 0.15, d: 1.05, a: 0.065 }],
  pop: [{ f: 523.25, t: 0, d: 0.24, a: 0.12 }, { f: 783.99, t: 0.065, d: 0.34, a: 0.105 }, { f: 1046.5, t: 0.12, d: 0.42, a: 0.055 }],
  soft: [{ f: 440, t: 0, d: 0.7, a: 0.11 }, { f: 554.37, t: 0.13, d: 0.82, a: 0.09 }, { f: 659.25, t: 0.26, d: 0.94, a: 0.065 }],
  sparkle: [{ f: 783.99, t: 0, d: 0.52, a: 0.095 }, { f: 987.77, t: 0.105, d: 0.62, a: 0.085 }, { f: 1174.66, t: 0.21, d: 0.72, a: 0.07 }, { f: 1567.98, t: 0.315, d: 0.95, a: 0.045 }],
}

export function playPremiumMessageSound(style = 'chime') {
  let context
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    context = new AudioContextClass()
    const master = context.createGain()
    const compressor = context.createDynamicsCompressor()
    const dry = context.createGain()
    const wet = context.createGain()
    const convolver = context.createConvolver()
    const delay = context.createDelay(0.35)
    const feedback = context.createGain()
    const now = context.currentTime

    master.gain.setValueAtTime(0.0001, now)
    master.gain.exponentialRampToValueAtTime(0.78, now + 0.035)
    compressor.threshold.value = -24
    compressor.knee.value = 20
    compressor.ratio.value = 3
    compressor.attack.value = 0.006
    compressor.release.value = 0.24
    dry.gain.value = 0.82
    wet.gain.value = 0.2
    delay.delayTime.value = 0.115
    feedback.gain.value = 0.12

    const impulseLength = Math.floor(context.sampleRate * 1.35)
    const impulse = context.createBuffer(2, impulseLength, context.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel)
      for (let i = 0; i < impulseLength; i++) {
        const fade = Math.pow(1 - i / impulseLength, 3.2)
        data[i] = (Math.random() * 2 - 1) * fade * 0.22
      }
    }
    convolver.buffer = impulse
    master.connect(compressor)
    compressor.connect(context.destination)
    dry.connect(master)
    wet.connect(master)
    convolver.connect(wet)
    delay.connect(feedback)
    feedback.connect(delay)
    delay.connect(wet)

    const notes = PATTERNS[style] || PATTERNS.chime
    notes.forEach((note, index) => {
      const start = now + note.t
      const end = start + note.d
      const voice = context.createGain()
      const pan = context.createStereoPanner()
      const fundamental = context.createOscillator()
      const overtone = context.createOscillator()
      const shimmer = context.createOscillator()
      const partialMix = context.createGain()
      const envelope = context.createGain()
      const tone = style === 'soft' ? 'triangle' : 'sine'

      fundamental.type = tone
      fundamental.frequency.setValueAtTime(note.f, start)
      overtone.type = 'sine'
      overtone.frequency.setValueAtTime(note.f * 2.01, start)
      shimmer.type = 'sine'
      shimmer.frequency.setValueAtTime(note.f * 3.98, start)
      partialMix.gain.value = 0.22
      envelope.gain.setValueAtTime(0.0001, start)
      envelope.gain.exponentialRampToValueAtTime(note.a, start + (style === 'pop' ? 0.009 : 0.028))
      envelope.gain.exponentialRampToValueAtTime(0.0001, end)
      pan.pan.value = (index % 2 ? 1 : -1) * (style === 'sparkle' ? 0.22 : 0.1)

      fundamental.connect(voice)
      overtone.connect(partialMix)
      shimmer.connect(partialMix)
      partialMix.connect(voice)
      voice.connect(envelope)
      envelope.connect(pan)
      pan.connect(dry)
      pan.connect(convolver)
      if (style === 'sparkle' || style === 'chime') pan.connect(delay)

      fundamental.start(start); overtone.start(start); shimmer.start(start)
      fundamental.stop(end + 0.04); overtone.stop(end + 0.04); shimmer.stop(end + 0.04)
    })
    context.resume().catch(() => {})
    const duration = Math.max(...notes.map(note => note.t + note.d)) + 1800
    window.setTimeout(() => context?.close().catch(() => {}), duration)
  } catch {
    context?.close().catch(() => {})
  }
}
