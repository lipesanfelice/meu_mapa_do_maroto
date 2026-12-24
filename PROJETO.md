# Mapa da Casa

App web que mostra a planta de uma casa como um mapa antigo em pergaminho, com
os moradores marcados nele. Este arquivo guarda as decisões do projeto. Leia
antes de começar uma etapa e atualize ao terminar.

## Como rodar

```bash
npm install
npm run dev      # desenvolvimento
npm test         # testes da geometria do traço e da tinta
npm run build    # confere os tipos e gera dist/
```

## Situação

| Parte | Estado |
| --- | --- |
| Sistema visual, abertura, navegação | pronto |
| Início | pronto (capa) |
| Editor, Moradores, Mapa | telas vazias, sem ferramentas |
| Tipos de dados | definidos, ainda sem uso nas telas |
| Guardar dados | não existe |
| Login e localização | fora de propósito, ficam para depois |

## Regras que valem sempre

1. **Arte 100% original.** Nada de imagens, logos, músicas, nomes, frases ou
   fontes de filmes. Isso inclui os símbolos que lembram um filme específico:
   não usamos pegadas andando nem faixas com o nome da pessoa.
2. **Nossos símbolos:** a *chama* marca uma pessoa, a *tinta* revela e recolhe,
   a *rosa dos ventos* usa N, S, L e O.
3. **Tudo é desenhado em SVG por código.** Sem fotos nem texturas prontas.
4. **Celular primeiro.** Alvos de toque com 44px ou mais, sem rolagem lateral a
   partir de 320px, e funcionando com o aparelho deitado.
5. **Legível antes de antigo.** Texto corrido em Alegreya, com 16px ou mais.
6. **Interface, código e documentos em português.** Nos nomes do código, sem
   acentos.
7. **A interface não finge.** Não há botão que não faça nada.

## Tecnologia

- React, TypeScript (modo estrito) e Vite. Testes com Vitest.
- **React Router com hash** (`/#/editor`): funciona em qualquer hospedagem
  estática, sem configurar o servidor.
- **CSS puro** com variáveis; sem biblioteca de componentes.
- **Fontes dentro do app** (pacotes Fontsource, licença SIL OFL): nenhuma
  chamada a servidores de terceiros.

## Onde fica cada coisa

```
src/
  App.tsx        rotas e fases da abertura
  tipos/         modelo de dados
  desenho/       sistema visual: traço, molduras, papel, ícones, ilustrações
  abertura/      cálculo da tinta (tinta.ts) e animação (Abertura.tsx)
  telas/         Casca (borda e navegação) e as quatro telas
  estilos/       tokens.css, base.css, telas.css, fontes.css
```

## Sistema visual

- **Cores:** só pelas variáveis de `estilos/tokens.css`. As tintas de texto e as
  seis tintas dos moradores têm contraste mínimo de 4,5:1 sobre `--papel-claro`
  e `--papel`. Sobre `--papel-escuro` (só nos cantos da folha), use `--tinta` ou
  `--tinta-diluida`.
- **Letras:** IM Fell English nos títulos, botões e nomes no mapa; Alegreya no
  resto.
- **Traço:** `desenho/traco.ts` cria linhas trêmulas a partir de uma *semente*.
  A mesma semente dá sempre o mesmo desenho. **Nunca use `Math.random()` para
  desenhar**, senão o traço treme a cada atualização da tela.
- **`<Moldura>`** desenha a borda no tamanho real do elemento, sem esticar. O
  elemento em volta precisa da classe `com-moldura`.
- **`<Traco>`** é o risco que se desenha sozinho na abertura. Para linha
  pontilhada use `<path>` comum, porque a animação ocupa o `stroke-dasharray`.
- **Desempenho:** nada de filtros SVG animados, que travam celulares. O grão do
  papel é uma imagem repetida e parada; as sombras são traços sobrepostos.
- Só existe tema claro: o papel é a identidade do app.

## Abertura

1. **Em branco:** só o papel e o botão "Revelar". O app já está montado por
   baixo, invisível e inerte.
2. **Revelando (3,6 s):** a tinta parte do ponto do toque. O contorno das manchas
   vira o `clip-path` do app, e cada risco se desenha quando a tinta chega nele.
3. **Revelado:** a camada da abertura é removida e o foco vai para o conteúdo.

A abertura aparece uma vez por aba (`sessionStorage`), em qualquer tela.
"Recolher a tinta", no Início, volta à folha em branco. Com "reduzir movimento"
ligado no aparelho, a troca é imediata.

## Modelo de dados

Definido e comentado em `src/tipos/index.ts`.

```
Casa ─┬─ Andar ─┬─ Comodo
      │         └─ Porta (liga dois cômodos, ou um cômodo e o lado de fora)
      └─ Morador ── Presenca (em casa, fora ou desconhecida)
```

- **Entidades planas, ligadas por id**, em vez de uma árvore. Cabe em qualquer
  banco, e uma presença muda sem reescrever a casa.
- **Ids com tipo próprio:** o TypeScript não deixa trocar um `MoradorId` por um
  `ComodoId`.
- **Centímetros inteiros**, com o y crescendo para baixo, como no SVG. O zoom é
  assunto da tela e não dos dados.
- **Cômodo é um polígono**, para aceitar cômodos em L.
- **Paredes não são guardadas:** saem dos contornos. A porta guarda centro,
  ângulo e largura.
- **Presença não guarda histórico**, só a situação atual e desde quando. Em casa
  sem cômodo conhecido é um estado válido.

## Próximas etapas (sugestão)

1. **Editor:** andares, cômodos e portas, com encaixe na grade, desfazer e
   refazer. Guardar no próprio aparelho.
2. **Moradores:** criar, editar e remover; escolher a tinta.
3. **Mapa:** desenhar a casa real com o mesmo traço, trocar de andar, zoom e
   arrastar; presença marcada à mão.
4. **Login e casa compartilhada.**
5. **Localização**, por último.

## Em aberto

- **Escadas:** hoje são um cômodo do tipo `escada`, sem ligação entre andares.
  Decidir no editor se é preciso guardar essa ligação.
- **Passo da grade** do editor (sugestão: 25 cm).
- **Onde guardar os dados** quando houver mais de um aparelho.
- **Privacidade, a decidir antes da localização:** a proposta é cada pessoa ligar
  a própria presença, poder pausá-la quando quiser, e ninguém ver histórico.
