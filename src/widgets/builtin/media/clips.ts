import { recordStream } from './recording'

export function validRange(start: number, end: number, duration: number) {
  return [duration, start, end].every(Number.isFinite) && start >= 0 && end > start && end <= duration
}

// Budget stereo Float32 source samples plus the PCM16 buffer and its immutable Blob.
export const audioBudgetMiB = 256
const sampleRate = 48000
export function audioMemoryMiB(bytes: number, duration: number, seconds: number) {
  return Math.ceil((bytes + (duration + seconds) * sampleRate * 2 * 4 + 88) / 1048576)
}

export async function audioClip(file: File, duration: number, start: number, end: number, signal: AbortSignal) {
  signal.throwIfAborted()
  if (!validRange(start, end, duration) || audioMemoryMiB(file.size, duration, end - start) > audioBudgetMiB)
    throw new RangeError('Audio too large or invalid range')
  const bytes = await file.arrayBuffer()
  signal.throwIfAborted()
  const context = new AudioContext({ sampleRate })
  // decodeAudioData cannot be interrupted. Close the context on cancellation
  // and discard a late result before touching samples or allocating the WAV.
  function close() {
    if (context.state !== 'closed')
      void context.close().catch(() => {})
  }
  signal.addEventListener('abort', close)
  let audio: AudioBuffer
  try {
    audio = await context.decodeAudioData(bytes)
  }
  finally {
    signal.removeEventListener('abort', close)
    close()
  }
  signal.throwIfAborted()
  if (audio.numberOfChannels > 2)
    throw new Error('Multichannel audio')
  const last = end === duration ? audio.duration : Math.min(end, audio.duration)
  if (audioMemoryMiB(file.size, audio.duration, last - start) > audioBudgetMiB)
    throw new RangeError('Decoded audio exceeds budget')
  return wavClip(audio, start, last, signal)
}

type Samples = Pick<AudioBuffer, 'duration' | 'sampleRate' | 'length' | 'numberOfChannels' | 'getChannelData'>

// PCM WAV interleaves the channels frame by frame. The end point is exclusive.
export async function wavClip(audio: Samples, start: number, end: number, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const { numberOfChannels: channels, sampleRate } = audio
  const first = Math.round(start * sampleRate)
  const last = Math.min(audio.length, Math.round(end * sampleRate))
  const size = (last - first) * channels * 2
  if (!validRange(start, end, audio.duration) || ![1, 2].includes(channels) || size < 1 || size > 0xFFFFFFFF - 36)
    throw new RangeError('Invalid PCM range or format')
  const data = new DataView(new ArrayBuffer(size + 44))
  function text(at: number, value: string) {
    for (let i = 0; i < value.length; i++)
      data.setUint8(at + i, value.charCodeAt(i))
  }
  text(0, 'RIFF')
  data.setUint32(4, size + 36, true)
  text(8, 'WAVEfmt ')
  data.setUint32(16, 16, true)
  data.setUint16(20, 1, true)
  data.setUint16(22, channels, true)
  data.setUint32(24, sampleRate, true)
  data.setUint32(28, sampleRate * channels * 2, true)
  data.setUint16(32, channels * 2, true)
  data.setUint16(34, 16, true)
  text(36, 'data')
  data.setUint32(40, size, true)
  for (let ch = 0; ch < channels; ch++) {
    const samples = audio.getChannelData(ch)
    for (let chunk = first; chunk < last; chunk += 1048576) {
      if (chunk > first) {
        await new Promise(resolve => setTimeout(resolve, 0))
        signal?.throwIfAborted()
      }
      const limit = Math.min(last, chunk + 1048576)
      for (let frame = chunk; frame < limit; frame++) {
        const sample = Math.max(-1, Math.min(1, samples[frame]))
        const offset = 44 + ((frame - first) * channels + ch) * 2
        data.setInt16(offset, Math.round(sample * (sample < 0 ? 32768 : 32767)), true)
      }
    }
  }
  return new Blob([data], { type: 'audio/wav' })
}

type CaptureVideo = HTMLVideoElement & { captureStream?: () => MediaStream }

export function supportsCapture() {
  return typeof MediaRecorder !== 'undefined' && typeof (HTMLVideoElement.prototype as CaptureVideo).captureStream === 'function'
}

function seek(video: HTMLVideoElement, start: number, signal: AbortSignal) {
  video.pause()
  video.currentTime = start
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(fail, 15000)
    function cleanup() {
      clearTimeout(timeout)
      video.removeEventListener('seeked', ready)
      video.removeEventListener('loadeddata', ready)
      video.removeEventListener('error', fail)
      signal.removeEventListener('abort', fail)
    }
    function fail() {
      cleanup()
      reject(new Error('Cannot seek'))
    }
    function ready() {
      if (!video.seeking && video.readyState >= 2) {
        cleanup()
        resolve()
      }
    }
    signal.addEventListener('abort', fail)
    video.addEventListener('error', fail)
    video.addEventListener('seeked', ready)
    video.addEventListener('loadeddata', ready)
    ready()
  })
}

export async function videoClip(video: CaptureVideo, start: number, end: number, signal: AbortSignal, progress: (n: number) => void) {
  if (!video.captureStream || !validRange(start, end, video.duration))
    throw new Error('Unsupported capture')
  signal.throwIfAborted()
  await seek(video, start, signal)
  signal.throwIfAborted()
  const rate = video.playbackRate
  const recording = recordStream(video.captureStream())
  let reachedEnd = false
  let lastTime = start
  let lastChange = Date.now()
  function poll() {
    const current = video.currentTime
    if (current !== lastTime) {
      lastChange = Date.now()
      lastTime = current
      progress(Math.min(100, Math.round((current - start) / (end - start) * 100)))
    }
    if (current >= end || video.ended) {
      reachedEnd = true
      recording.stop()
      video.pause()
    }
    else if (Date.now() - lastChange > 15000) {
      recording.stop()
    }
  }
  const interval = setInterval(poll, 25)
  signal.addEventListener('abort', recording.stop)
  video.addEventListener('ended', poll)
  video.addEventListener('error', recording.stop)
  try {
    video.playbackRate = 1
    video.play().catch(recording.stop)
    const blob = await recording.result
    signal.throwIfAborted()
    if (!reachedEnd && !video.ended && video.currentTime < end)
      throw new Error('Incomplete recording')
    return blob
  }
  finally {
    clearInterval(interval)
    signal.removeEventListener('abort', recording.stop)
    video.removeEventListener('ended', poll)
    video.removeEventListener('error', recording.stop)
    recording.stop()
    video.pause()
    video.playbackRate = rate
  }
}
