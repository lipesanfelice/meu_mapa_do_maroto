import { expect, test } from 'vitest'

test('nenhum arquivo se confunde com outro no Windows e no Mac', () => {
  // Lá, `Ceu.tsx` e `ceu.ts` são o mesmo nome em um import, e o app não abre.
  const nomes = Object.keys(import.meta.glob('./**/*.{ts,tsx}')).map((f) => f.replace(/\.tsx?$/, ''))
  const vistos = new Map<string, string>()
  const iguais = nomes.filter((n) => {
    const outro = vistos.get(n.toLowerCase())
    vistos.set(n.toLowerCase(), n)
    return outro !== undefined
  })
  expect(nomes.length).toBeGreaterThan(50)
  expect(iguais).toEqual([])
})

test('o SQL de um arquivo só está em dia com as migrações', () => {
  const partes = import.meta.glob<string>('../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true })
  const [completo] = Object.values(import.meta.glob<string>('../supabase/banco-completo.sql', { query: '?raw', import: 'default', eager: true }))
  const juntas = Object.keys(partes).sort().map((f) => partes[f]!.trim()).join('\n\n')
  // Se falhar, rode `npm run juntar-sql`.
  expect(completo!.trimEnd().endsWith(juntas)).toBe(true)
})
