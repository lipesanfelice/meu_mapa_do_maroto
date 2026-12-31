# Ligar o Mapa da Casa ao Supabase

Guia para quem nunca usou o Supabase. São uns 15 minutos. Os nomes dos menus
podem mudar um pouco com o tempo.

Sem estes passos o app continua funcionando, mas só neste aparelho: sem contas,
convites ou presenças.

## 1. Criar o projeto

1. Entre em <https://supabase.com/dashboard> e crie uma conta (o plano grátis basta).
2. Toque em **New project**. Escolha um nome, a região **South America (São Paulo)**
   e uma senha para o banco. Guarde essa senha; o app não a usa.
3. Espere o projeto ficar pronto, uns 2 minutos.

## 2. Preparar o banco

**Projeto novo:** é um arquivo só.

1. Abra [`supabase/banco-completo.sql`](supabase/banco-completo.sql) no GitHub e toque no botão de
   copiar (**Copy raw file**, dois quadradinhos, no alto do arquivo).
2. No Supabase, abra **SQL Editor** no menu e crie uma consulta nova.
3. Cole e toque em **Run**. Se ele perguntar se você quer mesmo rodar, confirme.
4. Deve aparecer "Success. No rows returned". Se aparecer "already exists", o banco já estava
   pronto, e nada mudou.

**Já tinha rodado algum arquivo antes?** Então não use o completo: rode só os que faltam, um por
vez, **nesta ordem**:

1. [`supabase/migrations/20261224130000_casa_compartilhada.sql`](supabase/migrations/20261224130000_casa_compartilhada.sql):
   casas, convites e as regras que protegem cada casa (Row Level Security).
2. [`supabase/migrations/20261225120000_presenca_e_etiquetas.sql`](supabase/migrations/20261225120000_presenca_e_etiquetas.sql):
   etiquetas dos cômodos e "visto por último".
3. [`supabase/migrations/20261226120000_correio.sql`](supabase/migrations/20261226120000_correio.sql):
   corujas, sino, selos nas portas e notificações.
4. [`supabase/migrations/20261227120000_mapa_vivo.sql`](supabase/migrations/20261227120000_mapa_vivo.sql):
   a cidade do céu e os animais da casa.
5. [`supabase/migrations/20261228120000_casa_completa.sql`](supabase/migrations/20261228120000_casa_completa.sql):
   quadro na parede, visitas e enfeites de época.

Rode cada arquivo uma vez só; se repetir, ele para com "already exists" sem estragar nada. Sem o segundo, o app não mostra
as presenças. Sem o terceiro, o mapa funciona como antes, e só o correio avisa que falta
preparar o banco. Sem o quarto, o céu segue só o relógio, e não dá para guardar a cidade
nem os animais. Sem o quinto, não há quadro nem visitas, e o Natal segue só o calendário.

## 3. Escolher como as contas são criadas

Em **Authentication → Sign In / Providers → Email**, há a opção **Confirm email**.
Ela vem ligada, mas o envio de e-mails que vem no Supabase só entrega para
quem é da equipe do projeto, e poucos por hora. Escolha um caminho:

- **Para começar já: desligue "Confirm email".** A pessoa cria a conta e entra na
  hora. O que se perde: ninguém confere se o e-mail é mesmo dela, e "Esqueci a
  senha" não funciona para os moradores. A casa continua protegida, porque quem
  dá acesso é o link de convite, não o e-mail.
- **Para usar de verdade: deixe ligada e configure um serviço de e-mail** em
  **Authentication → Emails → SMTP Settings** (Resend, Brevo e outros têm plano
  grátis; em geral é preciso ter um domínio).

Aproveite e ponha **8** em "Minimum password length", o mesmo que o app pede.

## 4. Dizer onde o app mora

Em **Authentication → URL Configuration**:

- **Site URL:** o endereço do app no ar. Enquanto só testa no computador, `http://localhost:5173`.
- **Redirect URLs:** acrescente `http://localhost:5173/**` e, quando houver,
  `https://o-endereco-do-seu-app/**`.

É para lá que os links dos e-mails voltam.

## 5. Dar o endereço e a chave ao app

1. No projeto, toque em **Connect**, ou abra **Settings → API Keys**. Você precisa de
   dois valores: a **Project URL** e a **Publishable key** (começa com `sb_publishable_`).
2. Na pasta do app, copie `.env.example` para `.env.local` e preencha:

   ```
   VITE_SUPABASE_URL=https://abcdefgh.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

3. Feche o app, abra de novo pelo arquivo `iniciar` do seu sistema (ou `npm start`) e vá em
   **Moradores**.

Esses dois valores são públicos e podem ir no app. **A chave secreta
(`sb_secret_...` ou `service_role`) não**: ela passa por cima de todas as regras.
Nunca a ponha no `.env.local`, no código ou em uma conversa.

## 6. Conferir

1. Desenhe um cômodo **antes** de entrar.
2. Em **Moradores**, crie a conta e a casa. O app avisa que a planta vai junto.
3. Em **Convidar moradores**, crie um link e abra em uma janela anônima. Entre com
   outro e-mail e marque um cômodo: as pegadas aparecem no mapa da primeira janela.
4. Em uma terceira janela anônima, crie outra conta e outra casa, sem usar o
   convite. Nada da primeira casa pode aparecer.

## 7. Pôr no ar

Um convite com `localhost` só abre no seu computador. Para os moradores
usarem, o app precisa de um endereço na internet, com **https**. O passo a passo está
em [PUBLICAR.md](PUBLICAR.md).

## 8. Imprimir as etiquetas

**Só depois do passo 7.** O QR code contém o endereço do app: se ele mudar, é
preciso imprimir tudo de novo.

1. Em **Moradores → Etiquetas dos cômodos**, toque em **Imprimir**. Cabem quatro por
   folha A4.
2. Cole uma em cada cômodo e teste com a câmera do celular.
3. Para NFC, use etiquetas NTAG213 ou maiores. Toque em "Copiar link" e grave-o com
   um app de NFC, como registro do tipo link (URL).

Se um papel sumir ou for fotografado, "Trocar link" invalida só o daquele cômodo.

## 9. Notificações com o app fechado (opcional)

A coruja e o sino já funcionam com o mapa aberto. Para chegarem com ele fechado, siga o
[NOTIFICACOES.md](NOTIFICACOES.md).

## Se algo não funcionar

| O que aparece | O que fazer |
| --- | --- |
| "As contas estão desligadas" | Falta o `.env.local`, ou o app não foi reiniciado depois dele. No ar, faltam as variáveis na hospedagem. |
| "O banco ainda não foi preparado", ou todos "sem informação" | Passo 2: confira se rodou o arquivo do banco. |
| "O envio de e-mails deste app ainda não está pronto" | Passo 3: desligue a confirmação ou configure o SMTP. |
| O link do e-mail abre outro endereço | Passo 4. |
| Tudo parou depois de um tempo sem uso | No plano grátis o Supabase pausa projetos parados. Reative no painel. |

## Testar as regras no seu computador (opcional)

Precisa do Docker aberto. Sobe um Supabase completo, separado do seu projeto:

```bash
npx supabase start
```

```bash
npm run test:banco
```

```bash
npx supabase stop
```
