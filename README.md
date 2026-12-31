# Mapa da Casa

A planta da sua casa desenhada como um mapa antigo em pergaminho, com as pegadas e o nome de
cada morador no cômodo onde ele está. Funciona no navegador, no celular e no computador, e pode
ser instalado como app.

![O mapa no computador, com pegadas andando entre os cômodos](public/tela-computador.jpg)

## O que ele faz

- **Planta da casa:** desenhe os cômodos com o dedo ou use modelos já mobiliados. Aceita portas,
  escadas, móveis e vários andares.
- **Quem está onde:** cada pessoa marca o cômodo com um toque, um QR code ou uma etiqueta NFC, e
  as pegadas caminham até lá nos aparelhos de todos. O GPS é opcional e só diz "em casa" ou "fora".
- **Recados:** uma coruja leva um recado a uma pessoa, o sino avisa a casa toda, e um selo de cera
  na porta diz "dormindo", "em reunião" ou "não perturbe".
- **Mapa vivo:** o céu segue a hora e o tempo da sua cidade, há velas nos cômodos ocupados, nomes
  mágicos e os animais da casa passeando de enfeite.
- **Quadro na parede:** um tablet mostra o mapa o tempo todo, só para olhar.
- **Visitas:** um link que expira sozinho mostra o mapa a quem não tem conta.
- **Natal:** neve, luzes, guirlanda e árvore, de 1º de dezembro a 6 de janeiro.
- **Ano Novo:** em 31 de dezembro e 1º de janeiro somam-se fogos, confete e taças na cozinha, com
  contagem regressiva nos últimos dez segundos do ano.

Toda a arte é original e desenhada por código, em SVG.

![O quadro na parede, em um tablet, enfeitado para o Natal](docs/quadro.jpg)

## Privacidade

- **Não há histórico:** só a última notícia de cada pessoa.
- **As coordenadas do GPS não saem do aparelho.**
- **Quem fica invisível** some do mapa, do quadro e das visitas. Nem o dono da casa sabe.
- **As permissões ficam no banco de dados,** e não só na tela: uma casa não lê nada da outra.

## Abrir no seu computador

