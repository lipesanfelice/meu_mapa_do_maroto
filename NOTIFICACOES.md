# Notificações com o mapa fechado

Uns 10 minutos, uma vez só, no computador. Sem isto, a coruja, o sino e os selos
funcionam do mesmo jeito, mas só aparecem para quem está com o mapa aberto.

## Antes

- O [SUPABASE.md](SUPABASE.md) feito, com os **três** arquivos SQL do passo 2.
- O app publicado com HTTPS ([PUBLICAR.md](PUBLICAR.md)), na versão nova.

## 1. Instalar a função no Supabase

Quem manda as notificações é uma função pequena, que roda no seu projeto do Supabase.

1. No painel, abra **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. No nome, escreva exatamente `avisar`.
3. Apague o exemplo e cole **todo** o conteúdo de
   [`supabase/functions/avisar/index.ts`](supabase/functions/avisar/index.ts).
4. Toque em **Deploy function**.

Não é preciso criar chave nenhuma: a função cria as dela na primeira vez e as guarda no
banco, onde o app não alcança. A chave secreta do projeto ela já recebe do Supabase; não a
copie para lugar nenhum.

## 2. Desligar "Verify JWT" nesta função

Abra a função `avisar` e, nos detalhes ou ajustes dela, **desligue** a opção que fala em
**Verify JWT** (pode aparecer como "Verify JWT with legacy secret"). O lugar exato muda com
as versões do painel. Se publicar a função de novo, confira se a opção continua desligada.

É seguro: a própria função confere quem está pedindo, e só avisa sobre um recado de quem o
escreveu. Com a opção ligada, falta o aviso de "entregue" quando o app de quem recebe está
fechado, e o resto pode falhar também.

Para conferir, abra no navegador
`https://SEU-PROJETO.supabase.co/functions/v1/avisar`. Deve aparecer
`{"chave":"B..."}`. Essa chave é pública.

## 3. Ligar em cada aparelho

Cada pessoa liga no próprio aparelho: **Mapa → Ajustes → Notificações → Ligar
notificações**, e depois **Permitir**.

| Aparelho | O que precisa |
| --- | --- |
| Android (Chrome) | Nada. Instalar o app é opcional. |
| iPhone e iPad | O app **instalado na Tela de Início**. Veja abaixo. |
| Computador (Chrome, Edge, Firefox) | O navegador aberto, mesmo sem o mapa. |

### No iPhone e no iPad

A Apple só entrega notificações a um site instalado como app. Precisa do iOS 16.4 ou
mais novo.

1. Abra o endereço do mapa no **Safari**.
2. Toque em **Compartilhar** (o quadrado com a seta para cima) e em **Adicionar à Tela de
   Início**. Se aparecer **Abrir como App da Web**, deixe ligado. Toque em **Adicionar**.
3. Feche o Safari e abra o mapa **pelo ícone novo**. Entre na sua conta: o app instalado
   não usa a do Safari.
4. No mapa, abra **Ajustes → Notificações → Ligar notificações** e toque em **Permitir**.

Tocou em "Não permitir"? O iPhone não pergunta de novo. Libere em **Ajustes do iPhone →
Notificações → Mapa** e volte ao app.

## 4. Conferir

1. Ligue as notificações em um celular e feche o mapa nele.
2. De outro aparelho, com outra conta, mande uma coruja para essa pessoa.
3. O celular mostra "Coruja de …", e quem mandou vê "Entregue".
4. Toque na notificação e abra a carta: quem mandou vê "Lida".

## Silenciar

Em **Ajustes → Notificações**, por aparelho: só corujas, só sino, 1 hora ou 8 horas de
silêncio, ou desligar. No silêncio nada toca, e as cartas esperam no correio. **Quem
manda não fica sabendo** que você silenciou: vê só "A caminho".

## O que passa por fora

As notificações viajam pelo serviço do navegador: Google, Apple, Mozilla ou Microsoft. Vão
**cifradas**, e eles não conseguem ler. A notificação da coruja mostra só quem mandou,
para o recado não ficar na tela bloqueada. A do sino mostra o aviso, que é para todos.

Sair da conta desliga as notificações daquele aparelho.

## Se algo não funcionar

| O que aparece | O que fazer |
| --- | --- |
| "As notificações ainda não foram preparadas" | Passo 1: confira se o nome é `avisar`, tudo em minúsculas, e faça o teste do passo 2. |
| O endereço do passo 2 mostra erro 401 | "Verify JWT" ainda está ligado. |
| "As notificações estão bloqueadas" | Libere para o app ou site nos ajustes do aparelho e volte. |
| No iPhone, só aparecem as instruções de instalar | O mapa foi aberto pelo Safari. Abra pelo ícone. |
| A notificação chega, mas nunca aparece "Entregue" | "Verify JWT" ligado, ou quem recebeu está invisível: de propósito, isso não é contado. |
| Funcionava e parou | Desligue e ligue de novo em Ajustes. No Android, veja também a economia de bateria do navegador. |
