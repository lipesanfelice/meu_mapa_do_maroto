import type { ReactNode } from 'react'
import { Notificacoes } from '../correio/GavetaDasNotificacoes'
import { Gaveta } from '../editor/Gaveta'
import { useLoja } from '../casa/loja'
import { podeDesenhar, useNuvem } from '../nuvem/nuvem'
import { abrirVivo } from '../vivo/vivo'
import { provar } from '../som/sons'
import { abrirAjustes, ajustar, useAjustes } from './ajustes'
import { instalar, useInstalacao } from './instalar'

/** `deFora`: no quadro e na visita só há o que é do aparelho, e nada da casa. */
export function FolhaDeAjustes({ deFora }: { deFora?: boolean }) {
  const { parado, contraste, sons, vivo, nomesMagicos, epoca } = useAjustes()
  const desenha = podeDesenhar(useNuvem())
  const { comodos } = useLoja().dados
  return (
    <div className="ajustes">
      <Gaveta titulo="Ajustes" aoFechar={() => abrirAjustes(false)}>
        <div>
          <Chave nome="Reduzir animações" ligada={parado} aoMudar={(sim) => ajustar({ parado: sim })}>
            Ninguém caminha: as pessoas só aparecem no lugar novo.
          </Chave>
          <Chave nome="Mais contraste" ligada={contraste} aoMudar={(sim) => ajustar({ contraste: sim })}>
            Papel liso e claro, com tinta mais escura.
          </Chave>
          <Chave
            nome="Sons"
            ligada={sons}
            aoMudar={(sim) => {
              ajustar({ sons: sim })
              if (sim) void provar()
            }}
          >
            {deFora ? 'Passos e papel.' : 'Passos, papel, coruja e sino.'} Só com o mapa aberto.
          </Chave>
          <Chave nome="Mapa vivo" ligada={vivo} aoMudar={(sim) => ajustar({ vivo: sim })}>
            Céu, velas nos cômodos com gente, vapor na cozinha e animais.
          </Chave>
          <Chave nome="Nomes mágicos" ligada={nomesMagicos} aoMudar={(sim) => ajustar({ nomesMagicos: sim })}>
            Mostra no mapa os apelidos dos cômodos, se a casa tiver.
          </Chave>
          <Chave nome="Enfeites de época" ligada={epoca} aoMudar={(sim) => ajustar({ epoca: sim })}>
            Neve, luzes e árvore no Natal.
          </Chave>
          {!deFora && desenha && comodos.length > 0 && <button type="button" className="ligacao" onClick={() => abrirVivo({ qual: 'nomes' })}>Escolher os nomes mágicos</button>}
          <p><small>Estas chaves valem só neste aparelho.</small></p>
        </div>
        {!deFora && <Notificacoes />}
        <Instalar />
      </Gaveta>
    </div>
  )
}

function Chave({ nome, ligada, aoMudar, children }: { nome: string; ligada: boolean; aoMudar: (sim: boolean) => void; children: ReactNode }) {
  return (
    <label className="chave">
      <input type="checkbox" role="switch" checked={ligada} onChange={(e) => aoMudar(e.target.checked)} />
      <span>
        <strong>{nome}</strong>
        <small>{children}</small>
      </span>
    </label>
  )
}

function Instalar() {
  const situacao = useInstalacao()
  return (
    <section className="instalar">
      <h3>Instalar no aparelho</h3>
      {situacao === 'instalado' && <p>O mapa já está instalado aqui.</p>}
      {situacao === 'pronto' && (
        <>
          <p>Ele abre em janela própria, com ícone na tela inicial.</p>
          <button type="button" className="etiqueta etiqueta--cheia" onClick={() => void instalar()}>Instalar</button>
        </>
      )}
      {situacao === 'iphone' && (
        <p>
          No Safari, toque em <strong>Compartilhar</strong> e em <strong>Adicionar à Tela de Início</strong>. Na primeira vez, o app
          instalado pode pedir para entrar na conta de novo.
        </p>
      )}
      {situacao === 'menu' && (
        <p>
          Abra o menu do navegador e procure <strong>Instalar</strong> ou <strong>Adicionar à tela inicial</strong>. Se não houver, este
          navegador não instala apps.
        </p>
      )}
    </section>
  )
}
