import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

const SESSAO = 'mapa-da-casa:sessao'

/** null enquanto o Supabase não for configurado: o app segue só neste aparelho. */
export const supabase =
  url && chave
    ? createClient(url, chave, {
        // PKCE volta do e-mail com "?code=", que não briga com as rotas em "#/".
        auth: { flowType: 'pkce', storageKey: SESSAO },
      })
    : null

/** Sem rede, a biblioteca não confirma a sessão vencida, mas ela continua guardada. */
export function pessoaGuardada(): { id: string; email?: string } | null {
  try {
    return JSON.parse(localStorage.getItem(SESSAO) ?? 'null')?.user ?? null
  } catch {
    return null
  }
}

/** Endereço do app sem a rota: para onde os e-mails voltam e base do link de convite. */
export const enderecoDoApp = () => `${location.origin}${location.pathname}`

/** Um link de e-mail vencido volta com o erro no lugar da rota. Lê e limpa. */
export function erroNoEndereco(): string | null {
  const texto = /[#?&]error(_code)?=/.test(location.hash + location.search) ? `${location.search}&${location.hash.slice(1)}` : ''
  if (!texto) return null
  const codigo = new URLSearchParams(texto).get('error_code') ?? 'desconhecido'
  history.replaceState(null, '', `${location.pathname}#/moradores`)
  return codigo === 'otp_expired'
    ? 'Esse link do e-mail venceu ou já foi usado. Peça outro.'
    : 'Esse link do e-mail não funcionou. Peça outro.'
}
