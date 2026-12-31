# Pôr o mapa no ar

Uns 10 minutos, no computador. O app vai para o **GitHub Pages**, que é grátis para
este repositório e já vem com **HTTPS**. O HTTPS é obrigatório: sem ele o navegador não
instala o app, não oferece a localização e não abre o mapa sem internet.

O endereço vai ser:

```
https://lipesanfelice.github.io/meu_mapa_do_maroto/
```

**O nome do repositório aparece nesse endereço.** Se quiser outro, mude antes de
continuar, em **Settings → General → Repository name**, e troque o endereço nos passos
abaixo. Depois de instalar o app e imprimir etiquetas, mudar dá trabalho.

## Só quer ver o mapa abrir?

Dá para publicar antes de mexer no Supabase: faça só os passos **3** e **4**. O mapa abre em
qualquer aparelho e dá para desenhar a casa, que fica guardada só naquele navegador. Contas,
moradores, recados, visitas e quadro não funcionam ainda. Depois, faça os passos 1 e 2 e publique
de novo: ao criar a sua conta no mesmo navegador, a planta desenhada vai junto.

## 1. Ter o Supabase pronto

Siga o [SUPABASE.md](SUPABASE.md) até o passo 3. O banco do passo 2 precisa
estar pronto. Se você rodou os arquivos um a um, confira os cinco: sem o segundo, o mapa não mostra ninguém, sem o terceiro não
há coruja, sino nem selos, sem o quarto não há cidade no céu nem animais, e sem o quinto não há quadro nem visitas.

## 2. Dar ao GitHub os dois valores do Supabase

**Neste repositório já está feito:** os valores estão em `.github/workflows/publicar.yml`. Só siga
este passo em uma cópia do projeto, ou para trocar de banco.

No repositório: **Settings → Secrets and variables → Actions → aba Variables → New
repository variable**. Crie duas:

| Nome | Valor |
| --- | --- |
| `VITE_SUPABASE_URL` | a Project URL, como `https://abcdefgh.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | a Publishable key, que começa com `sb_publishable_` |

Os dois são públicos: vão dentro do app, e quem protege a casa são as regras do banco. **A
chave secreta (`sb_secret_...` ou `service_role`) nunca entra aqui.** Se a chave não for
a certa, ou faltar só um dos dois, a publicação para e avisa. Sem nenhum dos dois, o app vai ao ar
com as contas desligadas.

## 3. Ligar o GitHub Pages

**Settings → Pages → Build and deployment → Source: GitHub Actions.**

A lista costuma vir em **Deploy from a branch**. Não deixe assim: o GitHub publicaria o código cru,
e o endereço abriria uma página em branco.

## 4. Publicar

Aba **Actions → Publicar o mapa → Run workflow**. Leva uns 2 minutos. Com o sinal
verde, abra o endereço.

Nada vai para o ar sozinho: para publicar uma versão nova, repita este passo. Os aparelhos
pegam a versão nova quando o app é aberto com internet; às vezes leva 10 minutos.

**Para tirar do ar por um tempo:** no mesmo botão **Run workflow**, escolha **fora do ar**. O endereço
passa a mostrar só um aviso, e o app instalado também, quando for aberto com internet. Para voltar,
rode de novo com **no ar**. Para desligar também as contas, pause o projeto no Supabase, em
**Project Settings → General → Pause project**. Nada é apagado, mas há prazo para retomar: um ano no
plano gratuito, segundo a [documentação](https://supabase.com/docs/guides/platform/free-project-pausing).
Na volta, retome primeiro o Supabase e depois publique.

## 5. Dizer ao Supabase o endereço novo

No Supabase, em **Authentication → URL Configuration**:

- **Site URL:** `https://lipesanfelice.github.io/meu_mapa_do_maroto/`
- **Redirect URLs:** acrescente `https://lipesanfelice.github.io/meu_mapa_do_maroto/**`

## 6. Instalar nos aparelhos

| Aparelho | Como |
| --- | --- |
| Android (Chrome) | No mapa, botão de ajustes → **Instalar**. Ou menu ⋮ → **Adicionar à tela inicial**. |
| iPhone e iPad (Safari) | **Compartilhar** → **Adicionar à Tela de Início**. |
| Computador (Chrome ou Edge) | Botão de ajustes → **Instalar**, ou o ícone de instalar na barra de endereço. |
| Mac (Safari) | **Arquivo → Adicionar ao Dock**. |

**No iPhone, o app instalado e o Safari não dividem a conta.** Pode ser preciso entrar uma
vez em cada um. Uma etiqueta lida pela câmera abre no Safari, então entre na conta lá
também.

