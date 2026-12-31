# Mapa da Casa

App web que mostra a planta de uma casa como um mapa antigo em pergaminho, com
os moradores marcados nele. Este arquivo guarda as decisões do projeto. Leia
antes de mudar algo e atualize ao terminar. Para conhecer e usar o app, veja o `README.md`.

## Como rodar

```bash
npm start        # instala o que falta e abre o app; é o que os arquivos iniciar-* rodam
npm run dev      # desenvolvimento, depois de instalado
npm test         # testes do traço, da planta, do salvamento, da presença, do mapa, do correio, dos enfeites e das visitas
npm run test:banco   # regras de acesso, contra um Supabase local (veja SUPABASE.md)
npm run build    # confere os tipos e gera dist/
```

Para pôr no ar, veja `PUBLICAR.md`; para as notificações, `NOTIFICACOES.md`.

## Situação

| Parte | Estado |
| --- | --- |
| Sistema visual, abertura, navegação | pronto |
| Início | pronto (capa) |
| Editor | pronto |
| Mapa | pronto: pegadas que caminham, faixas com o nome, zoom, andares, busca, ao vivo |
| Moradores | contas, convites, perfil, presença, sair |
| Presença | toque no mapa, QR code ou NFC por cômodo, e GPS só para "em casa" ou "fora" |
| Comunicação | coruja, sino da casa e selos nas portas, ao vivo |
| Mapa vivo | céu, velas, reações, nomes mágicos e animais; falta conferir o Open-Meteo de verdade |
| Quadro e visitas | prontos; falta conferir em um tablet de verdade |
| Enfeites de época | Natal, pelo calendário ou por escolha do dono, e Ano Novo por cima |
| Notificações | prontas; o envio por Google e Apple ainda não foi testado de verdade |
| Instalar (PWA) | pronto; conferido no Chromium, falta conferir em aparelhos de verdade |
| Publicação | no ar em <https://lipesanfelice.github.io/meu_mapa_do_maroto/>, com o Supabase ligado; publicar é manual, em `.github/workflows/publicar.yml` |
| Guardar dados | Supabase, com cópia no aparelho; sem login, só no aparelho |

## Regras que valem sempre

1. **Arte 100% original.** Nada de imagens, logos, músicas, sons, nomes, frases ou
   fontes de filmes. Pegadas que andam e faixas com o nome fazem parte do app,
   mas com desenho nosso: seis pegadas próprias, e a faixa é uma
   tira de papel rasgado com costura na cor da pessoa. A coruja que leva recados e o selo
   de cera na porta também: desenhados pena a pena por código, sem copiar os de ninguém.
2. **Nossos símbolos:** as *pegadas* marcam uma pessoa (dentro de um selo quando está
   parada), a *tinta* revela e recolhe, a *rosa dos ventos* usa N, S, L e O, a *coruja*
   leva um recado a uma pessoa, o *sino* fala com todos, o *selo de cera* pede algo a
   quem chega à porta, a *vela* diz que há alguém no cômodo e as *patinhas* são de enfeite.
3. **Tudo é desenhado em SVG por código.** Sem fotos nem texturas prontas.
4. **Celular primeiro.** Alvos de toque com 44px ou mais, sem rolagem lateral a
   partir de 320px, e funcionando com o aparelho deitado.
5. **Legível antes de antigo.** Texto corrido em Alegreya, com 16px ou mais.
6. **Interface, código e documentos em português.** Nos nomes do código, sem
   acentos. Dois arquivos da mesma pasta nunca diferem só por maiúsculas ou pela
   extensão: no Windows e no Mac um é confundido com o outro, e um teste confere.
7. **A interface não finge.** Não há botão que não faça nada.

## Tecnologia

- React, TypeScript (modo estrito) e Vite. Testes com Vitest.
- **React Router com hash** (`/#/editor`): funciona em qualquer hospedagem
  estática, sem configurar o servidor.
- **CSS puro** com variáveis; sem biblioteca de componentes.
- **Fontes dentro do app** (pacotes Fontsource, licença SIL OFL): nenhuma
  chamada a servidores de terceiros.
- **Supabase** para contas, banco e tempo real. Só existe se as
  variáveis do `.env.example` estiverem preenchidas.
- **Open-Meteo** para o tempo, e só depois que o dono escolhe uma cidade. Sem chave. São
  as duas únicas conversas com fora.
