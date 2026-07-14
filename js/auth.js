// ================================================================
//  AUTH.JS — Autenticação e helpers globais
//  Controle de Ferramentas — Golden Fenix
// ================================================================

// ── Verificar sessão ────────────────────────────────────────────
async function getSession() {
  const { data: { session } } = await db.auth.getSession();
  return session;
}

async function getUserProfile(userId) {
  const { data } = await db.from('profiles').select('*').eq('id', userId).single();
  return data;
}

// ── Logout ───────────────────────────────────────────────────────
async function handleLogout() {
  await db.auth.signOut();
  window.location.href = 'index.html';
}

// ── Friendly error messages ─────────────────────────────────────
function friendlyError(e) {
  const m = (e?.message || e || '').toLowerCase();
  if (m.includes('invalid login'))     return 'E-mail ou senha incorretos.';
  if (m.includes('email not conf'))    return 'Confirme seu e-mail antes de entrar.';
  if (m.includes('already regist'))    return 'Este e-mail já está cadastrado.';
  if (m.includes('rate limit'))        return 'Muitas tentativas. Aguarde um momento.';
  if (m.includes('network'))           return 'Erro de rede. Verifique sua conexão.';
  if (m.includes('unique'))            return 'Já existe um registro com esses dados.';
  if (m.includes('foreign key'))       return 'Este registro está vinculado a outros dados.';
  return e?.message || 'Ocorreu um erro inesperado.';
}

// ── Toast system ────────────────────────────────────────────────
function showToast(msg, type = 'success', duration = 4000) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const icons = {
    success: `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>`,
    error:   `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
    warning: `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    info:    `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="8"/><line x1="12" y1="12" x2="12" y2="16"/></svg>`,
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon ${type}">${icons[type] || icons.info}</span>
    <span class="toast-msg">${msg}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('hide');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  }, duration);
}

// ── Modal helpers ────────────────────────────────────────────────
function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('open');
  document.body.style.overflow = '';
}

// Close modal on overlay click
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    closeModal(e.target.id);
  }
});

// Close drawer on overlay click
document.addEventListener('click', (e) => {
  if (e.target.id === 'drawerFuncionario') {
    closeDrawer();
  }
});

// ESC to close
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(m => closeModal(m.id));
    closeDrawer();
  }
});

// ── Drawer ───────────────────────────────────────────────────────
function openDrawer() {
  const el = document.getElementById('drawerFuncionario');
  if (el) el.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeDrawer() {
  const el = document.getElementById('drawerFuncionario');
  if (el) el.classList.remove('open');
  document.body.style.overflow = '';
}

// ── Loading buttons ─────────────────────────────────────────────
function setBtnLoading(btnId, txtId, spinId, loading) {
  const btn = document.getElementById(btnId);
  if (btn) btn.disabled = loading;
  const txt = document.getElementById(txtId);
  if (txt) txt.style.opacity = loading ? '0.6' : '1';
  const spin = document.getElementById(spinId);
  if (spin) spin.style.display = loading ? 'inline-block' : 'none';
}

// ── Confirm dialog ───────────────────────────────────────────────
function confirmAction(message, onConfirm) {
  document.getElementById('confirmMsg').textContent = message;
  const btn = document.getElementById('btnConfirmAction');
  const newBtn = btn.cloneNode(true);
  btn.parentNode.replaceChild(newBtn, btn);
  newBtn.addEventListener('click', () => {
    closeModal('modalConfirm');
    onConfirm();
  });
  openModal('modalConfirm');
}

// ── Format helpers ───────────────────────────────────────────────
function fmtDate(str) {
  if (!str) return '—';
  return new Date(str).toLocaleString('pt-BR', {
    day:'2-digit', month:'2-digit', year:'numeric',
    hour:'2-digit', minute:'2-digit'
  });
}
function fmtDateShort(str) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('pt-BR');
}
function fmtCurrency(v) {
  if (v == null || v === '') return '—';
  return Number(v).toLocaleString('pt-BR', { style:'currency', currency:'BRL' });
}

function initials(name) {
  if (!name) return '?';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Avatar color based on name
const AVATAR_COLORS = [
  '#F59E0B','#EF4444','#3B82F6','#10B981','#8B5CF6',
  '#EC4899','#F97316','#06B6D4','#14B8A6','#6366F1'
];
function avatarColor(name) {
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

// Status label/badge
function statusBadge(s) {
  const map = {
    disponivel: ['badge-disponivel', 'Disponível'],
    em_uso:     ['badge-em_uso',     'Em Uso'],
    manutencao: ['badge-manutencao', 'Manutenção'],
    perdida:    ['badge-perdida',    'Perdida'],
    descartada: ['badge-descartada', 'Descartada'],
  };
  const [cls, label] = map[s] || ['badge-info', s];
  return `<span class="badge ${cls}">${label}</span>`;
}

function tipoMovBadge(tipo) {
  const labels = {
    retirada:            ['move-retirada',            '🔶 Retirada'],
    devolucao:           ['move-devolucao',           '✅ Devolução'],
    transferencia:       ['move-transferencia',       '🔄 Transferência'],
    manutencao:          ['move-manutencao',          '🔧 Manutenção'],
    retorno_manutencao:  ['move-retorno_manutencao',  '✅ Retorno Manutenção'],
    descarte:            ['move-descarte',            '🗑️ Descarte'],
  };
  const [cls, label] = labels[tipo] || ['', tipo];
  return `<span class="move-type-badge ${cls}">${label}</span>`;
}

// ── Global search handler ────────────────────────────────────────
function handleGlobalSearch(val) {
  const view = document.querySelector('.view.active')?.id?.replace('view-', '');
  if (view === 'funcionarios') {
    document.getElementById('funcSearch').value = val;
    filterFuncionarios();
  } else if (view === 'ferramentas') {
    document.getElementById('ferrSearch').value = val;
    filterFerramentas();
  }
}
