// ================================================================
//  CONTROLE DE FERRAMENTAS — Golden Fenix / Shopping das Academias
//  Configuração do Supabase
//
//  ⚠️  PREENCHA COM SUAS CREDENCIAIS DO SUPABASE
//  Acesse: https://supabase.com → Seu Projeto → Settings → API
// ================================================================

const SUPABASE_URL  = 'https://smeudhkplbemxxijztrj.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNtZXVkaGtwbGJlbXh4aWp6dHJqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwMTg5NzIsImV4cCI6MjA5OTU5NDk3Mn0.VKN7S-sL8HeejrBlwlBbkvg8Wcu1IdY_WKTggopfvgs';

// Inicializa o cliente Supabase
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'gf-ferramentas-auth'
  }
});

// Helpers globais
const TABLE = {
  PROFILES:    'profiles',
  SETORES:     'setores',
  FUNCIONARIOS:'funcionarios',
  CATEGORIAS:  'categorias_ferramentas',
  FERRAMENTAS: 'ferramentas',
  ATRIBUICOES: 'atribuicoes',
  MOVIMENTACOES:'movimentacoes',
  INVENTARIOS:  'inventarios',
};
