// ================================================================
//  APP.JS — Controller principal, roteamento e inicialização
//  Controle de Ferramentas — Golden Fenix
// ================================================================

// ── Estado global ───────────────────────────────────────────────
const AppState = {
  user: null,
  profile: null,
  setores: [],
  categorias: [],
  funcionarios: [],
  ferramentas: [],
};

// Mapa de views → título do topbar
const VIEW_TITLES = {
  dashboard:              'Dashboard',
  funcionarios:           'Funcionários',
  'funcionario-detalhe':  'Funcionários',
  ferramentas:            'Ferramentas & Inventário',
  movimentacoes:          'Movimentações',
  compras:                'Lista de Compras',
  config:                 'Configurações',
};

// ── Inicialização ────────────────────────────────────────────────
(async () => {
  // 1. Verifica sessão
  const session = await getSession();
  if (!session) { window.location.href = 'index.html'; return; }

  AppState.user = session.user;

  // 2. Carrega perfil
  AppState.profile = await getUserProfile(session.user.id);

  // 3. Exibe interface
  document.getElementById('appShell').style.display = 'grid';

  // 4. Atualiza UI do usuário
  updateUserUI();

  // 5. Carrega dados base (setores e categorias)
  await loadBaseData();

  // 6. Carrega view inicial
  await loadDashboard();

  // 7. Listener auth changes
  db.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') window.location.href = 'index.html';
  });

  // 8. Responsive: mostra botão hamburger se necessário
  if (window.innerWidth <= 768) {
    document.getElementById('menuToggle').style.display = 'flex';
  }
  window.addEventListener('resize', () => {
    const toggle = document.getElementById('menuToggle');
    if (toggle) toggle.style.display = window.innerWidth <= 768 ? 'flex' : 'none';
  });
})();

// ── Atualiza UI do usuário na sidebar ───────────────────────────
function updateUserUI() {
  const p = AppState.profile;
  if (!p) return;

  const nameEl = document.getElementById('userNameSm');
  const roleEl = document.getElementById('userRoleSm');
  const avatarEl = document.getElementById('userAvatarSm');

  if (nameEl) nameEl.textContent = p.nome || AppState.user?.email || '?';
  if (roleEl) {
    const roles = { admin: '👑 Administrador', gestor: '⚡ Gestor', viewer: '👁️ Visualizador' };
    roleEl.textContent = roles[p.papel] || p.papel;
  }
  if (avatarEl) {
    avatarEl.textContent = initials(p.nome || '?');
    avatarEl.style.background = `linear-gradient(135deg, ${avatarColor(p.nome || '?')}, ${avatarColor(p.nome || '?')}aa)`;
  }
}

// ── Carrega dados base ───────────────────────────────────────────
async function loadBaseData() {
  const [setoresRes, catsRes] = await Promise.all([
    db.from(TABLE.SETORES).select('*').order('nome'),
    db.from(TABLE.CATEGORIAS).select('*').order('nome'),
  ]);

  if (setoresRes.data) AppState.setores = setoresRes.data;
  if (catsRes.data)   AppState.categorias = catsRes.data;

  // Popula selects de setores em modais
  populateSetorSelects();
  populateCatSelects();
}

function populateSetorSelects() {
  const selects = ['funcSetor', 'funcSetorFilter'];
  selects.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const current = el.value;
    // Preserva a primeira opção
    const first = el.options[0];
    el.innerHTML = '';
    el.appendChild(first);
    AppState.setores.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.nome;
      el.appendChild(opt);
    });
    el.value = current;
  });
}