1. [Baixe o projeto](https://github.com/lipesanfelice/meu_mapa_do_maroto/archive/refs/heads/main.zip)
   e extraia o ZIP.
2. Dentro da pasta, abra o arquivo do seu sistema:

   | Sistema | Arquivo |
   | --- | --- |
   | Windows | dois cliques em `iniciar-windows` |
   | Mac | dois cliques em `iniciar-mac` |
   | Linux | no terminal, `sh iniciar-linux.sh` |

Pronto: ele instala tudo o que falta e abre o mapa no navegador. A primeira vez leva alguns
minutos e precisa de internet; as outras, segundos. Para parar, feche a janela preta.

- **Falta o Node.js?** É o único programa necessário, e é gratuito. No Windows, o arquivo se
  oferece para instalar. No Mac e no Linux, instale a versão LTS de
  [nodejs.org](https://nodejs.org/pt/download) e abra o arquivo de novo.
- **O Windows mostrou um aviso azul?** Toque em **Mais informações → Executar assim mesmo**. Ele
  aparece em arquivos baixados da internet.
- **O Mac não deixou abrir?** Vá em **Ajustes do Sistema → Privacidade e Segurança** e toque em
  **Abrir Mesmo Assim**.

Assim já dá para desenhar a casa, que fica guardada só naquele navegador. Contas, moradores e
recados precisam do Supabase, no próximo passo.

Quer usar no telefone? Veja [Usar no celular](#usar-no-celular).

## Usar com a família

Siga os guias nesta ordem. Os planos grátis bastam para começar.

| Passo | Guia | Tempo |
| --- | --- | --- |
| 1. Criar o banco de dados e as contas | [SUPABASE.md](SUPABASE.md) | 15 min |
| 2. Pôr o app no ar e instalar nos aparelhos | [PUBLICAR.md](PUBLICAR.md) | 10 min |
| 3. Receber recados com o app fechado (opcional) | [NOTIFICACOES.md](NOTIFICACOES.md) | 10 min |

## Usar no celular

No celular não se baixa nada: o mapa abre por um endereço na internet e depois vira um ícone na
tela, como os outros apps. Os arquivos `iniciar-*` são só para o computador.

O app desta casa já está no ar:

**<https://lipesanfelice.github.io/meu_mapa_do_maroto/>**

Em uma cópia do projeto, o endereço é outro, e só abre depois dos passos 1 e 2 da tabela acima. Até
lá, ele mostra **erro 404**.

### Android

1. Abra o endereço no **Chrome**.
2. Vá em **Mapa**, toque no botão de ajustes e em **Instalar**. Se o botão não aparecer, use o menu
   ⋮ do Chrome e **Adicionar à tela inicial**.
3. Abra pelo ícone novo e entre na sua conta em **Moradores**.

### iPhone e iPad

1. Abra o endereço no **Safari**.
2. Toque em **Compartilhar** (o quadrado com a seta para cima) e em **Adicionar à Tela de Início**.
3. Abra pelo ícone novo e entre na sua conta em **Moradores**, mesmo que já tenha entrado no Safari:
   os dois não dividem a conta.

### Quem recebeu um convite

Abra o link do convite no celular, crie a sua conta e escolha seu nome, sua cor e sua pegada. Só
depois instale, como acima.

### No dia a dia

- **Mexer no mapa:** dois dedos para aproximar, um dedo para arrastar.
- **Marcar um cômodo sem abrir o app:** aponte a câmera para a etiqueta com o QR code ou, se ela for
  NFC, encoste o celular.
- **Receber recados com o app fechado:** no mapa, **Ajustes → Notificações → Ligar notificações**.
  Antes, quem cuida da casa segue o [NOTIFICACOES.md](NOTIFICACOES.md). No iPhone, só funciona com o
  app instalado e o iOS 16.4 ou mais novo.
- **Dizer "em casa" ou "fora" sozinho:** em **Moradores → Ligar localização**. Só se atualiza com o
  mapa aberto na tela.
- **Sem internet:** o app abre e mostra a planta. Recados precisam de internet.

## Como usar

**Montar a casa**

1. Em **Editor**, toque em **Cômodos** e escolha um modelo, ou arraste no papel vazio para riscar
   um cômodo.
2. Abra as portas tocando nas paredes. É por elas que as pegadas passam.
3. Em **Moradores**, crie a sua conta e a casa. A planta vai junto.
4. Em **Convidar moradores**, toque em **Criar link** e mande para quem mora com você.

**No dia a dia**

| Para | Faça |
| --- | --- |
| Dizer onde você está | No **Mapa**, toque no cômodo e em **Estou aqui**, ou leia a etiqueta do cômodo |
| Mandar um recado | Toque em um morador e em **Mandar coruja** |
| Avisar todo mundo | Botão da coruja, no mapa, e **Tocar o sino** |
| Pôr um aviso na porta | Toque no cômodo e no botão do selo |
| Não aparecer | **Moradores → Ficar invisível** |
| Desligar animações, sons ou enfeites | Botão de ajustes, no mapa |

**Para quem cuida da casa,** em **Moradores**:

- **Etiquetas dos cômodos:** imprima os QR codes, depois de publicar o app.
- **Céu da casa:** escolha a cidade do tempo.
- **Visitas** e **Quadro na parede:** crie os links e encerre quando quiser.
- **Enfeites de época:** siga o calendário, deixe o Natal ligado ou tire os enfeites (os do Ano Novo também).

## Para quem vai mexer no código

Feito com React, TypeScript e Vite, com Supabase para contas, banco e tempo real. O tempo vem do
[Open-Meteo](https://open-meteo.com).

| Comando | O que faz |
| --- | --- |
| `npm start` | instala o que falta e abre o app, como os arquivos `iniciar-*` |
| `npm run dev` | abre o app para desenvolver |
| `npm test` | roda os testes do app |
| `npm run test:banco` | testa as permissões do banco; precisa do Docker e do Supabase local, como explica o fim do [SUPABASE.md](SUPABASE.md) |
| `npm run build` | confere os tipos e gera a pasta `dist/` |

As decisões, a organização das pastas e o que ainda está em aberto ficam no
[PROJETO.md](PROJETO.md).

## O que ainda falta conferir

Os testes foram feitos no Chromium. Falta conferir em celulares e tablets de verdade; a lista está
no passo 7 do [PUBLICAR.md](PUBLICAR.md).