- **uqr** desenha os QR codes no próprio aparelho: o link secreto não passa por nenhum
  site de gerar código.

## Onde fica cada coisa

```
src/
  App.tsx        rotas e fases da abertura
  tipos/         modelo de dados
  desenho/       sistema visual: traço, molduras, papel, ícones, ilustrações
  casa/          geometria, operações, catálogo de móveis e modelos, loja
  planta/        desenha um andar a tinta (usado no Editor e no Mapa)
  mapa/          caminho, passos, lugares, faixas, animação e folha com zoom
  ajustes/       animações, contraste, sons e instalação
  som/           sons feitos por código
  correio/       coruja, sino, selos e notificações: regras, estado, desenhos e gavetas
  vivo/          céu, velas, reações, nomes mágicos e animais
  epoca/         temas de época: calendário, lugares dos enfeites e desenhos
  portaria/      quem olha de fora: o que os moradores veem, e o quadro ou a visita
  editor/        gestos, vista (zoom), alvos de toque e gavetas
  presenca/      quem está onde: leituras, regras, fila sem internet e sensores
  nuvem/         Supabase: cliente, consultas, sincronia da planta e estado ao vivo
  abertura/      cálculo da tinta (tinta.ts) e animação (Abertura.tsx)
  telas/         Casca (borda e navegação), as quatro telas, o convite, o quadro e a visita
  telas/moradores/  formulários e blocos da tela Moradores
  estilos/       tokens.css, base.css, telas.css, editor.css, mapa.css, correio.css, vivo.css, fora.css, moradores.css, fontes.css
public/
  sw.js                 guarda o app no aparelho, para abrir sem internet, e recebe as notificações
  manifesto.webmanifest nome, ícones e atalhos do app instalado
  icone.svg             o desenho; os icone-*.png são cópias dele em tamanhos fixos
  tela-*.jpg            telas de uma casa inventada, mostradas ao instalar
supabase/
  migrations/    tabelas e regras de acesso
  functions/     avisar: manda as notificações (Deno, um arquivo só)
  testes/        prova de que uma casa não lê a outra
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
"Recolher a tinta", no Início, volta à folha em branco. Com "Reduzir animações"
ligado (veja "Ajustes"), a troca é imediata.

## Editor

**Princípio: sem modos escondidos.** Arrastar no papel vazio cria um cômodo,
arrastar uma coisa move essa coisa, dois dedos aproximam e deslizam. O único modo
é o de portas, que tem aviso na tela e botão "Pronto".

- **Cômodos nunca se sobrepõem.** Ao esbarrar em um vizinho, o cômodo para na
  parede dele. Não existe estado de erro para a pessoa consertar.
- **Encaixe:** grade de 25 cm, e antes dela as paredes por perto, inclusive as do
  andar de baixo. Lado mínimo de 1 m; um risco menor que isso é ignorado.
- **Alças só no meio dos lados.** Nos cantos elas roubavam o gesto mais comum, que
  é riscar um cômodo a partir do canto do anterior.
- **O que está dentro vai junto:** mover um cômodo leva móveis e escadas; apagar,
  apaga. A porta é do primeiro cômodo em `liga`, anda com ele e, se ele for
  apagado, fica para o vizinho. Duas portas no mesmo vão viram uma.
- **Modelos prontos** já vêm mobiliados e se encostam sozinhos na casa, sempre com
  uma parede em comum onde caiba uma porta.
- **O editor só cria retângulos.** O modelo de dados aceita cômodos em L, mas
  `cabe`, `caixaDoComodo` e redimensionar tratam o cômodo pela caixa em volta.
- **Desfazer:** cada arrasto conta como um passo, até 200, só enquanto a página
  está aberta. O desfazer leva ao andar em que a mudança foi feita.
- **Durante um arrasto** nada é gravado: o desenho mostra um *rascunho*, sempre
  calculado a partir dos dados do começo do gesto.
- **A folha cancela o `touchstart`** de propósito. Sem isso, o Chrome engole o
  primeiro toque em um botão depois de um arrasto solto em movimento.
- **Teclado:** Enter passa de um item a outro, setas movem, Shift e setas mudam o
  tamanho, Delete apaga, Ctrl+Z e Ctrl+Shift+Z desfazem e refazem.

## Salvamento

Com login, veja também "Casa compartilhada", abaixo.

`src/casa/loja.ts` grava a casa em `localStorage` a cada mudança, com um número de
versão. Se o formato mudar, aumente `VERSAO` e converta a versão antiga em
`lerGuardado`: hoje, um conteúdo de versão desconhecida é separado em
`mapa-da-casa:casa:ilegivel` e a casa começa vazia. Abas abertas ao mesmo tempo se
atualizam. Se o aparelho não deixar gravar, o editor avisa.

## Mapa

```
presenças do banco ─> palco ─> pegadas, selos e faixas
                       │
                       ├─ rota.ts    por quais portas e escadas passar
                       ├─ passos.ts  onde fica cada pisada, e para onde aponta
                       ├─ vagas.ts   onde cada pessoa para dentro do cômodo
                       └─ faixas.ts  põe os nomes sem um cobrir o outro
