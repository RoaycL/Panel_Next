export interface BrowserBookmark {
  folder: string
  title: string
  url: string
}
export interface BookmarkFile {
  entries: BrowserBookmark[]
  ignored: number
}
export type BookmarkGroup = Pick<Sync.BootstrapGroup, 'id' | 'title' | 'sort'> & {
  items: Pick<Sync.BootstrapItem, 'url' | 'title' | 'sort'>[]
}

const entities = new Map(Object.entries({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }))
function decode(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (original, value: string) => {
    if (!value.startsWith('#'))
      return entities.get(value.toLowerCase()) ?? original
    const cp = value[1].toLowerCase() === 'x' ? Number.parseInt(value.slice(2), 16) : Number(value.slice(1))
    return cp > 0 && cp <= 0x10FFFF && !(cp >= 0xD800 && cp <= 0xDFFF) ? String.fromCodePoint(cp) : '�'
  })
}

function escapeHTML(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

function webURL(text: string) {
  try {
    if (!/^https?:\/\//i.test(text.trim())) return null
    const url = new URL(text.trim())
    return url.username || url.password ? null : url
  }
  catch {
    return null
  }
}

function folderName(stack: string[]) {
  const path = stack.filter(Boolean).join(' / ') || '浏览器书签'
  if (/^(?:system|系统)$/i.test(path)) return `浏览器书签 / ${path}`
  // Preserve distinct long folder paths within the panel's varchar(50).
  if (Array.from(path).length <= 50) return path
  let hash = 0
  for (const ch of path)
    hash = (Math.imul(31, hash) + ch.codePointAt(0)!) >>> 0
  return `${Array.from(path).slice(0, 40).join('')}… ${hash.toString(36)}`
}

function href(tag: string) {
  for (const match of tag.matchAll(/\s+([^\s"'<>=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s<>"']+))/g)) {
    if (match[1].toLowerCase() === 'href')
      return decode(match[2] ?? match[3] ?? match[4])
  }
  return ''
}

// A text scanner avoids creating HTML documents, which can fetch images
// and frames even if scripts are inert. Attribute values can contain '>'.
export function parseBrowserBookmarks(html: string): BookmarkFile {
  const entries: BrowserBookmark[] = []
  const stack: string[] = []
  let ignored = 0
  let pending = ''
  let folder = folderName(stack)
  let label = ''
  let link = ''
  let capture = ''
  let cursor = 0
  while (cursor < html.length) {
    const start = html.indexOf('<', cursor)
    if (start < 0) break
    if (capture) label += html.slice(cursor, start)
    if (html.startsWith('<!--', start)) {
      const end = html.indexOf('-->', start + 4)
      if (end < 0) break
      cursor = end + 3
      continue
    }
    let quote = ''
    let end = start + 1
    for (; end < html.length; end++) {
      const char = html[end]
      if (quote) {
        if (char === quote) quote = ''
      }
      else if (char === '"' || char === "'") quote = char
      else if (char === '>') break
    }
    if (end >= html.length) break
    cursor = end + 1
    const tag = html.slice(start + 1, end)
    const name = tag.match(/^\/?[\w-]+/)?.[0].toLowerCase()
    if (!name) continue
    if (['script', 'style', 'textarea', 'iframe', 'noscript', 'template'].includes(name)) {
      const close = new RegExp(`</${name}\\s*>`, 'gi')
      close.lastIndex = cursor
      if (!close.exec(html)) break
      cursor = close.lastIndex
    }
    else if (name === 'dl' || name === '/dl') {
      if (name === 'dl') stack.push(pending)
      else stack.pop()
      pending = ''
      folder = folderName(stack)
    }
    else if (name === 'a' || name === 'h3') {
      if (capture === 'a') ignored++
      capture = name
      label = ''
      link = name === 'a' ? href(tag) : ''
    }
    else if (capture && name === `/${capture}`) {
      const title = decode(label).replace(/\s+/g, ' ').trim()
      if (capture === 'h3') pending = title
      else {
        const url = webURL(link)
        if (url && url.href.length <= 1000)
          entries.push({ folder, title: Array.from(title || url.hostname).slice(0, 50).join(''), url: url.href })
        else ignored++
      }
      capture = ''
    }
  }
  if (capture === 'a') ignored++
  if (!entries.length && !ignored)
    throw new Error('没有找到书签，请选择 Chrome 或 Edge 导出的 HTML 文件。')
  return { entries, ignored }
}

export function planBrowserBookmarks(file: BookmarkFile, groups: BookmarkGroup[]) {
  const known = new Set<string>()
  for (const group of groups) {
    for (const item of group.items) {
      const url = webURL(item.url)
      if (url) known.add(url.href)
    }
  }
  const folders = new Map<string, BrowserBookmark[]>()
  const pending: BrowserBookmark[] = []
  for (const entry of file.entries) {
    if (known.has(entry.url)) continue
    known.add(entry.url)
    pending.push(entry)
    const list = folders.get(entry.folder) ?? []
    list.push(entry)
    folders.set(entry.folder, list)
  }
  return { folders, pending, duplicates: file.entries.length - pending.length, ignored: file.ignored }
}

export function exportBrowserBookmarks(groups: BookmarkGroup[]) {
  const lines = ['<!DOCTYPE NETSCAPE-Bookmark-file-1>', '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">', '<TITLE>Bookmarks</TITLE>', '<H1>Bookmarks</H1>', '<DL><p>']
  let count = 0
  let skipped = 0
  for (const group of groups) {
    if (/^(?:system|系统)$/i.test(group.title.trim())) continue
    const bookmarks: string[] = []
    for (const item of group.items) {
      const url = webURL(item.url)
      if (!url) {
        skipped++
        continue
      }
      bookmarks.push(`        <DT><A HREF="${escapeHTML(url.href)}">${escapeHTML(item.title || url.hostname)}</A>`)
      count++
    }
    if (bookmarks.length) {
      lines.push(`    <DT><H3>${escapeHTML(group.title || '浏览器书签')}</H3>`, '    <DL><p>')
      for (const line of bookmarks) lines.push(line)
      lines.push('    </DL><p>')
    }
  }
  lines.push('</DL><p>', '')
  return { html: lines.join('\r\n'), count, skipped }
}

export interface BookmarkTransport {
  read: () => Promise<{ groups: BookmarkGroup[], revision: Sync.Revision }>
  group: (title: string, sort: number, revision: string) => Promise<number>
  add: (items: Panel.ItemInfo[], revision: string) => Promise<void>
}

// Every retry checks current data, limited to URLs approved in the preview.
export async function importBrowserBookmarks(approved: BrowserBookmark[], api: BookmarkTransport, progress: (written: number) => void) {
  const { groups, revision } = await api.read()
  const { folders, duplicates } = planBrowserBookmarks({ entries: approved, ignored: 0 }, groups)
  let cursor = BigInt(revision)
  let written = 0
  let sort = groups.reduce((max, g) => Math.max(max, g.sort), 0)
  for (const [title, entries] of folders) {
    const existing = groups.find(group => group.title === title)
    const groupID = existing?.id ?? await api.group(title, ++sort, String(cursor))
    if (!existing) cursor++
    let position = existing?.items.reduce((max, item) => Math.max(max, item.sort), 0) ?? 0
    for (let offset = 0; offset < entries.length; offset += 50) {
      const batch = entries.slice(offset, offset + 50).map(entry => ({
        itemIconGroupId: groupID,
        url: entry.url,
        title: entry.title,
        openMethod: 1,
        sort: ++position,
        icon: { itemType: 1, text: Array.from(entry.title)[0], backgroundColor: '#3465aa' },
      }))
      await api.add(batch, String(cursor))
      cursor += BigInt(batch.length)
      written += batch.length
      progress(written)
    }
  }
  const final = await api.read()
  if (planBrowserBookmarks({ entries: approved, ignored: 0 }, final.groups).pending.length)
    throw new Error('有书签尚未同步，请重试以核对剩余项目。')
  return { written, duplicates }
}