Para a coruja e o sino chegarem com o app fechado, siga o
[NOTIFICACOES.md](NOTIFICACOES.md). No iPhone, isso só funciona com o app instalado.

## 7. Conferir em aparelhos de verdade

Os testes foram feitos no Chromium, imitando celulares. Antes de contar com o app, passe
por esta lista em um Android, um iPhone e um computador:

- [ ] Instalar, abrir pelo ícone e entrar na conta.
- [ ] Marcar um cômodo em um aparelho e ver as pegadas andarem no outro.
- [ ] Aproximar com dois dedos, arrastar e trocar de andar.
- [ ] Procurar um morador.
- [ ] Em Ajustes, ligar **Sons**. No iPhone, a chave de silencioso pode calar tudo.
- [ ] Ligar o modo avião, fechar e abrir: a planta aparece.
- [ ] Ler uma etiqueta com a câmera.
- [ ] Mandar uma coruja de um aparelho para o outro, com o mapa aberto e com ele fechado.
- [ ] Tocar o sino e pôr um selo em uma porta.
- [ ] Em **Moradores → Céu da casa**, escolher a cidade, e comparar o tempo com a janela.
- [ ] Pôr um animal no mapa e tocar nele.
- [ ] Criar um link de visita de 3 horas, abrir em um celular sem conta e encerrar pela sua.
- [ ] Ligar o quadro no tablet (abaixo), esperar a tela não apagar, desligar o Wi-Fi e religar.
- [ ] Ficar invisível e ver o nome sumir do quadro.
- [ ] Ligar a localização em **Moradores** e marcar "Estou em casa agora".

## 8. Imprimir as etiquetas

Só agora, com o endereço definitivo no ar: o QR code contém o endereço. Veja o passo 8 do
[SUPABASE.md](SUPABASE.md).

## 9. Pôr o quadro na parede (opcional)

Precisa do quinto arquivo SQL do [SUPABASE.md](SUPABASE.md). O tablet **não** entra na sua conta.

1. Quer o app instalado no tablet? Instale antes (passo 6): o app instalado e o navegador
   guardam acessos separados.
2. No seu celular, em **Moradores → Quadro na parede**, dê um nome e toque em **Criar quadro**.
3. No tablet, aponte a câmera para o código. Ele abre no navegador. Para usar o app instalado,
   copie o endereço que abriu (sem tocar em "Ligar o quadro"), abra o app, vá em **Moradores →
   Abrir um quadro** e cole.
4. Toque em **Ligar o quadro**. O link serve uma vez, por 1 hora.
5. Deixe o tablet na tomada.

- **A tela apaga?** O app pede para ela ficar acesa, mas nem todo aparelho deixa. No iPad, o app
  instalado precisa do iPadOS 18.4 ou mais novo. Se não der, aumente o tempo nos ajustes de tela.
- **Para ninguém sair do quadro:** use o "Acesso Guiado" do iPad ou o "Fixar app" do Android.
- **Para desligar de longe:** **Moradores → Quadro na parede → Desligar**. Vale na hora.

## Se algo não funcionar

| O que aparece | O que fazer |
| --- | --- |
| Erro logo em "Conferir os dois valores" | Passo 2: nome escrito diferente, ou valor criado na aba **Secrets** em vez de **Variables**. |
| Erro em "configure-pages" ou "deploy-pages" | Passo 3. |
| "Branch is not allowed to deploy" | Em **Settings → Environments → github-pages**, libere o branch que você está publicando. |
| Página em branco | Passo 3: a opção está em **Deploy from a branch**. Troque para **GitHub Actions** e repita o passo 4. |
| Página 404 | O app ainda não foi publicado: faça os passos 3 e 4. Se já fez, confira a barra no fim do endereço e espere uns minutos na primeira vez. |
| "As contas estão desligadas" | O app foi publicado sem os valores. Confira o passo 2 e publique de novo. |
| O e-mail de confirmação abre `localhost` | Passo 5. |
| O céu não mostra o tempo | Falta escolher a cidade, ou o Open-Meteo não respondeu. O mapa segue o relógio e tenta de novo sozinho. |
| O botão **Instalar** não aparece | O app já está instalado, ou o navegador só instala pelo menu. |

## Usar outra hospedagem

Qualquer uma que sirva arquivos por HTTPS (Vercel, Netlify, Cloudflare Pages): comando
`npm run build`, pasta `dist` e as mesmas duas variáveis. O app funciona na raiz ou em
subpasta.