function populateCatSelects() {
  const selects = ['ferrCat', 'ferrCatFilter'];
  selects.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const current = el.value;
    const first = el.options[0];
    el.innerHTML = '';
    el.appendChild(first);
    AppState.categorias.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.icone} ${c.nome}`;
      el.appendChild(opt);
    });
    el.value = current;
  });
}

// ── Roteamento de views ──────────────────────────────────────────
function showView(viewName) {
  // Esconde todas as views
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  // Remove active de todos os nav items
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  // Ativa a view correta
  const view = document.getElementById(`view-${viewName}`);
  if (view) view.classList.add('active');

  // Ativa o nav item correto
  const navItem = document.getElementById(`nav-${viewName}`);
  if (navItem) navItem.classList.add('active');

  // Atualiza título do topbar
  const topbarTitle = document.getElementById('topbarTitle');
  if (topbarTitle) topbarTitle.textContent = VIEW_TITLES[viewName] || viewName;

  // Fecha sidebar no mobile
  if (window.innerWidth <= 768) {
    document.getElementById('sidebar').classList.remove('open');
  }

  // Carrega dados da view
  switch (viewName) {
    case 'dashboard':             loadDashboard();      break;
    case 'funcionarios':          loadFuncionarios();   break;
    case 'ferramentas':           loadFerramentas();    break;
    case 'movimentacoes':         loadMovimentacoes();  break;
    case 'compras':               loadCompras();        break;
    case 'config':                loadConfig();         break;
    case 'funcionario-detalhe':   /* carregado por showFuncionarioPage() */ break;
  }
}

// ── Mobile sidebar toggle ────────────────────────────────────────
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ── Configurações (categorias e setores) ────────────────────────
async function loadConfig() {
  const container = document.getElementById('configContent');
  container.innerHTML = `<div class="loading-overlay"><div class="spinner"></div> Carregando…</div>`;

  const [setoresRes, catsRes, usersRes] = await Promise.all([
    db.from(TABLE.SETORES).select('*').order('nome'),
    db.from(TABLE.CATEGORIAS).select('*').order('nome'),
    db.from(TABLE.PROFILES).select('*').order('nome'),
  ]);

  const isAdmin = AppState.profile?.papel === 'admin';
  const isGestor = ['admin','gestor'].includes(AppState.profile?.papel);

  container.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:24px">

      <!-- Setores -->
      <div class="card">
        <div class="flex items-center justify-between mb-4">
          <div class="section-title">Setores</div>
          ${isGestor ? `<button class="btn btn-primary btn-sm" onclick="openSetorForm()">
            <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Novo
          </button>` : ''}
        </div>
        <div id="setoresList">
          ${(setoresRes.data || []).map(s => `
            <div class="flex items-center justify-between" style="padding:10px 0;border-bottom:1px solid var(--border)">
              <div class="flex items-center gap-3">
                <div style="width:12px;height:12px;border-radius:50%;background:${s.cor};flex-shrink:0"></div>
                <span style="font-size:14px;font-weight:500">${s.nome}</span>
              </div>
              ${isGestor ? `<button class="btn-icon" onclick="deleteSetor('${s.id}','${s.nome}')" title="Excluir">
                <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>
              </button>` : ''}
            </div>
          `).join('')}
        </div>
        ${isGestor ? `
        <form id="setorForm" onsubmit="saveSetor(event)" style="margin-top:14px;display:flex;gap:8px" id="setorFormWrap">
          <input id="setorNome" class="form-input" placeholder="Nome do setor" required style="flex:1"/>
          <input id="setorCor" type="color" value="#F59E0B" style="width:40px;height:42px;border:none;background:none;cursor:pointer;border-radius:var(--r-sm)"/>
          <button class="btn btn-primary btn-sm" type="submit">Adicionar</button>
        </form>` : ''}
      </div>

      <!-- Categorias -->
      <div class="card">
        <div class="flex items-center justify-between mb-4">
          <div class="section-title">Categorias de Ferramentas</div>
        </div>
        <div id="catsList">
          ${(catsRes.data || []).map(c => `
            <div class="flex items-center justify-between" style="padding:10px 0;border-bottom:1px solid var(--border)">
              <div class="flex items-center gap-3">
                <span style="font-size:18px">${c.icone}</span>
                <span style="font-size:14px;font-weight:500">${c.nome}</span>
              </div>
              ${isGestor ? `<button class="btn-icon" onclick="deleteCat('${c.id}','${c.nome}')" title="Excluir">
                <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>
              </button>` : ''}
            </div>
          `).join('')}
        </div>
        ${isGestor ? `
        <form id="catForm" onsubmit="saveCat(event)" style="margin-top:14px;display:flex;gap:8px">
          <input id="catNome" class="form-input" placeholder="Nome da categoria" required style="flex:1"/>
          <input id="catIcone" class="form-input" placeholder="🔧" style="width:60px;text-align:center"/>
          <button class="btn btn-primary btn-sm" type="submit">Adicionar</button>
        </form>` : ''}
      </div>
    </div>

    <!-- Usuários do sistema -->
    ${isAdmin ? `
    <div class="card">
      <div class="section-title mb-4">Usuários do Sistema</div>
      <div class="table-wrapper">
        <table>
          <thead>
            <tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Status</th><th>Ações</th></tr>
          </thead>
          <tbody>
            ${(usersRes.data || []).map(u => `
              <tr>
                <td>
                  <div class="flex items-center gap-3">
                    <div class="user-avatar-sm" style="background:linear-gradient(135deg,${avatarColor(u.nome)},${avatarColor(u.nome)}aa)">${initials(u.nome)}</div>
                    <span style="font-weight:600">${u.nome}</span>
                  </div>
                </td>
                <td class="muted">${u.email || '—'}</td>
                <td>
                  <select class="form-select" style="width:auto;padding:5px 10px;font-size:12px"
                    onchange="updateUserRole('${u.id}', this.value)">
                    <option value="viewer"  ${u.papel==='viewer'  ?'selected':''}>👁️ Visualizador</option>
                    <option value="gestor"  ${u.papel==='gestor'  ?'selected':''}>⚡ Gestor</option>
                    <option value="admin"   ${u.papel==='admin'   ?'selected':''}>👑 Admin</option>
                  </select>
                </td>
                <td>
                  <span class="badge ${u.ativo ? 'badge-success' : 'badge-danger'}">${u.ativo ? 'Ativo' : 'Inativo'}</span>
                </td>
                <td>
                  <button class="btn ${u.ativo ? 'btn-danger' : 'btn-success'} btn-xs"
                    onclick="toggleUserStatus('${u.id}', ${u.ativo})">
                    ${u.ativo ? 'Desativar' : 'Ativar'}
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>` : ''}
  `;
}

async function saveSetor(e) {
  e.preventDefault();
  const nome = document.getElementById('setorNome').value.trim();
  const cor  = document.getElementById('setorCor').value;
  if (!nome) return;

  const { error } = await db.from(TABLE.SETORES).insert({ nome, cor });
  if (error) { showToast(friendlyError(error), 'error'); return; }

  showToast('Setor adicionado!', 'success');
  await loadBaseData();
  loadConfig();
}

async function deleteSetor(id, nome) {
  confirmAction(`Excluir o setor "${nome}"? Funcionários vinculados perderão o setor.`, async () => {
    const { error } = await db.from(TABLE.SETORES).delete().eq('id', id);
    if (error) { showToast(friendlyError(error), 'error'); return; }
    showToast('Setor removido.', 'success');
    await loadBaseData();
    loadConfig();
  });
}

async function saveCat(e) {
  e.preventDefault();
  const nome  = document.getElementById('catNome').value.trim();
  const icone = document.getElementById('catIcone').value.trim() || '🔧';
  if (!nome) return;

  const { error } = await db.from(TABLE.CATEGORIAS).insert({ nome, icone });
  if (error) { showToast(friendlyError(error), 'error'); return; }

  showToast('Categoria adicionada!', 'success');
  await loadBaseData();
  loadConfig();
}

async function deleteCat(id, nome) {
  confirmAction(`Excluir a categoria "${nome}"?`, async () => {
    const { error } = await db.from(TABLE.CATEGORIAS).delete().eq('id', id);
    if (error) { showToast(friendlyError(error), 'error'); return; }
    showToast('Categoria removida.', 'success');
    await loadBaseData();
    loadConfig();
  });
}

async function updateUserRole(userId, papel) {
  const { error } = await db.from(TABLE.PROFILES).update({ papel }).eq('id', userId);
  if (error) { showToast(friendlyError(error), 'error'); return; }
  showToast('Papel atualizado!', 'success');
}

async function toggleUserStatus(userId, currentStatus) {
  const { error } = await db.from(TABLE.PROFILES).update({ ativo: !currentStatus }).eq('id', userId);
  if (error) { showToast(friendlyError(error), 'error'); return; }
  showToast(`Usuário ${!currentStatus ? 'ativado' : 'desativado'}.`, 'success');
  loadConfig();
}