```

- **O caminho é imaginado.** O app só sabe o cômodo de antes e o de agora. Desenha o
  trajeto mais curto pelas portas e escadas, desviando dos móveis. Não é por onde a
  pessoa passou, e nada disso é guardado.
- **Sem porta ligando os cômodos**, as pegadas somem de um lado e surgem do outro. Quem
  chega ou sai usa a porta da rua, se houver.
- **Ao abrir o mapa ninguém caminha:** só mudanças vistas com a tela aberta.
- **Faixas nunca se cobrem.** Se não couber ao lado da pessoa, a faixa se afasta e um fio
  mostra de quem é. As faixas podem cobrir o nome de um cômodo, se faltar espaço.
- **Mais de 30 minutos sem notícia:** faixa e selo tracejados, com a idade.
- **Procurar** leva ao andar da pessoa, aproxima e passa a acompanhá-la. Mexer na folha ou
  trocar de andar não é desfeito enquanto ela estiver parada.
- **Zoom:** dois dedos, roda, toque duplo, botões ou as teclas +, -, 0 e setas. A conta é a
  mesma do editor (`editor/vista.ts`).
- **A rosa dos ventos é enfeite:** o N aponta para cima, e não para o norte da casa.
- **Desempenho:** só há quadros de animação enquanto alguém anda ou a tinta seca.

## Ajustes

Ficam em `localStorage` (`mapa-da-casa:ajustes`) e valem só no aparelho.

- **Reduzir animações** e **Mais contraste** começam como o aparelho pede. No CSS, use
  `[data-movimento='parado']` e `[data-contraste='forte']`, e não `@media`: a escolha da
  pessoa vale mais que a do aparelho.
- **Contraste:** 4,5:1 no normal e 7:1 no forte. `mapa.test.ts` confere as cores.
- **Sons** começam desligados e são sintetizados na hora (`som/sons.ts`), sem arquivos.
- **Mapa vivo** e **Nomes mágicos** começam ligados. Desligar o primeiro tira céu, velas,
  reações e animais, e o aparelho deixa de perguntar o tempo.
- **Enfeites de época** começam ligados e não dependem do mapa vivo.
- **Notificações** têm escolhas próprias, também por aparelho (veja "Comunicação").

## Casa compartilhada

O passo a passo para configurar está em `SUPABASE.md`.

**Quem pode o quê**, garantido pelo banco (RLS), e não pela tela:

| | De fora | Morador | Dono |
| --- | --- | --- | --- |
| Ver casa, planta e moradores | não | sim | sim |
| Ver presenças | não | de quem não está invisível | de quem não está invisível |
| Desenhar a planta | não | não | sim |
| Convidar, remover | não | não | sim |
| Mudar perfil e presença | não | só os seus | só os seus |
| Ler uma coruja | não | só quem manda e quem recebe | só quem manda e quem recebe |
| Tocar o sino, pôr selo | não | sim | sim |
| Trocar ou tirar um selo | não | só o que pôs | qualquer um |
| Pôr, mudar e tirar animais | não | sim | sim |
| Escolher a cidade, os nomes mágicos e o tema | não | não | sim |
| Ver quem visita e quais quadros há | não | sim | sim |
| Criar e encerrar visitas e quadros | não | não | sim |

Quem olha de fora (quadro ou visita) não entra nesta tabela: veja "Quadro e visitas".

- **Ao criar um arquivo em `supabase/migrations`,** rode `npm run juntar-sql`: ele refaz o
  `banco-completo.sql`, que quem começa cola de uma vez. Um teste avisa se esquecer.
- **Ao criar uma tabela nova:** ligue o RLS, tire as permissões padrão, conceda só
  o necessário a `authenticated` e acrescente a tabela ao teste de isolamento. Um
  teste já falha se alguma tabela pública ficar sem RLS.
- **Toda escrita que muda quem é membro passa por função** (`criar_casa`,
  `criar_convite`, `aceitar_convite`). Não existe permissão de inserir em `membros`.
- **Convite:** segredo aleatório que só aparece ao criar; o banco guarda o resumo
  (SHA-256). Vale de 1 hora a 7 dias, para várias pessoas. Vai depois do `#`, para
  não ficar em registros de servidor. Remover alguém, ou o dono sair, cancela os
  convites abertos, para ninguém voltar por um link antigo.
