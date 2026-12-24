const SEM_INTERNET = /fetch|network|load failed|timeout|timed out|abort/i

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
  [/etiqueta_invalida/, 'Este link não é de nenhum cômodo das suas casas. Ele pode ter sido trocado por um novo.'],
  [/comodo_apagado/, 'Este cômodo não está mais na planta.'],
  [/sem_acesso/, 'Você não mora mais nesta casa.'],
  [/casa_cheia/, 'Esta casa já tem 30 moradores.'],
  [/casas_demais/, 'Você já participa de 20 casas.'],
  [/coruja_cansada/, 'A coruja precisa descansar: foram muitos recados seguidos. Espere um minuto.'],
  [/recado_repetido/, 'Esse recado acabou de ir. Espere um minuto para mandar de novo.'],
  [/coruja_perdida/, 'Esta carta não existe mais.'],
  [/sino_cansado/, 'Você tocou o sino há pouco. Espere um minuto e tente de novo.'],
  [/aviso_repetido/, 'Esse aviso acabou de tocar para todos.'],
  [/texto_invalido/, 'Escreva um texto mais curto.'],
  [/comodo_selado/, 'Este cômodo já tem um selo de outra pessoa.'],
  [/animais_demais/, 'Esta casa já tem 8 animais no mapa.'],
  [/animal_sumiu/, 'Este animal não está mais no mapa.'],
  [/cidade_invalida/, 'Não deu para usar esta cidade. Procure de novo.'],
  [/olhar_encerrado/, 'Este acesso acabou.'],
  [/links_demais/, 'Já há 10 links abertos. Cancele um antes de criar outro.'],
  [/quadros_demais/, 'Esta casa já tem 5 quadros. Desligue um antes.'],
  [/visitas_demais/, 'Esta casa já tem 20 visitas agora.'],
  [/clima_fora/, 'O serviço de clima não respondeu. Tente de novo daqui a pouco.'],
  [/sem_funcao|Functions\w+Error/, 'As notificações ainda não foram preparadas neste endereço, ou a internet caiu. O passo a passo está no NOTIFICACOES.md.'],
  [/so_o_dono/, 'Só quem cuida da casa pode fazer isso.'],
  [/sem_login|PGRST30\d|session_not_found|refresh_token/, 'Sua entrada venceu. Entre de novo.'],
  [/PGRST20\d|42P01|42883/, 'O banco ainda não foi preparado: falta rodar o arquivo SQL do SUPABASE.md.'],
  [SEM_INTERNET, 'Sem conexão. Verifique a internet e tente de novo.'],
]

const textoDe = (erro: unknown) => {
  const e = erro as { code?: string; message?: string; name?: string } | null
  return `${e?.code ?? ''} ${e?.name ?? ''} ${e?.message ?? ''}`
}

export const semInternet = (erro: unknown) => !navigator.onLine || SEM_INTERNET.test(textoDe(erro))

export function frase(erro: unknown): string {
  const texto = textoDe(erro)
  return FRASES.find(([padrao]) => padrao.test(texto))?.[1] ?? 'Algo deu errado. Tente de novo.'
}
