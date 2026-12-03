const fs = require('node:fs')
const path = require('node:path')
const ts = require(path.resolve(__dirname, '../node_modules/typescript'))

const groups = [
  ['ai', ['adaptiveAi']],
  ['mob', ['mobWardrobe', 'mobNames']],
  ['blackjack', ['blackjackCatalog', 'blackjackWealth', 'blackjackEngine', 'blackjackStore', 'blackjackReview']],
  ['seotda', ['prng', 'seotdaRules', 'seotdaAi', 'seotdaEngine']],
  ['poker', ['pokerRules', 'pokerEngine', 'pokerReview']],
  ['holdem', ['holdemRules', 'holdemAi', 'holdemEngine']],
]

for (const [dir, files] of groups) {
  const outDir = path.join(__dirname, 'modules', dir)
  fs.mkdirSync(outDir, { recursive: true })
  for (const name of files) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', dir, name + '.ts'), 'utf8')
    const { outputText } = ts.transpileModule(src, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    const rewritten = outputText.replace(/from '(\.\.?\/[^']+)'/g, "from '$1.mjs'")
    fs.writeFileSync(path.join(outDir, name + '.mjs'), rewritten)
  }
}