- **Invisível é igual a "sem informação"** para os outros, inclusive para o dono:
  não vem linha nenhuma, nem aviso de que algo mudou.
- **A casa nunca fica sem dono:** se ele sai, passa para quem mora há mais tempo. Se
  não sobra ninguém, a casa é apagada com a planta. A tela avisa antes.
- **O tempo real só traz o assunto** ("planta", "membros", "presencas",
  "correio", "enfeites", "portaria"), nunca o
  conteúdo. A cada aviso o app lê de novo, passando pelas regras. O canal
  `casa:<id>` é privado, e só o banco fala nele.
- **Nunca se grava por cima sem saber:** cada gravação da planta diz a versão que
  conhece (`nuvem/sincronia.ts`). Se dois aparelhos mudaram, a pessoa escolhe.
- **Sem rede, o desenho continua**, na cópia local, e é enviado depois, mesmo que o
  app tenha sido fechado.
- **Migração:** criar a casa leva a planta do aparelho; a cópia local só é apagada
  depois de lida de volta do banco e conferida. Se a casa já existe e está vazia, a
  tela Moradores oferece usar a planta do aparelho.
- **Sair da conta, ou da casa, apaga as cópias** deste aparelho.
- **Login por e-mail e senha**, porque o envio de e-mails embutido no Supabase só
  entrega para a equipe do projeto. Com SMTP próprio, dá para trocar por link.

## Presença

Tudo fica em `src/presenca/`, separado das telas e do banco.

```
toque no mapa ─┐
QR code / NFC ─┼─> Leitura ─> central ─> banco ─> os outros moradores
GPS ───────────┤             (regras,
sensor futuro ─┘              fila)
```

| Arquivo | Papel |
| --- | --- |
| `leitura.ts` | o contrato: o que é uma `Leitura` e o que é um `Sensor` |
| `regras.ts` | funções puras: 30 minutos, o que vale mais, como descrever |
| `central.ts` | recebe leituras de qualquer fonte, guarda a última sem internet e envia |
| `localizacao.ts` | o único sensor de hoje, o GPS |
| `presenca.ts` | liga tudo ao app; é onde fica a lista `SENSORES` |

**Para acrescentar um sensor** (Bluetooth, porta, Wi-Fi): crie um arquivo que cumpra
`Sensor` e ponha-o em `SENSORES`. `central.test.ts` tem um exemplo. Um sensor que não
rode no navegador vai precisar de uma função própria no banco.

- **Sem histórico:** há uma linha por morador, com a última notícia. Sem internet, a
  fila guarda uma leitura só, e nunca uma lista.
- **Coordenadas não saem do aparelho.** Cada pessoa marca "estou em casa agora", e o
  ponto fica no `localStorage` dela. O banco só recebe "em casa" ou "fora", e um teste
  confere que não existe coluna para mais nada.
- **Na dúvida, o GPS não muda nada.** A conta usa a margem de erro que o aparelho
  informa; "fora" precisa de duas leituras seguidas. Raio de 80 m.
- **A palavra da pessoa vale mais:** por 10 minutos, um sensor não contradiz um toque
  ou uma etiqueta. E o GPS confirma a casa sem apagar o cômodo.
- **Dois relógios por pessoa:** `visto_em` (a casa) e `comodo_em` (o cômodo). Daí
  "em casa, visto por último há 45 min: Sala".
- **O app manda a idade da leitura, não a hora**, e o banco devolve a idade também.
  Relógio errado no celular não atrapalha, e uma leitura atrasada não passa por cima
  de uma mais nova.
- **Invisível pausa o GPS.** Ao reaparecer, o que tiver mais de 30 minutos some, para
  "visto por último" não contar por onde a pessoa andou escondida.
