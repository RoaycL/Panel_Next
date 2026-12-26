// Real PDF round trips, binary PCM assertions and capture lifecycle checks. No live device, permission or network.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as pdfLib from 'pdf-lib'
import ts from 'typescript'

const imports = { 'pdf-lib': pdfLib }
function load(name) {
  const source = fs.readFileSync(new URL(`../src/widgets/builtin/media/${name}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const result = {}
  new Function('exports', 'require', outputText)(result, path => imports[path])
  imports[`./${name}`] = result
  return result
}

const { validSize, openPicture, encodePicture } = load('pictures')
assert.equal(validSize(8000, 8000), true)
for (const pair of [[0, 2], [3.5, 2], [16385, 1], [8000, 8001], [NaN, 8]])
  assert.equal(validSize(...pair), false)
await assert.rejects(openPicture({ type: 'image/svg+xml' }))
await assert.rejects(encodePicture({}, 0, 1, 'image/jpeg', 0.9), RangeError)

const { pageIndices, mergePdf, extractPdf, loadPdf, imagesToPdf } = load('pdf')
assert.deepEqual(pageIndices(' 4 ， 2 - 3,1 ', 4), [3, 1, 2, 0])
for (const text of ['', '-1', '0', '1-3, 3', '3-2', '5', '1-999999999', '1.3', '1,,3', '2-'])
  assert.throws(() => pageIndices(text, 4), RangeError)

async function makePdf(widths) {
  const doc = await pdfLib.PDFDocument.create()
  for (const width of widths)
    doc.addPage([width, 500])
  return new Blob([await doc.save()], { type: 'application/pdf' })
}
async function pdfPages(blob) {
  assert.equal(blob.type, 'application/pdf')
  const doc = await pdfLib.PDFDocument.load(await blob.arrayBuffer())
  return doc.getPages()
}
const merged = await mergePdf([await makePdf([311, 322]), await makePdf([333, 344])])
const doc = await loadPdf(merged)
assert.equal(doc.getPageCount(), 4)
assert.deepEqual((await pdfPages(merged)).map(page => page.getWidth()), [311, 322, 333, 344])
const reordered = await extractPdf(doc, [3, 1], null)
assert.deepEqual((await pdfPages(reordered.file)).map(page => page.getWidth()), [344, 322])
const split = await extractPdf(doc, [2, 0], 1)
assert.equal(split.suffix, 'p1')
assert.deepEqual((await pdfPages(split.file)).map(page => page.getWidth()), [311])
await assert.rejects(extractPdf(doc, [2, 0], 2), RangeError)
await assert.rejects(loadPdf(new Blob(['bad document'])))

// A large selection must still save just one document per click.
const selection = Array.from({ length: 60 }, (_, i) => i)
const manyPages = await loadPdf(await makePdf(selection.map(i => 200 + i)))
const originalSave = pdfLib.PDFDocument.prototype.save
let saves = 0
try {
  pdfLib.PDFDocument.prototype.save = function (...args) {
    saves++
    return originalSave.apply(this, args)
  }
  const last = await extractPdf(manyPages, selection, 59)
  assert.equal(last.suffix, 'p60')
  assert.equal(saves, 1)
  const abort = new AbortController()
  const pending = extractPdf(manyPages, selection, 0, abort.signal)
  abort.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(saves, 1)
  await assert.rejects(mergePdf([merged], abort.signal), { name: 'AbortError' })
}
finally {
  pdfLib.PDFDocument.prototype.save = originalSave
}

// Stub the browser's rasterisation only. PDF embedding and page sizing use pdf-lib.
const png = new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')], { type: 'image/png' })
let closed = 0
globalThis.createImageBitmap = async file => ({ ...file, close: () => closed++ })
globalThis.document = {
  createElement: () => ({ getContext: () => ({ drawImage() {} }), toBlob: callback => callback(png) }),
}
const pictures = await imagesToPdf([{ type: 'image/png', width: 5, height: 2 }, { type: 'image/webp', width: 2, height: 5 }])
assert.equal(closed, 2)
assert.deepEqual((await pdfPages(pictures)).map(page => page.getWidth() > page.getHeight()), [true, false])
await assert.rejects(encodePicture({}, 2, 2, 'image/webp', 0.7), /Unsupported encoding/)
delete globalThis.createImageBitmap
delete globalThis.document

const { recordStream, videoExtension } = load('recording')
const { validRange, wavClip, videoClip, audioClip, audioBudgetMiB, audioMemoryMiB } = load('clips')
for (const range of [[-1, 1, 2], [2, 2, 3], [1, 3, 2], [NaN, 2, 4], [1, Infinity, 2]])
  assert.equal(validRange(...range), false)
const samples = {
  duration: 4 / 8000,
  sampleRate: 8000,
  length: 4,
  numberOfChannels: 2,
  getChannelData: ch => ch ? [0, -2, 0.5, 0] : [0, 2, -0.5, 0],
}
const wav = await wavClip(samples, 1 / 8000, 3 / 8000)
assert.equal(wav.type, 'audio/wav')
const bytes = Buffer.from(await wav.arrayBuffer())
assert.equal(bytes.length, 52)
assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
assert.equal(bytes.toString('ascii', 8, 16), 'WAVEfmt ')
assert.equal(bytes.readUInt32LE(4), 44)
assert.equal(bytes.readUInt32LE(24), 8000)
assert.equal(bytes.readUInt32LE(40), 8)
assert.deepEqual([44, 46, 48, 50].map(n => bytes.readInt16LE(n)), [32767, -32768, -16384, 16384])
await assert.rejects(wavClip({ ...samples, numberOfChannels: 6 }, 0, samples.duration))
await assert.rejects(wavClip(samples, 0, 0.1))

// No bulk file read before an oversized source has been rejected.
assert.ok(audioMemoryMiB(0, 3600, 1) > audioBudgetMiB)
assert.ok(audioMemoryMiB(0, 60, 1) < audioBudgetMiB)
const stopAudio = new AbortController()
const oversized = { size: 1048576, arrayBuffer: () => assert.fail('unexpected read') }
await assert.rejects(audioClip(oversized, 3600, 0, 1, stopAudio.signal), RangeError)
let contextsClosed = 0
let reportStart
const started = new Promise(resolve => reportStart = resolve)
let resolveAudio
globalThis.AudioContext = class {
  decodeAudioData() {
    reportStart()
    return new Promise(resolve => resolveAudio = resolve)
  }
  async close() {
    this.state = 'closed'
    contextsClosed++
  }
}
const late = audioClip(wav, samples.duration, 0, samples.duration, stopAudio.signal)
await started
stopAudio.abort()
assert.equal(contextsClosed, 1)
resolveAudio({ ...samples, getChannelData: () => assert.fail('cancelled decode was used') })
await assert.rejects(late, { name: 'AbortError' })
assert.equal(contextsClosed, 1)
delete globalThis.AudioContext

function makeStream() {
  const makeTrack = () => Object.assign(new EventTarget(), { count: 0, stop() { this.count++ } })
  const video = makeTrack()
  const audio = makeTrack()
  return {
    getVideoTracks: () => [video],
    getAudioTracks: () => [audio],
    getTracks: () => [video, audio],
    assertReleased: () => assert.deepEqual([video.count, audio.count], [1, 1]),
  }
}
class Recorder {
  static isTypeSupported(type) { return type === 'video/mp4' }
  constructor(_, options) { this.mimeType = options.mimeType }
  start() { this.state = 'recording' }
  stop() {
    this.state = 'inactive'
    this.ondataavailable({ data: new Blob(['test-frame']) })
    queueMicrotask(() => this.onstop())
  }
}
globalThis.MediaRecorder = Recorder
const stream = makeStream()
const session = recordStream(stream)
stream.getVideoTracks()[0].dispatchEvent(new Event('ended'))
session.stop()
assert.equal(videoExtension(await session.result), 'mp4')
stream.assertReleased()

const cancelled = makeStream()
const controller = new AbortController()
const video = Object.assign(new EventTarget(), {
  pause() {},
  async play() { controller.abort() },
  captureStream: () => cancelled,
  duration: 2,
  playbackRate: 0.5,
  readyState: 3,
})
await assert.rejects(videoClip(video, 0, 1, controller.signal, () => {}))
assert.equal(video.playbackRate, 0.5)
cancelled.assertReleased()
const unsupported = makeStream()
Recorder.isTypeSupported = () => false
assert.throws(() => recordStream(unsupported))
unsupported.assertReleased()
delete globalThis.MediaRecorder
console.log('media ok: PDF on-demand split, merge and image pages, audio budget and cancelled decode, PCM WAV, capture cleanup')
