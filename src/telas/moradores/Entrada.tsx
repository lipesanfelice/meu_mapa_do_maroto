import { useState } from 'react'
import { criarConta, entrar, pedirSenhaNova, trocarSenha } from '../../nuvem/nuvem'
import { Campo, Formulario, usePedido } from './partes'

type Modo = 'entrar' | 'criar' | 'esqueci'

/** Entrar, criar conta ou pedir uma senha nova. */
export function Entrada({ comecar = 'entrar' }: { comecar?: Modo }) {
  const [modo, setModo] = useState<Modo>(comecar)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [enviado, setEnviado] = useState<string | null>(null)
  const { ocupado, erro, setErro, rodar } = usePedido()

  const trocar = (m: Modo) => {
    setModo(m)
    setErro(null)
    setEnviado(null)
  }

  const enviar = () =>
    rodar(async () => {
      if (modo === 'entrar') await entrar(email, senha)
      else if (modo === 'criar') {
        if (!(await criarConta(email, senha))) {
          setEnviado(`Abra o link que enviamos para ${email}, neste mesmo navegador, e a conta estará pronta. Se você já tinha conta, é só entrar.`)
        }
      } else {
        await pedirSenhaNova(email)
        setEnviado(`Se houver uma conta com ${email}, chega um link para escolher outra senha. Abra neste mesmo navegador.`)
      }
    })

  if (enviado) {
    return (
      <div className="formulario" role="status">
        <h2>Veja o seu e-mail</h2>
        <p>{enviado}</p>
        <button type="button" className="ligacao" onClick={() => trocar('entrar')}>Voltar para entrar</button>
      </div>
    )
  }

  return (
    <div className="com-ligacoes">
      <Formulario
        ocupado={ocupado}
        erro={erro}
        botao={{ entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Enviar link' }[modo]}
        aoEnviar={enviar}
      >
        <h2>{{ entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Trocar a senha' }[modo]}</h2>
        <Campo rotulo="E-mail" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        {modo !== 'esqueci' && (
          <Campo
            key={modo}
            rotulo="Senha"
            type="password"
            autoComplete={modo === 'criar' ? 'new-password' : 'current-password'}
            minLength={modo === 'criar' ? 8 : undefined}
            dica={modo === 'criar' ? 'Com 8 letras ou mais.' : undefined}
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        )}
      </Formulario>
      <div className="ligacoes">
        {modo !== 'criar' && <button type="button" className="ligacao" onClick={() => trocar('criar')}>Criar conta</button>}
        {modo !== 'entrar' && <button type="button" className="ligacao" onClick={() => trocar('entrar')}>Já tenho conta</button>}
        {modo === 'entrar' && <button type="button" className="ligacao" onClick={() => trocar('esqueci')}>Esqueci a senha</button>}
      </div>
    </div>
  )
}

export function SenhaNova() {
  const [senha, setSenha] = useState('')
  const { ocupado, erro, rodar } = usePedido()
  return (
    <Formulario ocupado={ocupado} erro={erro} botao="Guardar senha" aoEnviar={() => rodar(() => trocarSenha(senha))}>
      <h2>Escolha uma senha nova</h2>
      <Campo rotulo="Senha nova" type="password" autoComplete="new-password" minLength={8} dica="Com 8 letras ou mais." required value={senha} onChange={(e) => setSenha(e.target.value)} />
    </Formulario>
  )
}