- **Permissão:** o navegador só é perguntado depois de um toque, nunca ao abrir o app.
- **Etiquetas:** o segredo fica legível para o dono, que precisa reimprimir. Sozinho não
  abre nada: só marca quem já é membro. Não muda ao editar a planta. O segredo sai do
  endereço depois de usado, para uma aba reaberta não marcar a pessoa de novo.
- **No mapa são dois toques:** escolher o cômodo e "Estou aqui". Assim, olhar o mapa
  não move ninguém.
- **O navegador não rastreia em segundo plano.** A tela diz isso ao lado do botão que
  liga a localização. Com o app aberto, lê a cada 2 minutos.
- **`public/sw.js`** só guarda os arquivos do app, e as páginas tentam a rede primeiro.
  Se mudar algo nele, teste abrir uma etiqueta sem internet com o app fechado.
- **O tempo real pode perder avisos** quando o servidor acaba de acordar. Por isso o app
  relê as presenças a cada minuto enquanto está na tela.

Rotas: `#/aqui/<segredo>` é o link da etiqueta, e `#/etiquetas` a folha para imprimir (só
quem cuida da casa).

## Comunicação

Fica em `src/correio/`. Nenhuma tabela do correio é lida ou escrita direto pelo app: tudo
passa por funções do banco (`mandar_coruja`, `tocar_sino`, `selar_comodo`, `ler_correio`...).

- **Coruja:** recado de até 140 letras, para uma pessoa. Chega lacrado e some em 7 dias.
  Nem o dono da casa lê a dos outros, e a casa não fica sabendo que alguém escreveu: o
  aviso vai pelo canal `membro:<id>`, só dos dois. Só eles veem o voo.
- **Entregue** quer dizer que chegou ao app ou ao aparelho; **lida**, que a pessoa tocou em
  "Abrir".
- **O voo não conta nada que o mapa já não mostre.** Quem não está à vista no andar fica
  "além da beira do papel", e ninguém sabe se está fora, invisível ou em outro andar.
- **Sino:** até 80 letras, para todos. Salta na tela por 30 minutos e some em 24 horas.
- **Selo:** um por cômodo, de 5 minutos a 24 horas. Aparece em todas as portas do cômodo;
  sem porta, no alto dele. É um pedido, e não uma tranca.
- **Limites, no banco:** coruja, 5 por minuto para a mesma pessoa e 60 por hora no total;
  sino, 1 por minuto e 10 por hora por pessoa, e 30 por hora na casa. Texto repetido em
  seguida é recusado.
- **O id nasce no app:** se a rede cair no meio, repetir o pedido não manda duas vezes.
- **O correio não fica guardado no aparelho.** Sem internet ele não abre.
- **Bateria:** nenhum relógio novo. O correio é relido por aviso, ao voltar ao app e junto
  das presenças. O voo só gasta quadros por 2,6 segundos, e com "Reduzir animações" não
  acontece.

**Quem está invisível:**

- lê sem que o remetente veja "entregue" ou "lida"; isso só aparece quando a pessoa volta a
  se mostrar, com a hora da volta;
- toca o sino e põe selos sem o nome, e o nome sai também dos que já tinha feito;
- ao mandar uma coruja, revela que foi ela, mas não onde está. É a única exceção, e a tela
  avisa antes.

**Notificações** (instalação em `NOTIFICACOES.md`):

- A função `avisar` pega do banco para quem mandar, cifra (RFC 8291) e entrega ao serviço do
  navegador. Cada recado só pode ser avisado uma vez, e só por quem o escreveu.
- As chaves de envio são criadas pela função e ficam em `chaves_de_aviso`, que o app não lê.
- A notificação da coruja não leva o texto. Ligar, silenciar e escolher vale por aparelho.
- Com o mapa na tela não há notificação: ele mesmo mostra. No Safari há sempre, porque ele
  cancela a inscrição de quem recebe uma e não a mostra.
- **"Verify JWT" fica desligado nessa função:** a confirmação de entrega chega sem login. A
  função confere a sessão por conta própria.

## Mapa vivo

Fica em `src/vivo/`. No banco há só a cidade (`ceus`) e os animais (`animais`), lidos e
escritos por funções. Sem o quarto SQL, o resto do app funciona igual.

