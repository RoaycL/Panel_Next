export function chineseNumber(input: string, money: boolean): string | null {
  const amount = input.trim()
  // Never coerce whole amounts to Number or silently round fractional cents.
  if (!/^-?\d{1,16}(?:\.\d{1,8})?$/.test(amount)) return null
  const [whole, fraction = ''] = amount.replace(/^-/, '').split('.')
  if (money && fraction.length > 2) return null
  const digits = money ? '零壹贰叁肆伍陆柒捌玖' : '零一二三四五六七八九'
  const small = money ? ['', '拾', '佰', '仟'] : ['', '十', '百', '千']
  const large = ['', '万', '亿', '万亿']
  let output = ''
  let pendingZero = false
  let group = false
  for (let i = 0; i < whole.length; i++) {
    const power = whole.length - i - 1
    const digit = Number(whole[i])
    if (!digit) pendingZero = !!output
    else {
      if (pendingZero) output += '零'
      output += digits[digit] + small[power % 4]
      pendingZero = false
      group = true
    }
    if (power % 4 === 0 && group) {
      output += large[power / 4]
      group = false
    }
  }
  const sign = amount.startsWith('-') && /[1-9]/.test(amount) ? '负' : ''
  if (!money) {
    const decimal = [...fraction].map(d => digits[Number(d)]).join('')
    return sign + (output || '零').replace(/^一十/, '十') + (decimal ? `点${decimal}` : '')
  }
  const jiao = Number(fraction[0] || 0)
  const fen = Number(fraction[1] || 0)
  if (!jiao && !fen) return `${sign + (output || '零')  }元整`
  const yuan = output ? `${output  }元` : ''
  return sign + yuan + (jiao ? `${digits[jiao]  }角` : yuan ? '零' : '') + (fen ? `${digits[fen]  }分` : '')
}

export function toLocalTime(stamp: string, milliseconds: boolean) {
  if (!/^-?\d{1,16}$/.test(stamp.trim())) return ''
  const date = new Date(Number(stamp) * (milliseconds ? 1 : 1000))
  if (!Number.isFinite(date.getTime()) || date.getFullYear() < 1 || date.getFullYear() > 9999) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, milliseconds ? 23 : 19)
}

// A repeated hour at the end of daylight saving time has two distinct stamps.
// Scale the original number without passing through a local wall-clock string.
export function switchStampUnit(stamp: string, milliseconds: boolean) {
  if (!toLocalTime(stamp, milliseconds)) return ''
  return String(milliseconds ? Math.floor(Number(stamp) / 1000) : Number(stamp) * 1000)
}

export function toStamp(local: string, milliseconds: boolean) {
  const date = new Date(local)
  if (!Number.isFinite(date.getTime())) return ''
  if (!local.endsWith('Z')) {
    // Reject JavaScript's automatic normalization of impossible dates and DST gaps.
    const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(local)
    if (!match) return ''
    const normalized = `${match[1]  }:${  match[2] || '00'  }.${  (match[3] || '').padEnd(3, '0')}`
    if (toLocalTime(String(date.getTime()), true) !== normalized) return ''
  }
  return String(milliseconds ? date.getTime() : Math.floor(date.getTime() / 1000))
}
