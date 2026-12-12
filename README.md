<img src="./public/logo-branca-horizontal.png" alt="worK.space" width="280" />

Central Full-Stack de organização pessoal, rotina acadêmica e operação contábil/fiscal construída com **Next.js (App Router)**, **TypeScript**, **Tailwind CSS** e **Supabase (PostgreSQL + Auth + RLS)**.

**Acesso ao vivo:** [workspace-seven-pi-84.vercel.app](https://workspace-seven-pi-84.vercel.app)

---

## Motivação

O **worK.space** nasceu de uma dor real: conciliar simultaneamente a graduação em **Sistemas de Informação** (provas, entregas e estudo ativo em janelas curtas de tempo) com a responsabilidade diária de uma **rotina contábil e fiscal** (prazos mensais rígidos, emissão recorrente de guias e notas para dezenas de empresas e MEIs, antecipação obrigatória quando vencimentos caem em fins de semana ou feriados e gestão segura de credenciais GOV/e-CAC), sem perder de vista projetos pessoais e metas de carreira de longo prazo.

Ferramentas genéricas de produtividade costumam falhar nesse cenário por dois motivos opostos:

1. **Listas infinitas sem consciência de calendário:** misturam ideias futuras com obrigações inadiáveis do dia, gerando sobrecarga visual e paralisia.
2. **Fragmentação entre várias ferramentas:** planilhas soltas para clientes, documentos `.docx` com tabelas mensais de obrigações fiscais, blocos de notas inseguros para senhas de portais governamentais e outro aplicativo separado para a faculdade.

O **worK.space** foi projetado sob a filosofia de **gestão por menor atrito**:

- Limita o foco imediato ao que realmente destrava o dia (**Sistema dos 3 Potes**: no máximo 3 ações críticas no *Must-Do de Hoje*, blocos curtos de estudo/execução com timer personalizável na *Microdose* e um *Estacionamento* sem culpa para ideias futuras).
- Trata **datas como calendário real**, projetando recorrências semanais e mensais automaticamente e **antecipando entregas da vertente Trabalho** sempre que um vencimento cai em sábado, domingo, feriado nacional brasileiro ou dia marcado como folga.
- Transforma relatórios reais em tarefas acionáveis com um **Motor de Importação Estrutural** capaz de ler tabelas de arquivos `.docx`, `.xlsx`, `.csv`, `.pdf`, `.txt` e `.md`, agrupando múltiplas empresas como subtasks de uma mesma obrigação e extraindo credenciais diretamente para um **Cofre criptografado com AES-256-GCM**.

---

## Principais Funcionalidades

- **Arquitetura Hierárquica em 4 Vertentes:**
  - **Hub Geral:** visão consolidada do dia (Resumo e 3 Potes, Grade Semanal Unificada e Kanban Geral).
  - **Acadêmico:** microdoses de estudo, calendário de provas, Kanban de estudos e cadastro completo de disciplinas.
  - **Trabalho:** checklist e prazos fiscais com antecipação automática de dias úteis, Kanban de entregas e **Cofre de Senhas e Clientes** (isolado exclusivamente nesta vertente).
  - **Pessoal:** rotina e bem-estar, Kanban pessoal e **Mapa de Visão 2027** estruturado por pilares estratégicos, semestres, trimestres e meses.
- **Quadro Kanban com Drag-and-Drop Real (`@dnd-kit`):** cards inteiramente arrastáveis entre *A Fazer*, *Em Andamento* e *Concluído*, com atualização otimista (*Optimistic UI*) e persistência imediata.
- **Visualização Detalhada de Dias e Tarefas:** modal expandido por dia (com opção de marcar dias de folga para antecipar entregas fiscais) e modal expandido por tarefa com barra de progresso, edição *inline* de subtasks/empresas e cópia de CNPJ em um clique.
- **Cofre de Clientes com Criptografia AES-256-GCM:** senhas nunca trafegam em texto puro na listagem inicial. A criptografia ocorre no servidor via Node.js `crypto` (`VAULT_ENCRYPTION_KEY`) antes de gravar no PostgreSQL, e a descriptografia ocorre apenas sob demanda ao clicar em revelar ou copiar.
- **Timer de Foco Personalizável:** atalhos rápidos (`15m` a `2h`), seletor rolável (`Horas : Minutos : Segundos`), persistência contra recarregamento acidental da página (`F5`), alerta visual silencioso ao concluir e registro automático no histórico de minutos focados do perfil.
- **Perfil, Temas e Controle de Dados:** alternância imediata entre **Clean Pastel Y2K (Modo Claro)** e **Cyber Pastel Y2K (Modo Escuro)** persistida no perfil, edição de `@username` e avatar e exportação completa de backup em `.json`.

---

## Stack Técnica

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons e `@dnd-kit/core` + `@dnd-kit/sortable`
- **Backend & Auth:** Next.js Server Actions, Route Handlers, Middleware SSR (`@supabase/ssr`), Supabase Auth e PostgreSQL com **Row Level Security (RLS)** em todas as tabelas
- **Segurança:** criptografia autenticada `AES-256-GCM` com IV aleatório de 96 bits para credenciais sensíveis
- **Processamento de Documentos:** `mammoth` (`.docx` HTML estrutural), `xlsx` / SheetJS (`.xlsx` e `.csv`) e `unpdf` (`.pdf`)

---

## Como Executar Localmente

1. **Instale as dependências:**

   ```bash
   npm install