- **Céu:** fica atrás da planta. A noite escurece o papel em volta e, de leve, os cômodos
  vazios. A lua tem a fase do dia. Sem cidade, segue o relógio do aparelho (6h às 18h).
- **O que sai do aparelho:** as coordenadas da cidade, com uma casa decimal (uns 11 km), e
  nada sobre a casa ou as pessoas. Como em qualquer site, o Open-Meteo vê o IP. O tempo é
  lido a cada 30 minutos, só com o mapa na tela, e vale por 3 horas.
- **O link "Open-Meteo.com" junto do tempo é obrigatório** (licença CC BY 4.0), e o plano
  grátis é só para uso não comercial. Se o app um dia cobrar, é preciso assinar.
- **Velas** só onde o mapa já mostra alguém com notícia recente. Quem está invisível não
  acende nada para os outros.
- **Reações** nos cômodos ocupados, no cômodo tocado e onde há selo "dormindo". Vêm do tipo
  do cômodo, e saem do fogão, da cama ou do chuveiro, se houver.
- **Nomes mágicos:** campo `nomeMagico` do cômodo, ao lado do nome comum. O mapa mostra o
  mágico; o painel e o leitor de tela, os dois; listas, etiquetas e editor, o comum. As
  ideias são inventadas por nós, sem copiar filmes.
- **Animais são enfeite, e a tela diz isso** ao criar, ao tocar e no texto do mapa. "Passear"
  é um sorteio pelo id e pela hora, igual em todos os aparelhos e sem gravar nada. Até 8 por
  casa. O banco não guarda quem pôs, para não contar o que fez alguém invisível.
- **Animais não contam como pessoas:** têm palco próprio e saem da frente delas.
- **Bateria:** as animações vão aos pulos (`steps`), só mexem em `transform` e `opacity`, e
  param depois de 1 minuto sem ninguém tocar. "Reduzir animações" para tudo.
- **Animação sem fim precisa de `animation: none`** em `[data-movimento='parado']`: a regra
  geral só a encurta, e ela viraria um pisca-pisca.

## Quadro e visitas

Fica em `src/portaria/`: `portaria.ts` é o lado de quem mora, `fora.ts` o de quem olha. As
telas são `#/quadro` e `#/visita`, sem a navegação da casa.

- **Quem olha de fora não é morador e não tem conta.** Assim, nenhuma regra das outras tabelas
  precisou mudar. O aparelho sorteia um segredo de 256 bits; o banco guarda só o resumo.
- **Uma função só mostra a casa: `ler_de_fora`.** Tudo o que se vê de fora está escrito nela.
  Ao acrescentar algo ao mapa, decida ali se quadro e visita devem ver. Um teste confere os
  campos.
- **Invisível não vem nem com o nome**, igual a quem está sem informação. Nada de corujas, sino,
  convites, papéis ou autores de selos.
- **A visita vê menos que o quadro:** só quem está em casa, com notícia de até 30 minutos. Que a
  casa está vazia, ou desde quando, não se conta a quem tem um link.
- **A visita só muda uma coisa:** onde ela mesma aparece. No mapa, a faixa dela diz "visita".
- **Prazos:** o link de visita vale de 1 hora a 7 dias, para várias pessoas, e a visita acaba com
  ele. O do quadro vale 1 hora e serve uma vez; o quadro, até o dono desligar.
- **Limites:** 5 quadros, 20 visitas e 10 links abertos por casa.
- **Encerrar vale na hora**, pelo tempo real ou, no pior caso, em 1 minuto. O aparelho apaga o
  segredo e o que mostrava. Remover um morador encerra as visitas; se o dono sai, também os
  quadros, que podem estar em aparelhos dele.
- **Todo morador vê** quais visitas e quadros há: ninguém é olhado sem saber.
- **Nada da casa é guardado no aparelho de fora**, só o segredo. Sem internet, o que já estava na
  tela continua, com a hora da última notícia.
- **Reconexão:** o relógio de `fora.ts` lê a cada minuto; se falhar, tenta em 3, 6, 12, 25 e 60
  segundos. O tempo real só apressa. O canal `olhar:<id>` diz apenas "mudou".
- **Tela ligada e tela cheia** (`telaLigada.ts`) só onde o navegador deixa; senão, o quadro avisa.
  Às 4 h ele recarrega, para pegar versões novas, menos em tela cheia, que só volta com um toque.
