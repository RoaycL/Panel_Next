export function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks())
    track.stop()
}

export function videoExtension(file: Blob) {
  return file.type.startsWith('video/mp4') ? 'mp4' : 'webm'
}

// Takes ownership of every track, including audio when the video source ends.
export function recordStream(stream: MediaStream) {
  try {
    const video = stream.getVideoTracks()[0]
    if (!video || video.readyState === 'ended')
      throw new Error('No live video')
    const codecs = stream.getAudioTracks().length ? 'vp8,opus' : 'vp8'
    const mimeType = [`video/webm;codecs=${codecs}`, 'video/webm', 'video/mp4']
      .find(type => MediaRecorder.isTypeSupported(type))
    if (!mimeType)
      throw new Error('Unsupported video encoder')
    const recorder = new MediaRecorder(stream, { mimeType })
    const chunks: Blob[] = []
    let stopped = false
    function stop() {
      if (stopped)
        return
      stopped = true
      video.removeEventListener('ended', stop)
      try {
        if (recorder.state !== 'inactive')
          recorder.stop()
      }
      finally {
        stopTracks(stream)
      }
    }
    const result = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = ({ data }) => {
        if (data.size)
          chunks.push(data)
      }
      recorder.onerror = () => {
        stop()
        reject(new Error('Encoder failure'))
      }
      recorder.onstop = () => {
        stop()
        if (!chunks.length)
          reject(new Error('Empty recording'))
        else
          resolve(new Blob(chunks, { type: chunks[0].type || recorder.mimeType }))
      }
    })
    recorder.start(1000)
    video.addEventListener('ended', stop, { once: true })
    return { result, stop }
  }
  catch (err) {
    stopTracks(stream)
    throw err
  }
}
