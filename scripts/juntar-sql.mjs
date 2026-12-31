/**
 * Junta os arquivos de `supabase/migrations` em um só, para quem está começando
 * copiar e colar uma vez. Rode depois de criar um arquivo novo lá.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const pasta = new URL('../supabase/', import.meta.url)
const nomes = readdirSync(new URL('migrations/', pasta)).filter((n) => n.endsWith('.sql')).sort()
const partes = nomes.map((n) => readFileSync(new URL(`migrations/${n}`, pasta), 'utf8').trim())

writeFileSync(
  new URL('banco-completo.sql', pasta),
  `-- Mapa da Casa: o banco inteiro, para um projeto NOVO do Supabase.
-- Copie tudo, cole no SQL Editor e toque em Run, uma vez só.
-- Já tinha rodado algum arquivo da pasta migrations? Então não use este.
-- Feito por scripts/juntar-sql.mjs: não mude aqui.

${partes.join('\n\n')}
`,
)
