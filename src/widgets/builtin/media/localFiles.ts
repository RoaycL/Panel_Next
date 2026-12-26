import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetActions } from '../../actions'

export function useLocalFile() {
  const file = shallowRef<Blob>()
  const url = ref('')
  let disposed = false
  function set(value?: Blob) {
    if (disposed)
      return
    if (url.value)
      URL.revokeObjectURL(url.value)
    url.value = value ? URL.createObjectURL(value) : ''
    file.value = value
  }
  onBeforeUnmount(() => {
    set()
    disposed = true
  })
  return { file, url, set }
}

export function useSave() {
  const { t } = useI18n()
  const { download, notify } = useWidgetActions()
  return (name: string, file: Blob) => {
    try {
      download(name, file)
    }
    catch {
      notify(t('mediaWidget.downloadError'), { type: 'error' })
    }
  }
}

export function fileStem(file: File) {
  const dot = file.name.lastIndexOf('.')
  return (dot > 0 ? file.name.slice(0, dot) : file.name).slice(0, 90)
}

export function sizeLabel(bytes: number) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`
}

export function clock(seconds: number) {
  const values = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60]
  return values.map(n => String(n).padStart(2, '0')).join(':')
}
