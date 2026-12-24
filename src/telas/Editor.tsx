import { Moldura } from '../desenho/Moldura'

export function Editor() {
  return (
    <div className="tela editor">
      <header className="cabecalho">
        <h1 className="titulo">Editor</h1>
        <p>Aqui você vai desenhar os andares, os cômodos e as portas.</p>
      </header>
      <section className="prancheta com-moldura" aria-label="Folha de desenho">
        <Moldura estilo="dupla" semente={21} />
        <div className="vazio">
          <h2>A folha está em branco</h2>
          <p>A pena e a régua ainda não chegaram a esta mesa.</p>
        </div>
      </section>
    </div>
  )
}
