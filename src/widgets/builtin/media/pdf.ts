import type { PDFDocument } from 'pdf-lib'
import { encodePicture, imageTypes, openPicture } from './pictures'

export function pageIndices(text: string, count: number) {
  const pages = new Set<number>()
  for (const group of text.split(/[,，]/)) {
    const match = /^\s*(\d+)\s*(?:[-－–]\s*(\d+)\s*)?$/.exec(group)
    if (!match)
      throw new RangeError('Invalid page range')
    const start = Number(match[1])
    const end = Number(match[2] ?? start)
    if (start < 1 || end > count || start > end)
      throw new RangeError('Page out of bounds')
    for (let n = start; n <= end; n++) {
      if (pages.has(n - 1))
        throw new RangeError('Repeated page')
      pages.add(n - 1)
    }
  }
  return [...pages]
}

export async function loadPdf(file: File, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const { PDFDocument } = await import('pdf-lib')
  signal?.throwIfAborted()
  const bytes = await file.arrayBuffer()
  signal?.throwIfAborted()
  const doc = await PDFDocument.load(bytes, { updateMetadata: false })
  signal?.throwIfAborted()
  if (!doc.getPageCount())
    throw new Error('No pages')
  return doc
}

async function savePdf(doc: PDFDocument, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const bytes = await doc.save()
  signal?.throwIfAborted()
  // pdf-lib returns an ArrayBuffer-backed view. Avoid cloning it before Blob copies the bytes.
  const data = bytes.buffer instanceof ArrayBuffer
    ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    : Uint8Array.from(bytes)
  return new Blob([data], { type: 'application/pdf' })
}

async function copyPages(dest: PDFDocument, src: PDFDocument, pages: number[], signal?: AbortSignal) {
  signal?.throwIfAborted()
  for (const page of await dest.copyPages(src, pages))
    dest.addPage(page)
}

// A single call always produces a single document. A page cursor preserves
// user-specified order without allocating a document and Blob for every page.
export async function extractPdf(src: PDFDocument, indices: number[], cursor: number | null, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const pages = cursor === null ? indices : [indices[cursor]]
  if (!pages.length || pages.some(i => !Number.isInteger(i) || i < 0 || i >= src.getPageCount()))
    throw new RangeError('Invalid page selection')
  const { PDFDocument } = await import('pdf-lib')
  const dest = await PDFDocument.create()
  await copyPages(dest, src, pages, signal)
  const file = await savePdf(dest, signal)
  return { suffix: cursor === null ? 'pages' : `p${pages[0] + 1}`, file }
}

export async function mergePdf(files: File[], signal?: AbortSignal) {
  const { PDFDocument } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  for (const file of files) {
    const source = await loadPdf(file, signal)
    await copyPages(doc, source, source.getPageIndices(), signal)
  }
  return savePdf(doc, signal)
}

export async function imagesToPdf(files: File[], signal?: AbortSignal) {
  const { PDFDocument, PageSizes } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  for (const file of files) {
    signal?.throwIfAborted()
    const image = await openPicture(file)
    try {
      signal?.throwIfAborted()
      const jpeg = file.type === imageTypes.JPG
      const picture = await encodePicture(image, image.width, image.height, jpeg ? imageTypes.JPG : imageTypes.PNG, 0.97)
      signal?.throwIfAborted()
      const bytes = await picture.arrayBuffer()
      const embedded = jpeg ? await doc.embedJpg(bytes) : await doc.embedPng(bytes)
      // Finish embedding each image before decoding the next one.
      await embedded.embed()
      const [short, long] = PageSizes.A4
      const page = doc.addPage(image.width > image.height ? [long, short] : [short, long])
      const { width, height } = page.getSize()
      const scaled = embedded.scaleToFit(width, height)
      page.drawImage(embedded, { ...scaled, x: (width - scaled.width) / 2, y: (height - scaled.height) / 2 })
    }
    finally {
      image.close()
    }
  }
  return savePdf(doc, signal)
}
