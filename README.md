# worK.space

Central Full-Stack de organizacao pessoal, rotina academica e operacao contabil/fiscal construida com **Next.js (App Router)**, **TypeScript**, **Tailwind CSS** e **Supabase (PostgreSQL + Auth + RLS)**.

---

## Motivacao

O **worK.space** nasceu de uma dor real: conciliar simultaneamente a graduacao em **Sistemas de Informacao** (provas, entregas, estudo ativo em janelas curtas de tempo) com a responsabilidade diaria de uma **rotina contabil e fiscal** (prazos mensais rigidos, emissao recorrente de guias e notas para dezenas de empresas e MEIs, antecipacao obrigatoria quando vencimentos caem em fins de semana ou feriados, e gestao segura de credenciais GOV/e-CAC) — sem perder de vista projetos pessoais e metas de carreira de longo prazo.

Ferramentas genericas de produtividade costumam falhar nesse cenario por dois motivos opostos:
1. **Listas infinitas sem consciencia de calendario:** misturam ideias futuras com obrigacoes inadiaveis do dia, gerando sobrecarga visual e paralisia.
2. **Fragmentacao entre varias ferramentas:** planilhas soltas para clientes, documentos `.docx` com tabelas mensais de obrigacoes fiscais, blocos de notas inseguros para senhas de portais governamentais e outro aplicativo separado para a faculdade.

O **worK.space** foi projetado sob a filosofia de **gestao por menor atrito**:
- Limita o foco imediato ao que realmente destrava o dia (**Sistema dos 3 Potes**: no maximo 3 acoes criticas no *Must-Do*, blocos curtos de estudo/execucao com timer personalizavel na *Microdose* e um *Estacionamento* sem culpa para ideias futuras).
- Trata **datas como calendario real**, projetando recorrencias semanais e mensais automaticamente e **antecipando entregas da vertente Trabalho** sempre que um vencimento cai em sabado, domingo, feriado nacional brasileiro ou dia marcado como folga.
- Transforma relatorios reais em tarefas acionaveis com um **Motor de Importacao Estrutural** capaz de ler tabelas de arquivos `.docx`, `.xlsx`, `.csv`, `.pdf`, `.txt` e `.md`, agrupando multiplas empresas como subtasks de uma mesma obrigacao e extraindo credenciais diretamente para um **Cofre criptografado com AES-256-GCM**.

---

## Principais Funcionalidades

- **Arquitetura Hierarquica em 4 Vertentes:**
  - **Hub Geral:** visao consolidada do dia (Resumo e 3 Potes, Grade Semanal Unificada e Kanban Geral).
  - **Academico:** microdoses de estudo, calendario de provas, Kanban de estudos e cadastro completo de disciplinas.
  - **Trabalho:** checklist e prazos fiscais com antecipacao automatica de dias uteis, Kanban de entregas e **Cofre de Senhas e Clientes** (isolado exclusivamente nesta vertente).
  - **Pessoal:** rotina e bem-estar, Kanban pessoal e **Mapa de Visao 2027** estruturado por pilares estrategicos, semestres, trimestres e meses.
- **Quadro Kanban com Drag-and-Drop Real (`@dnd-kit`):** cards inteiramente arrastaveis entre *A Fazer*, *Em Andamento* e *Concluido*, com atualizacao otimista (*Optimistic UI*) e persistencia imediata.
- **Visualizacao Detalhada de Dias e Tarefas:** modal expandido por dia (com opcao de marcar dias de folga para antecipar entregas fiscais) e modal expandido por tarefa com barra de progresso, edicao inline de subtasks/empresas e copia de CNPJ em um clique.
- **Cofre de Clientes com Criptografia AES-256-GCM:** senhas nunca trafegam em texto puro na listagem inicial. A criptografia ocorre no servidor via Node `crypto` (`VAULT_ENCRYPTION_KEY`) antes de gravar no PostgreSQL, e a descriptografia ocorre apenas sob demanda ao clicar em revelar ou copiar.
- **Timer de Foco Personalizavel:** atalhos rapidos (`15m` a `2h`), seletor rolavel (`Horas : Minutos : Segundos`), persistencia contra recarregamento acidental da pagina (`F5`), alerta visual silencioso ao concluir e registro automatico no historico de minutos focados do perfil.
- **Perfil, Temas e Controle de Dados:** alternancia imediata entre **Clean Pastel Y2K (Modo Claro)** e **Cyber Pastel Y2K (Modo Escuro)** persistida no perfil, edicao de `@username` e avatar, exportacao completa de backup em `.json` e modo opcional em `localStorage` para testes rapidos sem banco.

---

## Stack Tecnica

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, `@dnd-kit/core` + `@dnd-kit/sortable`
- **Backend & Auth:** Next.js Server Actions, Route Handlers, Middleware SSR (`@supabase/ssr`), Supabase Auth, PostgreSQL com **Row Level Security (RLS)** em todas as tabelas
- **Seguranca:** Criptografia autenticada `AES-256-GCM` com IV aleatorio de 96 bits para credenciais sensiveis
- **Processamento de Documentos:** `mammoth` (`.docx` HTML estrutural), `xlsx` / SheetJS (`.xlsx` e `.csv`), `unpdf` (`.pdf`)

---

## Como Executar Localmente

1. **Instale as dependencias:**

```bash
npm install
```

2. **Configure o banco no Supabase:**
   - Crie um projeto no [Supabase](https://supabase.com/).
   - Abra o **SQL Editor**, cole todo o conteudo de `supabase/schema.sql` e clique em **Run**.

3. **Configure as variaveis de ambiente:**
   - Copie `.env.example` para `.env.local` e preencha:

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica
VAULT_ENCRYPTION_KEY=gere-64-caracteres-hex-de-32-bytes
DEMO_USER_EMAIL=demo@karolos.work.space
DEMO_USER_PASSWORD=sua-senha-demo
```

Para gerar uma chave segura de 32 bytes para `VAULT_ENCRYPTION_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

4. **Inicie o servidor de desenvolvimento:**

```bash
npm run dev
```

Acesse `http://localhost:3000`.

---

## Deploy na Vercel

1. Conecte o repositorio GitHub na Vercel.
2. Em **Project Settings > Environment Variables**, cadastre as 5 variaveis (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `VAULT_ENCRYPTION_KEY`, `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`).
3. **Importante:** caso voce adicione ou altere `NEXT_PUBLIC_SUPABASE_URL` ou `NEXT_PUBLIC_SUPABASE_ANON_KEY` *depois* do primeiro deploy, va na aba **Deployments** da Vercel e clique em **Redeploy** para que o Next.js embuta as chaves publicas no bundle de producao.
