# KarolOS // worK.space

Aplicacao Full-Stack construida com **Next.js (App Router)**, **TypeScript**, **Tailwind CSS** e **Supabase (PostgreSQL + Supabase Auth)**, mantendo o design system Clean Pastel Y2K sem emojis.

## Arquitetura

- **Autenticacao Real (Supabase Auth)**: Login com E-mail/Senha, cadastro de novas contas e acesso via botao **Entrar com Conta Demo** (credenciais pre-configuradas no servidor).
- **Protecao de Rotas (Middleware)**: `src/middleware.ts` valida a sessao do Supabase e redireciona usuarios nao autenticados que tentarem acessar `/workspace` para `/login`.
- **PostgreSQL + Row Level Security (RLS)**: `supabase/schema.sql` cria as tabelas `profiles`, `tasks`, `task_subitems`, `client_vault` e `vision_items` com politicas `auth.uid() = user_id` (e `auth.uid() = id` em `profiles`) para isolamento completo de dados.
- **Cofre de Clientes com AES-256-GCM**: `src/lib/crypto.ts` e `src/app/actions/vault.ts` criptografam o campo `password` com AES-256-GCM (`VAULT_ENCRYPTION_KEY`) antes de gravar no banco. O payload inicial da pagina nunca expoe senhas; a descriptografia ocorre apenas sob demanda no servidor ao clicar em revelar ou copiar.
- **Seed Automatico para Novos Usuarios**: Trigger `on_auth_user_created` em `supabase/schema.sql` popula automaticamente Grade Semanal, Sistema dos 3 Potes, Disciplinas, Ritual Semanal, Blocos Fiscais e Mapa de Visao 2027. Na primeira abertura de `/workspace`, `src/lib/seed.ts` tambem popula `client_vault` com senhas ja criptografadas em AES-256-GCM.

## Configuracao Local

1. Instale as dependencias:

```bash
npm install
```

2. Crie um projeto no [Supabase](https://supabase.com/) e execute todo o conteudo de `supabase/schema.sql` no **SQL Editor**.

3. Copie `.env.example` para `.env.local` e preencha as variaveis:

```bash
cp .env.example .env.local
```

Gere uma chave segura de 32 bytes para `VAULT_ENCRYPTION_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

4. (Opcional) Crie o usuario Demo no painel do Supabase Auth com o mesmo e-mail e senha definidos em `DEMO_USER_EMAIL` e `DEMO_USER_PASSWORD` (com e-mail confirmado).

5. Inicie o servidor de desenvolvimento:

```bash
npm run dev
```
