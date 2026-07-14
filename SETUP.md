# 🔧 Controle de Ferramentas — Golden Fenix
## Guia de Configuração (SETUP)

---

## ✅ Passo 1 — Criar o Projeto no Supabase

1. Acesse [https://supabase.com](https://supabase.com) e faça login
2. Clique em **"New Project"**
3. Escolha um nome (ex: `golden-fenix-ferramentas`)
4. Defina uma senha forte para o banco
5. Aguarde o projeto ser criado (~1 min)

---

## ✅ Passo 2 — Executar o Schema SQL

1. No painel do Supabase, vá em **SQL Editor** (ícone de código no menu lateral)
2. Clique em **"New Query"**
3. Abra o arquivo `supabase/schema.sql` deste projeto
4. Cole todo o conteúdo no editor
5. Clique em **"Run"** (▶️)
6. Verifique se aparece "Success" em todas as queries

---

## ✅ Passo 3 — Pegar as Credenciais

1. No Supabase, vá em **Settings** → **API**
2. Copie:
   - **Project URL** → `https://xxxx.supabase.co`
   - **anon public key** → começa com `eyJhbGci...`

---

## ✅ Passo 4 — Configurar o Sistema

1. Abra o arquivo `js/supabase-config.js`
2. Substitua as credenciais:

```js
const SUPABASE_URL  = 'https://SEU_PROJECT_ID.supabase.co';
const SUPABASE_ANON = 'SUA_ANON_KEY_AQUI';
```

---

## ✅ Passo 5 — Criar o Primeiro Usuário Admin

1. Abra `index.html` no navegador
2. Clique em **"Cadastrar"**
3. Preencha nome, e-mail e senha
4. Após criar a conta, acesse o Supabase:
   - Vá em **Table Editor** → Tabela `profiles`
   - Encontre seu usuário
   - Mude a coluna `papel` de `viewer` para `admin`
5. Pronto! Você agora é administrador

---

## ✅ Passo 6 — Configurar Storage (Opcional, para fotos)

> **Pule este passo** se não precisar de fotos de funcionários/ferramentas.

1. No Supabase, vá em **Storage**
2. Clique em **"New Bucket"**
3. Nomeie: `avatars`
4. Marque como **Public**
5. Clique em **"Create Bucket"**

---

## 📁 Estrutura de Arquivos

```
controle de ferramentas/
├── index.html              ← Tela de Login
├── app.html                ← Aplicação Principal
├── css/
│   └── style.css           ← Design System (Golden Fenix)
├── js/
│   ├── supabase-config.js  ← ⚠️ CONFIGURAR AQUI
│   ├── auth.js             ← Autenticação + helpers
│   ├── app.js              ← Controller principal
│   ├── dashboard.js        ← Dashboard com KPIs
│   ├── funcionarios.js     ← Gestão de funcionários
│   ├── ferramentas.js      ← Inventário de ferramentas
│   └── movimentacoes.js    ← Retiradas e devoluções
└── supabase/
    └── schema.sql          ← Script do banco de dados
```

---

## 🔐 Perfis de Acesso

| Papel     | O que pode fazer |
|-----------|-----------------|
| `admin`   | Tudo + gerenciar usuários e seus papéis |
| `gestor`  | CRUD de funcionários, ferramentas, movimentações, setores, categorias |
| `viewer`  | Apenas visualizar (sem editar nada) |

---

## 🗄️ Tabelas do Banco de Dados

| Tabela | Descrição |
|--------|-----------|
| `profiles` | Usuários do sistema |
| `setores` | Setores da empresa (Manutenção, Elétrica, etc.) |
| `funcionarios` | Funcionários cadastrados |
| `categorias_ferramentas` | Categorias (Mala, Parafusadeira, etc.) |
| `ferramentas` | Inventário completo de ferramentas |
| `atribuicoes` | Quais ferramentas estão com quais funcionários |
| `movimentacoes` | Histórico de todas as movimentações |
| `v_alertas_estoque` | View: itens abaixo do estoque mínimo |
| `v_dashboard` | View: resumo para o dashboard |

---

## 🚀 Funcionalidades Implementadas

- ✅ Login e cadastro com Supabase Auth
- ✅ Dashboard com KPIs e gráficos
- ✅ Grid de funcionários com avatares coloridos
- ✅ Drawer de detalhes do funcionário (ferramentas atribuídas + histórico)
- ✅ Registro de retirada de ferramenta
- ✅ Registro de devolução
- ✅ Transferência entre funcionários
- ✅ Envio e retorno de manutenção
- ✅ Descarte de ferramentas
- ✅ Inventário completo com filtros
- ✅ Lista de compras automática (estoque baixo)
- ✅ Histórico de movimentações com filtros
- ✅ Export de movimentações para CSV
- ✅ Gestão de setores e categorias
- ✅ Controle de usuários (admin)
- ✅ Sistema de alertas visuais (toast)
- ✅ Design responsivo (mobile-friendly)
- ✅ Tema Golden Fenix (dourado + escuro)

---

## ⚠️ Importante

- **Não compartilhe** o arquivo `supabase-config.js` publicamente pois contém sua chave de API
- Para produção, considere usar variáveis de ambiente
- Faça backup do banco regularmente via **Supabase → Backups**

---

*Golden Fenix / Shopping das Academias — Sistema de Controle de Ferramentas v1.0*
