import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { gunzipSync } from 'node:zlib'

const dir = path.resolve(process.argv[2] ?? 'dist', 'assets')
const files = fs.readdirSync(dir).filter(name => /\.(?:js|css)$/.test(name))
assert.ok(files.length, 'Missing Web assets')
let checked = 0
for (const name of files) {
  const original = fs.readFileSync(path.join(dir, name))
  const compressed = path.join(dir, `${name}.gz`)
  if (!fs.existsSync(compressed)) {
    assert.ok(original.length < 1024, `Missing compressed variant for ${name}`)
    continue
  }
  assert.ok(gunzipSync(fs.readFileSync(compressed)).equals(original), `Mismatched compressed variant for ${name}`)
  checked++
}
console.log(`Verified ${checked} gzip variants against the final Web assets`)
