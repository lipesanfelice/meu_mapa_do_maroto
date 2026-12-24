import { useState } from 'react'
import { casaNova } from '../../casa/operacoes'
import type { Perfil } from '../../nuvem/banco'
import { criarCasa, plantaDoAparelho } from '../../nuvem/nuvem'
import { CamposDoPerfil, Campo, Formulario, usePedido } from './partes'

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function NovaCasa({ aoDesistir }: { aoDesistir?: () => void }) {
  const [nome, setNome] = useState('')
  const [perfil, setPerfil] = useState<Perfil>({ nome: '', tinta: 'lacre', pegada: 'pe' })
  const [emBranco] = useState(casaNova)
  const { ocupado, erro, rodar } = usePedido()
  const planta = plantaDoAparelho()

  return (
    <div className="com-ligacoes">
      <Formulario
        ocupado={ocupado}
        erro={erro}
        botao="Criar casa"
        aoEnviar={() => rodar(async () => {
          await criarCasa(nome, perfil, planta ?? emBranco)
          aoDesistir?.()
        })}
      >
        <h2>Criar uma casa</h2>
        <p>
          {planta
            ? `A planta deste aparelho vai junto: ${contar(planta.comodos.length, 'cômodo', 'cômodos')} em ${contar(planta.andares.length, 'andar', 'andares')}.`
            : 'Ela começa vazia, e você desenha a planta no editor.'}{' '}
          Só quem você convidar poderá ver.
        </p>
        <Campo rotulo="Nome da casa" placeholder="Ex.: Casa da praia" maxLength={40} required value={nome} onChange={(e) => setNome(e.target.value)} />
        <CamposDoPerfil perfil={perfil} aoMudar={setPerfil} />
      </Formulario>
      {aoDesistir && <div className="ligacoes"><button type="button" className="ligacao" onClick={aoDesistir}>Agora não</button></div>}
    </div>
  )
}
