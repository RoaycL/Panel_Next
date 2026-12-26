export interface CalculatorState {
  expression: string
  previous?: string
  error?: 'invalid' | 'divisionByZero' | 'range'
}

const maxDigits = 14
const maxLength = 128

// Keep exact fractions until the final display. The input limit also bounds
// the size of every intermediate integer, including chained divisions.
export function calculate(expression: string): CalculatorState {
  const range = { expression, error: 'range' } as const
  if (expression.length > maxLength) return range
  if (!/^-?\d+(?:\.\d*)?(?:[+*/-]-?\d+(?:\.\d*)?)*$/.test(expression))
    return { expression, error: 'invalid' }

  let sum = 0n
  let sumDen = 1n
  let term = 0n
  let termDen = 1n
  for (const [, op, value] of expression.matchAll(/(^|[+*/-])(-?\d+(?:\.\d*)?)/g)) {
    const [whole, fraction = ''] = value.split('.')
    if (whole.replace('-', '').length + fraction.length > maxDigits) return range
    const numerator = BigInt(whole + fraction)
    const denominator = 10n ** BigInt(fraction.length)
    if (op === '*') {
      term *= numerator
      termDen *= denominator
    }
    else if (op === '/') {
      if (numerator === 0n) return { expression, error: 'divisionByZero' }
      term *= denominator
      termDen *= numerator
    }
    else {
      sum = sum * termDen + term * sumDen
      sumDen *= termDen
      term = op === '-' ? -numerator : numerator
      termDen = denominator
    }
  }
  const numerator = sum * termDen + term * sumDen
  const denominator = sumDen * termDen
  const negative = (numerator < 0n) !== (denominator < 0n)
  const a = numerator < 0n ? -numerator : numerator
  const b = denominator < 0n ? -denominator : denominator
  const places = maxDigits - (a / b).toString().length
  if (places < 0) return range
  const scale = 10n ** BigInt(places)
  const rounded = (a * scale + b / 2n) / b
  if ((a !== 0n && rounded === 0n) || rounded / scale >= 10n ** BigInt(maxDigits)) return range
  const fraction = (rounded % scale).toString().padStart(places, '0').replace(/0+$/, '')
  const text = String(rounded / scale) + (fraction ? `.${fraction}` : '')
  return { expression: negative && rounded ? `-${text}` : text, previous: expression }
}

export function calculatorKey(key: string): string | null {
  if (/^[\d+*/.=-]$/.test(key)) return key
  switch (key) {
    case 'Enter': return '='
    case 'Backspace': return '⌫'
    case 'Delete':
    case 'c':
    case 'C': return 'AC'
    case ',': return '.'
    case '×': return '*'
    case '÷': return '/'
    case '−': return '-'
    default: return null
  }
}

export function pressCalculator(state: CalculatorState, key: string): CalculatorState {
  if (key === 'AC') return { expression: '' }
  if (key === '⌫') return { expression: state.expression.slice(0, -1) }
  if (key === '=') return state.previous || state.error || !state.expression ? state : calculate(state.expression)

  const numeric = /^[\d.]$/.test(key)
  const text = (numeric && state.previous) || state.error ? '' : state.expression
  // The last signed operand starts after a binary operator or at index 0.
  const operand = text.match(/(?:^|[\d.][+*/-])(-?[\d.]*)$/)?.[1] ?? ''
  const prefix = text.slice(0, text.length - operand.length)
  let expression: string
  if (numeric) {
    if (key === '.') {
      if (operand.includes('.')) return state
      expression = text + (operand === '' || operand === '-' ? '0.' : '.')
    }
    else {
      if (operand.replace(/[-.]/g, '').length >= maxDigits) return { expression: text, error: 'range' }
      expression = (/^-?0$/.test(operand) ? text.slice(0, -1) : text) + key
    }
  }
  else if (key === '±') {
    expression = prefix + (operand.startsWith('-') ? operand.slice(1) : `-${operand}`)
  }
  else if (/^[+*/-]$/.test(key)) {
    if (operand === '-') return state
    if (operand || key === '-') expression = text + key
    else if (prefix) expression = prefix.slice(0, -1) + key
    else return state
  }
  else {
    return state
  }
  return expression.length > maxLength ? { expression: text, error: 'range' } : { expression }
}
