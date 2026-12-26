export const imageTypes = { PNG: 'image/png', JPG: 'image/jpeg', WebP: 'image/webp' }
export const imageAccept = Object.values(imageTypes).join(',')

export function validSize(width: number, height: number) {
  return [width, height].every(n => Number.isInteger(n) && n > 0 && n <= 16384) && width * height <= 64000000
}

export async function openPicture(file: File) {
  if (!Object.values(imageTypes).includes(file.type))
    throw new Error('Unsupported input')
  return createImageBitmap(file)
}

export async function encodePicture(image: ImageBitmap, width: number, height: number, type: string, quality: number) {
  if (!validSize(width, height))
    throw new RangeError('Invalid image size')
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  try {
    const ctx = canvas.getContext('2d')
    if (!ctx)
      throw new Error('Cannot create canvas')
    if (type === imageTypes.JPG) {
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, width, height)
    }
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, width, height)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob?.size && blob.type === type)
          resolve(blob)
        else
          reject(new Error('Unsupported encoding'))
      }, type, quality)
    })
  }
  finally {
    canvas.width = canvas.height = 0
  }
}