- **O quadro não tem gestos:** a casa fica inteira, os andares com gente se revezam a cada 20
  segundos e os botões somem depois de 12.

## Enfeites de época

Em `src/epoca/`. O tema é da casa (tabela `epocas`; sem linha, segue o calendário), e cada aparelho
pode desligar. **Para criar outro:** acrescente-o a `EPOCAS`, desenhe-o em `Festa.tsx` e inclua o
nome na regra da tabela.

- **Natal** (1º de dezembro a 6 de janeiro): neve caindo atrás da planta e acumulada nas paredes de
  cima, varal de luzes em volta da casa, guirlanda na porta da rua e árvore na primeira sala.
- **Ano Novo** (31 de dezembro e 1º de janeiro): soma-se ao tema da casa, sem escolha própria e sem
  nada no banco; "Sem enfeites" tira os dois. Fogos e confete atrás da planta, taças na primeira
  cozinha, quanto falta ao lado do mapa, contagem nos últimos dez segundos e votos na virada, com
  fogos ao longe se os sons estiverem ligados. Vale o relógio do aparelho (`virada.ts`,
  `AnoNovo.tsx`). De um minuto antes a dez depois da meia-noite o mapa não descansa, nem o quadro.
- Com chuva ou neve de verdade no céu, a neve de enfeite não cai. Quando cai, a linha do tempo diz
  que é enfeite.

## Modelo de dados

Definido e comentado em `src/tipos/index.ts`.

```
Casa ─┬─ Andar ─┬─ Comodo
      │         ├─ Porta (liga dois cômodos, ou um cômodo e o lado de fora)
      │         ├─ Escada (vai deste andar ao de cima)
      │         └─ Movel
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
- **Escada é uma coisa só para os dois andares:** pertence ao de baixo e aparece
  no mesmo lugar no de cima. Não é um tipo de cômodo.
- **Móveis não apontam para o cômodo:** estão nele se o centro cair dentro. O
  tamanho vem do catálogo, pelo tipo.
- **Níveis dos andares são seguidos** e sempre há um térreo (0). Apagar um andar do
  meio fecha o buraco.
- **`DadosDaCasa` é só a planta.** Moradores e presenças vêm do banco, por
  `useNuvem()`. A presença aponta para um cômodo que pode já ter sido apagado: aí a
  pessoa aparece só como "em casa".
- **Presença não guarda histórico**, só a última notícia e de quando ela é. Em casa
  sem cômodo conhecido é um estado válido.

## Próximas etapas

A comunicação, o mapa vivo e a casa completa estão prontos. Falta conferir a lista do passo 7 do
`PUBLICAR.md` em aparelhos de verdade. Depois, outros sensores, se fizerem falta.

O que for novo respeita sempre: invisível não aparece em lugar nenhum, nem no quadro; permissões
no banco; limite de avisos repetidos; dá para desligar animações e sons; cuidado com a bateria.

## Em aberto

- **Quadro em tablet de verdade:** tela ligada, tela cheia e dias seguidos aberto só foram
  conferidos no Chromium.
- **O Open-Meteo de verdade** ainda não foi chamado: nos testes, a resposta é simulada.
- **Notificações de verdade** nunca passaram pelo Google ou pela Apple: nos testes, a cifra
  é aberta e conferida, e a entrega ao aparelho é simulada no Chromium.
- **Cômodos em L, janelas e tamanho dos móveis:** ficaram fora do editor.
- **Cópia de segurança:** sem login, a casa só existe neste navegador. Não há como
  exportar a planta.
- **Apagar a conta e mudar o nome da casa** ainda não têm botão. Apagar a conta pelo
  painel do Supabase já leva perfil e presença junto.
- **Só o dono desenha.** Se mais gente precisar, a sincronia terá de juntar mudanças
  em vez de pedir para escolher uma.
- **Quem mora em duas casas** tem uma presença em cada. Marcar um cômodo em uma não
  tira a pessoa da outra; os 30 minutos resolvem sozinhos.
- **Gravar a NFC pelo próprio app** só é possível no Chrome do Android. Por ora, o app
  copia o link e a pessoa grava com outro app.
- **iPhone:** o app instalado e o Safari guardam contas separadas, e uma etiqueta lida pela
  câmera abre no Safari. Não há como mudar isso pelo app.
- **O endereço publicado** vem do nome do repositório. Mudar um muda o outro, e as etiquetas
  impressas deixam de abrir.
