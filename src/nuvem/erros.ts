/** Troca o erro do servidor por uma frase que diga o que fazer. */
const FRASES: [RegExp, string][] = [
  [/invalid_credentials/, 'E-mail ou senha não conferem.'],
  [/email_not_confirmed/, 'Falta confirmar o e-mail: abra o link que enviamos.'],
  [/user_already_exists|email_exists/, 'Já existe uma conta com esse e-mail. Toque em "Já tenho conta".'],
  [/weak_password/, 'Escolha uma senha mais difícil, com 8 letras ou mais.'],
  [/same_password/, 'Essa já é a sua senha. Escolha outra.'],
  [/email_address_invalid|validation_failed/, 'Confira o e-mail: parece incompleto.'],
  [/signup_disabled/, 'As contas novas estão desligadas neste endereço.'],
  [/email_address_not_authorized|over_email_send_rate_limit/, 'O envio de e-mails deste app ainda não está pronto. Fale com quem cuida da casa.'],
  [/over_request_rate_limit/, 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'],
  [/convite_invalido/, 'Este convite venceu ou foi cancelado. Peça outro link.'],
  [/casa_cheia/, 'Esta casa já tem 30 moradores.'],
  [/casas_demais/, 'Você já participa de 20 casas.'],
  [/so_o_dono/, 'Só quem cuida da casa pode fazer isso.'],
  [/sem_login|PGRST30\d|session_not_found|refresh_token/, 'Sua entrada venceu. Entre de novo.'],
  [/PGRST20\d|42P01|42883/, 'O banco ainda não foi preparado: falta rodar o arquivo SQL do SUPABASE.md.'],
  [/fetch|network|load failed|timeout/i, 'Sem conexão. Verifique a internet e tente de novo.'],
]

export function frase(erro: unknown): string {
  const e = erro as { code?: string; message?: string; name?: string } | null
  const texto = `${e?.code ?? ''} ${e?.name ?? ''} ${e?.message ?? ''}`
  return FRASES.find(([padrao]) => padrao.test(texto))?.[1] ?? 'Algo deu errado. Tente de novo.'
}
