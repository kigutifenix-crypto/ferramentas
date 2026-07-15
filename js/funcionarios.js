// ================================================================
//  FUNCIONARIOS.JS — Gestão de funcionários e suas ferramentas
//  Controle de Ferramentas — Golden Fenix
// ================================================================

let _allFuncionarios = [];
let _currentFuncId   = null;
let _activeAddFerraTab = 'existente';
let _currentAtribs = [];
let _currentFunc = null;
let _currentInventarios = [];
let _currentActiveInvId = null;

// ── Carrega todos os funcionários ────────────────────────────────
async function loadFuncionarios() {
  const grid = document.getElementById('funcionariosGrid');
  if (!grid) return;
  grid.innerHTML = `<div class="loading-overlay" style="grid-column:1/-1"><div class="spinner"></div> Carregando funcionários…</div>`;

  const { data, error } = await db
    .from(TABLE.FUNCIONARIOS)
    .select(`*, setor:setor_id(nome, cor)`)
    .order('nome');

  if (error) {
    grid.innerHTML = `<div class="alert alert-danger" style="grid-column:1/-1">Erro: ${friendlyError(error)}</div>`;
    return;
  }

  // Para cada funcionário, conta ferramentas atribuídas
  const { data: atribs } = await db
    .from(TABLE.ATRIBUICOES)
    .select('funcionario_id, quantidade');

  const countMap = {};
  (atribs || []).forEach(a => {
    countMap[a.funcionario_id] = (countMap[a.funcionario_id] || 0) + a.quantidade;
  });

  _allFuncionarios = (data || []).map(f => ({
    ...f,
    totalFerramentas: countMap[f.id] || 0,
  }));

  AppState.funcionarios = _allFuncionarios;
  renderFuncionariosGrid(_allFuncionarios);
}

function renderFuncionariosGrid(list) {
  const grid = document.getElementById('funcionariosGrid');
  if (!grid) return;

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon">👷</div>
        <div class="empty-title">Nenhum funcionário encontrado</div>
        <div class="empty-desc">Adicione funcionários para começar o controle de ferramentas.</div>
        <button class="btn btn-primary" style="margin-top:16px" onclick="openFuncionarioModal()">
          + Novo Funcionário
        </button>
      </div>`;
    return;
  }

  grid.innerHTML = list.map(f => {
    const cor   = avatarColor(f.nome);
    const ini   = initials(f.nome);
    const setorBadge = f.setor
      ? `<span class="setor-badge" style="background:${f.setor.cor}22;color:${f.setor.cor};border:1px solid ${f.setor.cor}33">${f.setor.nome}</span>`
      : `<span class="setor-badge" style="background:var(--bg-elevated);color:var(--text-3)">Sem setor</span>`;

    return `
      <div class="employee-card" onclick="openFuncionarioDetails('${f.id}')">
        <div class="employee-card-header">
          <div class="employee-avatar" style="background:linear-gradient(135deg,${cor},${cor}bb)">${ini}</div>
          <div class="employee-info">
            <div class="employee-name">${f.nome}</div>
            <div class="employee-cargo">${f.cargo || 'Sem cargo definido'}</div>
            <div style="margin-top:5px">${setorBadge}</div>
          </div>
          <div class="employee-status-dot ${f.ativo ? '' : 'inactive'}" title="${f.ativo ? 'Ativo' : 'Inativo'}"></div>
        </div>

        <div class="employee-card-stats">
          <div class="stat-item">
            <div class="stat-value">${f.totalFerramentas}</div>
            <div class="stat-label">Ferramentas</div>
          </div>
          <div style="width:1px;background:var(--border)"></div>
          <div class="stat-item">
            <div class="stat-value" style="font-size:16px;color:${f.ativo ? 'var(--success)' : 'var(--text-3)'}">${f.ativo ? '✓' : '✗'}</div>
            <div class="stat-label">${f.ativo ? 'Ativo' : 'Inativo'}</div>
          </div>
          <div style="width:1px;background:var(--border)"></div>
          <div class="stat-item">
            <div class="stat-value" style="font-size:13px;color:var(--text-2)">${f.matricula || '—'}</div>
            <div class="stat-label">Matrícula</div>
          </div>
        </div>

        <div class="employee-card-footer">
          <div style="font-size:12px;color:var(--text-3)">
            ${f.telefone ? `📞 ${f.telefone}` : 'Clique para ver ferramentas'}
          </div>
          <div class="employee-card-actions" onclick="event.stopPropagation()">
            <button class="btn-icon" title="Editar" onclick="openFuncionarioModal('${f.id}')">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="btn-icon" title="Excluir" style="color:var(--danger)" onclick="deleteFuncionario('${f.id}','${f.nome.replace(/'/g,"\\'")}')">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ── Filtros ──────────────────────────────────────────────────────
function filterFuncionarios() {
  const search = (document.getElementById('funcSearch')?.value || '').toLowerCase();
  const setor  = document.getElementById('funcSetorFilter')?.value || '';
  const status = document.getElementById('funcStatusFilter')?.value;

  const filtered = _allFuncionarios.filter(f => {
    const matchSearch = !search ||
      f.nome.toLowerCase().includes(search) ||
      (f.cargo || '').toLowerCase().includes(search) ||
      (f.matricula || '').toLowerCase().includes(search);
    const matchSetor  = !setor  || f.setor_id === setor;
    const matchStatus = status === '' || status === undefined || String(f.ativo) === status;
    return matchSearch && matchSetor && matchStatus;
  });

  renderFuncionariosGrid(filtered);
}

// ── Modal CRUD ───────────────────────────────────────────────────
function openFuncionarioModal(id = null) {
  document.getElementById('funcId').value = id || '';
  document.getElementById('modalFuncTitle').textContent = id ? 'Editar Funcionário' : 'Novo Funcionário';

  // Limpa campos
  ['funcNome','funcCargo','funcTel','funcMatricula','funcObs'].forEach(fId => {
    const el = document.getElementById(fId);
    if (el) el.value = '';
  });
  document.getElementById('funcSetor').value = '';

  if (id) {
    const f = _allFuncionarios.find(x => x.id === id);
    if (f) {
      document.getElementById('funcNome').value      = f.nome || '';
      document.getElementById('funcCargo').value     = f.cargo || '';
      document.getElementById('funcTel').value       = f.telefone || '';
      document.getElementById('funcMatricula').value = f.matricula || '';
      document.getElementById('funcObs').value       = f.observacoes || '';
      document.getElementById('funcSetor').value     = f.setor_id || '';
    }
  }

  openModal('modalFuncionario');
}

async function saveFuncionario() {
  const id       = document.getElementById('funcId').value;
  const nome     = document.getElementById('funcNome').value.trim();
  const cargo    = document.getElementById('funcCargo').value.trim();
  const setor_id = document.getElementById('funcSetor').value || null;
  const tel      = document.getElementById('funcTel').value.trim();
  const matr     = document.getElementById('funcMatricula').value.trim();
  const obs      = document.getElementById('funcObs').value.trim();

  if (!nome) { showToast('Informe o nome do funcionário.', 'warning'); return; }

  setBtnLoading('btnSaveFuncionario','btnSaveFuncTxt','btnSaveFuncSpin', true);

  const payload = {
    nome, cargo: cargo || null, setor_id,
    telefone: tel || null, matricula: matr || null,
    observacoes: obs || null
  };

  let error;
  if (id) {
    ({ error } = await db.from(TABLE.FUNCIONARIOS).update(payload).eq('id', id));
  } else {
    ({ error } = await db.from(TABLE.FUNCIONARIOS).insert({ ...payload, ativo: true }));
  }

  setBtnLoading('btnSaveFuncionario','btnSaveFuncTxt','btnSaveFuncSpin', false);

  if (error) { showToast(friendlyError(error), 'error'); return; }

  showToast(`Funcionário ${id ? 'atualizado' : 'criado'} com sucesso!`, 'success');
  closeModal('modalFuncionario');
  
  if (id === _currentFuncId) {
    await showFuncionarioPage(_currentFuncId);
  } else {
    await loadFuncionarios();
  }
}

async function deleteFuncionario(id, nome) {
  confirmAction(
    `Excluir "${nome}"? Todas as atribuições de ferramentas serão removidas.`,
    async () => {
      const { error } = await db.from(TABLE.FUNCIONARIOS).delete().eq('id', id);
      if (error) { showToast(friendlyError(error), 'error'); return; }
      showToast('Funcionário removido.', 'success');
      showView('funcionarios');
    }
  );
}

// ── Abre a página de detalhes ────────────────────────────────────
function openFuncionarioDetails(id) {
  showFuncionarioPage(id);
}

// ── Renderiza a página dedicada de detalhes (Planilha) ────────────
async function showFuncionarioPage(id) {
  _currentFuncId = id;
  showView('funcionario-detalhe');

  const container = document.getElementById('funcDetalheContent');
  if (!container) return;
  container.innerHTML = `<div class="loading-overlay"><div class="spinner"></div> Carregando dados do funcionário…</div>`;

  try {
    // 1. Busca funcionário
    const { data: f, error: fErr } = await db
      .from(TABLE.FUNCIONARIOS)
      .select(`*, setor:setor_id(nome, cor)`)
      .eq('id', id)
      .single();

    if (fErr) throw fErr;
    _currentFunc = f;

    const { data: atribs, error: aErr } = await db
      .from(TABLE.ATRIBUICOES)
      .select(`*, ferramenta:ferramenta_id(*)`)
      .eq('funcionario_id', id);

    if (aErr) throw aErr;
    _currentAtribs = atribs || [];



    // 4. Busca movimentações de perda (descarte) para o funcionário
    const { data: losses, error: lErr } = await db
      .from(TABLE.MOVIMENTACOES)
      .select(`quantidade, ferramenta:ferramenta_id(valor_unitario)`)
      .eq('funcionario_id', id)
      .eq('tipo', 'descarte');

    if (lErr) throw lErr;

    // 5. Busca histórico de inventários do funcionário
    let invs = [];
    try {
      const { data, error } = await db
        .from(TABLE.INVENTARIOS)
        .select(`*, responsavel:responsavel_id(nome)`)
        .eq('funcionario_id', id)
        .order('data_inventario', { ascending: false });
      if (!error) {
        invs = data || [];
      }
    } catch (e) {
      console.warn("Tabela 'inventarios' não configurada ou inacessível:", e);
    }
    _currentInventarios = invs;

    const catMap = {};
    AppState.categorias.forEach(c => { catMap[c.id] = c; });

    // Métricas
    const totalFerramentas = (atribs || []).reduce((sum, a) => sum + (a.quantidade || 0), 0);
    const totalValor = (atribs || []).reduce((sum, a) => sum + ((a.quantidade || 0) * (a.ferramenta?.valor_unitario || 0)), 0);
    const totalPerdasQty = (losses || []).reduce((sum, m) => sum + (m.quantidade || 0), 0);
    const totalPerdasCusto = (losses || []).reduce((sum, m) => sum + ((m.quantidade || 0) * (m.ferramenta?.valor_unitario || 0)), 0);

    const cor = avatarColor(f.nome);
    const ini = initials(f.nome);
    const setorBadge = f.setor
      ? `<span class="setor-badge" style="background:${f.setor.cor}22;color:${f.setor.cor};border:1px solid ${f.setor.cor}33">${f.setor.nome}</span>`
      : `<span class="setor-badge" style="background:var(--bg-elevated);color:var(--text-3)">Sem setor</span>`;

    container.innerHTML = `
      <!-- Breadcrumb -->
      <div class="breadcrumb">
        <span class="breadcrumb-link" onclick="showView('funcionarios')">Funcionários</span>
        <span class="breadcrumb-sep">/</span>
        <span style="color:var(--text-2)">${f.nome}</span>
      </div>

      <!-- Hero Header Section -->
      <div class="func-hero-section">
        <div class="func-hero-top">
          <div class="func-hero-avatar" style="background:linear-gradient(135deg, ${cor}, ${cor}bb)">${ini}</div>
          <div class="func-hero-info">
            <div class="func-hero-name">${f.nome}</div>
            <div class="func-hero-sub">${f.cargo || 'Cargo não definido'}</div>
            <div class="func-hero-badges">
              ${setorBadge}
              <span class="badge ${f.ativo ? 'badge-success' : 'badge-danger'}">${f.ativo ? 'Ativo' : 'Inativo'}</span>
              ${f.matricula ? `<span class="badge badge-info">Matrícula: ${f.matricula}</span>` : ''}
              ${f.telefone ? `<span class="badge badge-info">📞 ${f.telefone}</span>` : ''}
            </div>
          </div>
          <div class="func-hero-actions">
            <button class="btn btn-primary btn-sm" onclick="openAddFerraFuncModal()">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" style="display:inline;margin-right:5px"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Adicionar Ferramenta
            </button>
            <button class="btn btn-success btn-sm" onclick="openImportExcelModal()">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" style="display:inline;margin-right:5px"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              Importar Excel
            </button>
            <button class="btn btn-info btn-sm" onclick="startInventarioMala()">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" style="display:inline;margin-right:5px"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>
              Realizar Inventário
            </button>
            <button class="btn btn-ghost btn-sm" onclick="openFuncionarioModal('${f.id}')">
              ✏️ Editar Cadastro
            </button>
          </div>
        </div>

        <!-- Metrics -->
        <div class="func-stats-bar">
          <div class="func-stat-item">
            <div class="func-stat-value">${totalFerramentas}</div>
            <div class="func-stat-label">Mala (Ativas)</div>
          </div>
          <div class="func-stat-item">
            <div class="func-stat-value">${fmtCurrency(totalValor)}</div>
            <div class="func-stat-label">Valor sob Custódia</div>
          </div>
          <div class="func-stat-item">
            <div class="func-stat-value" style="color:var(--danger)">${totalPerdasQty}</div>
            <div class="func-stat-label">Perdas/Quebras (Qtd)</div>
          </div>
          <div class="func-stat-item">
            <div class="func-stat-value" style="color:var(--danger)">${fmtCurrency(totalPerdasCusto)}</div>
            <div class="func-stat-label">Custo com Perdas</div>
          </div>
        </div>
      </div>

      <!-- Spreadsheet / Table Grid of Assigned Tools -->
      <div class="card mb-4" style="padding:0">
        <div class="flex items-center justify-between" style="padding: 16px 20px; border-bottom: 1px solid var(--border)">
          <div class="section-title" style="margin:0">Planilha de Ferramentas Atribuídas</div>
          <div style="font-size: 12px; color: var(--text-3)">*Altere a quantidade na tabela para registrar devolução ou retirada instantaneamente.</div>
        </div>
        <div class="table-wrapper">
          <table style="table-layout: fixed; width: 100%;">
            <thead>
              <tr>
                <th style="width: 35px; text-align: center; padding: 10px 6px;">Seq</th>
                <th style="width: 90px; padding: 10px 8px;">Código</th>
                <th style="width: 180px; padding: 10px 8px;">Descrição</th>
                <th style="width: 80px; padding: 10px 8px;">Marca</th>
                <th style="width: 70px; padding: 10px 8px;">Potência</th>
                <th style="width: 100px; padding: 10px 8px;">Capacidade</th>
                <th style="width: 75px; padding: 10px 8px;">Cor</th>
                <th style="width: 60px; padding: 10px 6px; text-align: center;">Qtd</th>
                <th style="width: 95px; padding: 10px 8px;">Estado</th>
                <th style="padding: 10px 8px;">Observação</th>
                <th style="width: 125px; padding: 10px 6px; text-align: center;">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${(atribs || []).length === 0
                ? `<tr><td colspan="11" style="text-align:center;padding:40px;color:var(--text-3)">Nenhuma ferramenta atribuída a este funcionário.</td></tr>`
                : atribs.map((a, idx) => {
                    const cat = catMap[a.ferramenta?.categoria_id];

                    return `
                      <tr>
                        <td style="cursor: pointer; text-align: center; padding: 8px 6px; font-weight: 500;" onclick="openDetalhamentoFerramentaAtribuida('${a.id}')">${idx + 1}</td>
                        <td style="cursor: pointer; padding: 8px; font-size: 12.5px; white-space: normal; word-break: break-all;" class="muted" onclick="openDetalhamentoFerramentaAtribuida('${a.id}')">${a.ferramenta?.codigo || '—'}</td>
                        <td style="cursor: pointer; padding: 8px; line-height: 1.3;" onclick="openDetalhamentoFerramentaAtribuida('${a.id}')">
                          <div style="font-weight:600;font-size:13px;white-space: normal; word-break: break-word;">${a.ferramenta?.nome || '—'}</div>
                          ${cat ? `<span class="muted" style="font-size:10.5px;">${cat.icone || '🔧'} ${cat.nome}</span>` : ''}
                        </td>
                        <td style="cursor: pointer; padding: 8px; font-size: 12.5px; white-space: normal; word-break: break-word;" onclick="openDetalhamentoFerramentaAtribuida('${a.id}')">${a.ferramenta?.marca || '—'}</td>
                        <td style="cursor: pointer; padding: 8px; font-size: 12.5px; white-space: normal; word-break: break-word;" onclick="openDetalhamentoFerramentaAtribuida('${a.id}')">${a.ferramenta?.potencia || '—'}</td>
                        <td style="cursor: pointer; padding: 8px; font-size: 12.5px; white-space: normal; word-break: break-word;" onclick="openDetalhamentoFerramentaAtribuida('${a.id}')">${a.ferramenta?.capacidade || '—'}</td>
                        <td style="cursor: pointer; padding: 8px; font-size: 12.5px; white-space: normal; word-break: break-word;" onclick="openDetalhamentoFerramentaAtribuida('${a.id}')">${a.ferramenta?.cor || '—'}</td>
                        <td style="padding: 8px 6px; text-align: center;">
                          <input type="number" min="0" value="${a.quantidade}"
                            style="width: 45px; text-align: center; padding: 4px 2px; font-size: 12.5px; background: var(--bg-input); border: 1px solid var(--border); border-radius: var(--r-sm); color: var(--text-1);"
                            onkeydown="if(event.key==='Enter') this.blur()"
                            onblur="updateAtribuicaoQty('${a.id}', '${a.ferramenta?.id}', ${a.quantidade}, this)"/>
                        </td>
                        <td style="padding: 8px;">
                          <select class="form-select" style="width:100%;padding:4px 6px;font-size:12px;background:var(--bg-input);border:1px solid var(--border);border-radius:var(--r-sm);"
                            onchange="updateFerramentaEstado('${a.ferramenta?.id}', this.value)">
                            <option value="Novo" ${a.ferramenta?.estado==='Novo'?'selected':''}>Novo</option>
                            <option value="Bom" ${a.ferramenta?.estado==='Bom'?'selected':''}>Bom</option>
                            <option value="Regular" ${a.ferramenta?.estado==='Regular'?'selected':''}>Regular</option>
                            <option value="Ruim" ${a.ferramenta?.estado==='Ruim'?'selected':''}>Ruim</option>
                          </select>
                        </td>
                        <td style="padding: 8px;">
                          <input type="text" class="form-input" style="padding:4px 8px;font-size:12px;width:100%;background:var(--bg-input);border:1px solid var(--border);border-radius:var(--r-sm);"
                            value="${a.ferramenta?.observacoes || ''}"
                            onkeydown="if(event.key==='Enter') this.blur()"
                            onblur="updateFerramentaObservacao('${a.ferramenta?.id}', this.value)"/>
                        </td>
                        <td style="padding: 8px 6px; text-align: center;">
                          <div class="table-actions" style="justify-content: center; gap: 4px;">
                            <button class="btn btn-ghost btn-xs" style="padding: 3px 6px; font-size: 11px;" onclick="openMovimentacaoModal('${f.id}', 'transferencia', '${a.ferramenta?.id}')" title="Transferir Ferramenta">🔄</button>
                            <button class="btn btn-ghost btn-xs" style="padding: 3px 6px; font-size: 11px;" onclick="openMovimentacaoModal(null, 'manutencao', '${a.ferramenta?.id}')" title="Enviar para Manutenção">🔧</button>
                            <button class="btn btn-ghost btn-xs" style="padding: 3px 6px; font-size: 11px;" onclick="devolverUnidade('${a.id}', '${a.ferramenta?.id}', ${a.quantidade})" title="Devolver ao Almoxarifado">📥</button>
                            <button class="btn btn-danger btn-xs" style="padding: 3px 6px; font-size: 11px;" onclick="registrarPerdaFerramenta('${a.id}', '${a.ferramenta?.id}', ${a.quantidade})" title="Registrar Perda / Quebra">⚠️</button>
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Inventory History -->
      <div class="card mb-4">
        <div class="section-title mb-4">📋 Histórico de Inventários da Mala</div>
        <div class="table-wrapper" style="max-height: 300px; overflow: auto;">
          <table style="width: 100%;">
            <thead>
              <tr>
                <th style="width: 150px; padding: 10px 12px;">Data do Inventário</th>
                <th style="width: 180px; padding: 10px 12px;">Responsável (Auditor)</th>
                <th style="padding: 10px 12px;">Observações Gerais</th>
                <th style="width: 120px; text-align: center; padding: 10px 12px;">Relatório</th>
              </tr>
            </thead>
            <tbody>
              ${invs.length === 0
                ? `<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--text-3)">Nenhum inventário registrado para este funcionário.</td></tr>`
                : invs.map(inv => `
                  <tr>
                    <td style="font-weight: 600; padding: 10px 12px;">${fmtDate(inv.data_inventario)}</td>
                    <td class="muted" style="padding: 10px 12px;">${inv.responsavel?.nome || 'Sistema / Geral'}</td>
                    <td class="muted" style="white-space: normal; word-break: break-word; padding: 10px 12px;">${inv.observacoes || 'Nenhuma observação geral registrada.'}</td>
                    <td style="text-align: center; padding: 10px 12px;">
                      <button class="btn btn-ghost btn-xs" onclick="openRelatorioInventario('${inv.id}')">📄 Ver Relatório</button>
                    </td>
                  </tr>
                `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

  } catch (err) {
    container.innerHTML = `
      <div class="alert alert-danger">
        <span class="alert-icon">⚠️</span>
        Erro ao carregar detalhes: ${friendlyError(err)}
      </div>
    `;
  }
}

// ── Atualização Instantânea de Quantidade (Estilo Planilha) ──────
async function updateAtribuicaoQty(atribId, ferrId, oldQty, newQtyInput) {
  const newQty = parseInt(newQtyInput.value);
  if (isNaN(newQty) || newQty < 0) {
    newQtyInput.value = oldQty;
    showToast("Quantidade inválida.", "warning");
    return;
  }

  if (newQty === oldQty) return;

  const diff = newQty - oldQty;

  try {
    const { data: ferr } = await db.from(TABLE.FERRAMENTAS).select('*').eq('id', ferrId).single();
    if (!ferr) throw new Error("Ferramenta não encontrada no inventário.");

    if (diff > 0) {
      // Retirada
      if (diff > ferr.quantidade_disponivel) {
        newQtyInput.value = oldQty;
        throw new Error(`Estoque insuficiente no inventário! Apenas ${ferr.quantidade_disponivel} disponíveis.`);
      }

      // Decrementa estoque
      await db.from(TABLE.FERRAMENTAS)
        .update({
          quantidade_disponivel: ferr.quantidade_disponivel - diff,
          status: (ferr.quantidade_disponivel - diff === 0) ? 'em_uso' : 'disponivel'
        })
        .eq('id', ferrId);

      // Atualiza atribuição
      await db.from(TABLE.ATRIBUICOES).update({ quantidade: newQty }).eq('id', atribId);

      // Loga movimentação
      await db.from(TABLE.MOVIMENTACOES).insert({
        tipo: 'retirada',
        ferramenta_id: ferrId,
        quantidade: diff,
        funcionario_id: _currentFuncId,
        responsavel_id: AppState.user?.id || null,
        observacoes: 'Ajuste de quantidade manual na planilha'
      });

    } else {
      // Redução de quantidade (trata como devolução normal por padrão)
      const absDiff = Math.abs(diff);

      await db.from(TABLE.FERRAMENTAS)
        .update({
          quantidade_disponivel: Math.min(ferr.quantidade_disponivel + absDiff, ferr.quantidade_total),
          status: 'disponivel'
        })
        .eq('id', ferrId);

      // Atualiza ou deleta atribuição
      if (newQty === 0) {
        await db.from(TABLE.ATRIBUICOES).delete().eq('id', atribId);
      } else {
        await db.from(TABLE.ATRIBUICOES).update({ quantidade: newQty }).eq('id', atribId);
      }

      // Loga como devolução
      await db.from(TABLE.MOVIMENTACOES).insert({
        tipo: 'devolucao',
        ferramenta_id: ferrId,
        quantidade: absDiff,
        funcionario_id: _currentFuncId,
        responsavel_id: AppState.user?.id || null,
        observacoes: 'Redução de quantidade via planilha (Devolução).'
      });
    }

    showToast("Quantidade atualizada!", "success");
    await showFuncionarioPage(_currentFuncId);

  } catch (err) {
    showToast(err.message, "error");
    newQtyInput.value = oldQty;
  }
}

async function updateFerramentaEstado(ferrId, estado) {
  try {
    const { error } = await db
      .from(TABLE.FERRAMENTAS)
      .update({ estado })
      .eq('id', ferrId);
    if (error) throw error;
    showToast("Estado da ferramenta atualizado!", "success");
  } catch (err) {
    showToast("Erro ao atualizar estado: " + err.message, "error");
  }
}

async function updateFerramentaObservacao(ferrId, observacoes) {
  try {
    const { error } = await db
      .from(TABLE.FERRAMENTAS)
      .update({ observacoes: observacoes.trim() || null })
      .eq('id', ferrId);
    if (error) throw error;
    showToast("Observação da ferramenta atualizada!", "success");
  } catch (err) {
    showToast("Erro ao atualizar observação: " + err.message, "error");
  }
}

// ── Registrar Perda / Quebra ──────────────────────────────────────
async function registrarPerdaFerramenta(atribId, ferrId, oldQty) {
  confirmAction(`Deseja registrar a PERDA ou QUEBRA de ${oldQty} unidade(s) desta ferramenta? O custo será associado a este funcionário na métrica de perdas.`, async () => {
    try {
      const { data: ferr } = await db.from(TABLE.FERRAMENTAS).select('*').eq('id', ferrId).single();
      if (!ferr) throw new Error("Ferramenta não encontrada.");

      // Reduz o total do estoque da empresa (já que foi perdida)
      const newTotal = Math.max(0, ferr.quantidade_total - oldQty);
      const newDisponivel = Math.min(ferr.quantidade_disponivel, newTotal);

      await db.from(TABLE.FERRAMENTAS)
        .update({
          quantidade_total: newTotal,
          quantidade_disponivel: newDisponivel,
          status: newTotal === 0 ? 'perdida' : (newDisponivel === 0 ? 'em_uso' : ferr.status)
        })
        .eq('id', ferrId);

      // Deleta atribuição
      await db.from(TABLE.ATRIBUICOES).delete().eq('id', atribId);

      // Loga movimentação de descarte/perda
      await db.from(TABLE.MOVIMENTACOES).insert({
        tipo: 'descarte',
        ferramenta_id: ferrId,
        quantidade: oldQty,
        funcionario_id: _currentFuncId,
        responsavel_id: AppState.user?.id || null,
        observacoes: 'Perda/Quebra registrada. Custo lançado para o funcionário.'
      });

      showToast("Perda registrada com sucesso!", "success");
      await showFuncionarioPage(_currentFuncId);
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

// ── Devolver Tudo (Almoxarifado) ──────────────────────────────────
async function devolverUnidade(atribId, ferrId, oldQty) {
  confirmAction("Deseja devolver esta ferramenta completamente para o almoxarifado?", async () => {
    try {
      const { data: ferr } = await db.from(TABLE.FERRAMENTAS).select('*').eq('id', ferrId).single();
      if (!ferr) throw new Error("Ferramenta não encontrada.");

      // Incrementa estoque disponível
      await db.from(TABLE.FERRAMENTAS)
        .update({
          quantidade_disponivel: Math.min(ferr.quantidade_disponivel + oldQty, ferr.quantidade_total),
          status: 'disponivel'
        })
        .eq('id', ferrId);

      // Deleta atribuição
      await db.from(TABLE.ATRIBUICOES).delete().eq('id', atribId);

      // Loga movimentação de devolução
      await db.from(TABLE.MOVIMENTACOES).insert({
        tipo: 'devolucao',
        ferramenta_id: ferrId,
        quantidade: oldQty,
        funcionario_id: _currentFuncId,
        responsavel_id: AppState.user?.id || null,
        observacoes: 'Devolução de ferramenta para o estoque geral'
      });

      showToast("Ferramenta devolvida ao estoque geral!", "success");
      await showFuncionarioPage(_currentFuncId);
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

// ── Modal: Atribuição de Ferramenta ──────────────────────────────
async function openAddFerraFuncModal() {
  const func = AppState.funcionarios.find(f => f.id === _currentFuncId);
  document.getElementById('modalAddFuncSubtitle').textContent = `Atribuir ferramenta a ${func?.nome || ''}`;
  switchAddFerraTab('existente');

  // Limpa campos de nova
  ['novaFerrNome','novaFerrCodigo','novaFerrMarca','novaFerrModelo','novaFerrQtTotal','novaFerrQtAtrib','novaFerrValor','novaFerrLocal','novaFerrObs'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = id === 'novaFerrQtTotal' || id === 'novaFerrQtAtrib' ? '1' : '';
  });

  // Popula categorias de nova ferramenta
  const catSel = document.getElementById('novaFerrCat');
  if (catSel) {
    catSel.innerHTML = '<option value="">Sem categoria</option>';
    AppState.categorias.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.icone} ${c.nome}`;
      catSel.appendChild(opt);
    });
  }

  // Carrega select de ferramentas existentes
  const select = document.getElementById('addFerraSelect');
  if (select) {
    select.innerHTML = '<option value="">Selecione uma ferramenta…</option>';
    const { data } = await db
      .from(TABLE.FERRAMENTAS)
      .select('id, nome, codigo, quantidade_disponivel, status')
      .neq('status', 'descartada')
      .order('nome');

    (data || []).forEach(f => {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = `${f.nome} ${f.codigo ? `[${f.codigo}]` : ''} — (${f.quantidade_disponivel} disp.)`;
      opt.dataset.disponivel = f.quantidade_disponivel;
      select.appendChild(opt);
    });
  }

  const infoEl = document.getElementById('addFerraInfo');
  if (infoEl) infoEl.style.display = 'none';
  document.getElementById('addFerraQtd').value = '1';
  document.getElementById('addFerraObs').value = '';

  select.onchange = () => {
    const opt = select.options[select.selectedIndex];
    if (opt && opt.value) {
      document.getElementById('addFerraInfoTxt').textContent = `Quantidade disponível em estoque: ${opt.dataset.disponivel || 0}`;
      document.getElementById('addFerraInfo').style.display = '';
    } else {
      document.getElementById('addFerraInfo').style.display = 'none';
    }
  };

  openModal('modalAddFerraFunc');
}

function switchAddFerraTab(tab) {
  _activeAddFerraTab = tab;
  const tabExist = document.getElementById('tabFerraExist');
  const tabNova = document.getElementById('tabFerraNova');
  const panelExist = document.getElementById('panelFerraExist');
  const panelNova = document.getElementById('panelFerraNova');

  if (tab === 'existente') {
    tabExist.classList.add('active');
    tabNova.classList.remove('active');
    panelExist.style.display = 'block';
    panelNova.style.display = 'none';
  } else {
    tabExist.classList.remove('active');
    tabNova.classList.add('active');
    panelExist.style.display = 'none';
    panelNova.style.display = 'block';
  }
}

async function saveAddFerraToFunc() {
  const isTabNova = _activeAddFerraTab === 'nova';
  setBtnLoading('btnSaveAddFerra', 'btnSaveAddFerraTxt', 'btnSaveAddFerraSpin', true);

  try {
    if (isTabNova) {
      const nome = document.getElementById('novaFerrNome').value.trim();
      const catId = document.getElementById('novaFerrCat').value || null;
      const codigo = document.getElementById('novaFerrCodigo').value.trim() || null;
      const marca = document.getElementById('novaFerrMarca').value.trim() || null;
      const modelo = document.getElementById('novaFerrModelo').value.trim() || null;
      const potencia = document.getElementById('novaFerrPotencia').value.trim() || null;
      const capacidade = document.getElementById('novaFerrCapacidade').value.trim() || null;
      const cor = document.getElementById('novaFerrCor').value.trim() || null;
      const estado = document.getElementById('novaFerrEstado').value;
      const qtTotal = parseInt(document.getElementById('novaFerrQtTotal').value) || 1;
      const qtAtrib = parseInt(document.getElementById('novaFerrQtAtrib').value) || 1;
      const valor = parseFloat(document.getElementById('novaFerrValor').value) || null;
      const local = document.getElementById('novaFerrLocal').value.trim() || null;
      const obs = document.getElementById('novaFerrObs').value.trim() || '';

      if (!nome) throw new Error("Informe o nome da ferramenta.");
      if (qtAtrib > qtTotal) throw new Error("A quantidade atribuída não pode ser maior que o total cadastrado.");

      // Cadastra ferramenta
      const { data: newFerr, error: ferrErr } = await db
        .from(TABLE.FERRAMENTAS)
        .insert({
          nome, categoria_id: catId, codigo, marca, modelo, potencia, capacidade, cor, estado,
          quantidade_total: qtTotal,
          quantidade_disponivel: qtTotal - qtAtrib,
          valor_unitario: valor, localizacao: local,
          status: (qtTotal - qtAtrib === 0) ? 'em_uso' : 'disponivel'
        })
        .select()
        .single();

      if (ferrErr) throw new Error("Erro ao cadastrar ferramenta: " + friendlyError(ferrErr));

      // Atribui
      const { error: atribErr } = await db
        .from(TABLE.ATRIBUICOES)
        .insert({
          funcionario_id: _currentFuncId,
          ferramenta_id: newFerr.id,
          quantidade: qtAtrib
        });

      if (atribErr) throw new Error("Erro ao atribuir ferramenta: " + friendlyError(atribErr));

      // Registrar movimentação
      await db.from(TABLE.MOVIMENTACOES).insert({
        tipo: 'retirada',
        ferramenta_id: newFerr.id,
        quantidade: qtAtrib,
        funcionario_id: _currentFuncId,
        responsavel_id: AppState.user?.id || null,
        observacoes: obs || 'Criada e atribuída diretamente'
      });

    } else {
      const select = document.getElementById('addFerraSelect');
      const ferrId = select.value;
      const qtd = parseInt(document.getElementById('addFerraQtd').value) || 1;
      const obs = document.getElementById('addFerraObs').value.trim() || '';

      if (!ferrId) throw new Error("Selecione a ferramenta.");
      const opt = select.options[select.selectedIndex];
      const disp = parseInt(opt.dataset.disponivel) || 0;

      if (qtd > disp) throw new Error(`Estoque insuficiente! Apenas ${disp} unidades disponíveis.`);

      // Decrementa estoque
      const { error: ferrErr } = await db
        .from(TABLE.FERRAMENTAS)
        .update({
          quantidade_disponivel: disp - qtd,
          status: (disp - qtd === 0) ? 'em_uso' : 'disponivel'
        })
        .eq('id', ferrId);

      if (ferrErr) throw new Error("Erro ao atualizar estoque da ferramenta: " + friendlyError(ferrErr));

      // Busca se já existe atribuição
      const { data: atribExist } = await db
        .from(TABLE.ATRIBUICOES)
        .select('id, quantidade')
        .eq('funcionario_id', _currentFuncId)
        .eq('ferramenta_id', ferrId)
        .maybeSingle();

      if (atribExist) {
        await db.from(TABLE.ATRIBUICOES)
          .update({ quantidade: atribExist.quantidade + qtd })
          .eq('id', atribExist.id);
      } else {
        await db.from(TABLE.ATRIBUICOES)
          .insert({
            funcionario_id: _currentFuncId,
            ferramenta_id: ferrId,
            quantidade: qtd
          });
      }

      // Registrar movimentação
      await db.from(TABLE.MOVIMENTACOES).insert({
        tipo: 'retirada',
        ferramenta_id: ferrId,
        quantidade: qtd,
        funcionario_id: _currentFuncId,
        responsavel_id: AppState.user?.id || null,
        observacoes: obs || 'Atribuída ao funcionário'
      });
    }

    showToast("Ferramenta atribuída com sucesso!", "success");
    closeModal('modalAddFerraFunc');
    await showFuncionarioPage(_currentFuncId);

  } catch (err) {
    showToast(err.message, "error");
  }

  setBtnLoading('btnSaveAddFerra', 'btnSaveAddFerraTxt', 'btnSaveAddFerraSpin', false);
}

// ── Modal: Importar Excel (SheetJS) ──────────────────────────────
function openImportExcelModal() {
  resetImportModal();
  openModal('modalImportExcel');
}

function resetImportModal() {
  const container = document.getElementById('importExcelBody');
  const footer = document.getElementById('importExcelFooter');
  if (container) {
    container.innerHTML = `
      <div class="import-dropzone" id="importDropzone"
        onclick="document.getElementById('excelFileInput').click()"
        ondragover="event.preventDefault();this.classList.add('drag-over')"
        ondragleave="this.classList.remove('drag-over')"
        ondrop="event.preventDefault();this.classList.remove('drag-over');handleExcelFile(event.dataTransfer.files[0])">
        <div class="import-dropzone-icon">📊</div>
        <div class="import-dropzone-title">Arraste o arquivo aqui ou clique para selecionar</div>
        <div class="import-dropzone-sub">.xlsx, .xls ou .csv — <button class="btn btn-ghost btn-xs" onclick="event.stopPropagation();downloadExcelTemplate()">📥 Baixar template</button></div>
      </div>
      <div class="alert alert-info" style="margin-top:14px">
        <span class="alert-icon">ℹ️</span>
        <div>
          <strong>Colunas aceitas na planilha:</strong><br/>
          <span style="font-size:12px;color:var(--text-2)">
            <code>Seq.</code>, <code>Código</code>, <code>Descrição</code> (obrigatório), <code>Marca</code>,
            <code>Potencia</code>, <code>Capacidade</code>, <code>Cor</code>, <code>Quantidade</code> (obrigatório),
            <code>Estado</code>, <code>Observação</code>
          </span>
        </div>
      </div>
    `;
  }
  if (footer) {
    footer.innerHTML = `<button class="btn btn-ghost" onclick="closeModal('modalImportExcel')">Fechar</button>`;
  }
  document.getElementById('excelFileInput').value = '';
}

function getCellValue(row, keys) {
  for (const k of Object.keys(row)) {
    const normalizedK = k.toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\./g, "")
      .trim();
    if (keys.includes(normalizedK)) {
      return row[k];
    }
  }
  return null;
}

function logImportRow(container, msg, type) {
  const div = document.createElement('div');
  div.className = 'import-row';
  const color = type === 'success' ? 'var(--success)' : 'var(--danger)';
  const icon = type === 'success' ? '✅' : '❌';
  div.innerHTML = `
    <div class="import-row-icon">${icon}</div>
    <div class="import-row-name" style="color: ${color}">${msg}</div>
  `;
  container.appendChild(div);
}

async function handleExcelFile(file) {
  if (!file) return;
  const container = document.getElementById('importExcelBody');
  const footer = document.getElementById('importExcelFooter');
  if (!container) return;

  container.innerHTML = `
    <div style="padding: 20px; text-align: center;">
      <div class="spinner mb-4" style="margin: 0 auto 16px;"></div>
      <div style="font-weight: 600; font-size: 15px; color: var(--text-1)">Processando arquivo Excel...</div>
      <div style="font-size: 13px; color: var(--text-3); margin-top: 6px;" id="importProgressTxt">Lendo linhas...</div>
    </div>
  `;

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const aoa = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      
      // Encontra a linha de cabeçalho baseada nos termos esperados
      let headerRowIndex = -1;
      const expectedKeywords = ['descricao', 'nome', 'ferramenta', 'codigo', 'item', 'marca', 'quantidade', 'seq', 'estado', 'observacao'];
      
      for (let r = 0; r < Math.min(aoa.length, 25); r++) {
        const rowCells = aoa[r] || [];
        let matchCount = 0;
        rowCells.forEach(cell => {
          if (cell === null || cell === undefined) return;
          const normalized = String(cell).toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/\./g, "")
            .trim();
          if (expectedKeywords.includes(normalized)) {
            matchCount++;
          }
        });
        if (matchCount >= 3) {
          headerRowIndex = r;
          break;
        }
      }
      
      if (headerRowIndex === -1) {
        // Fallback para a primeira linha
        headerRowIndex = 0;
      }

      const headers = (aoa[headerRowIndex] || []).map(cell => {
        if (cell === null || cell === undefined) return '';
        return String(cell).toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/\./g, "")
          .trim();
      });

      const rows = [];
      for (let r = headerRowIndex + 1; r < aoa.length; r++) {
        const rowCells = aoa[r] || [];
        if (rowCells.every(c => c === null || c === undefined || String(c).trim() === '')) {
          continue;
        }
        const rowObj = {};
        for (let c = 0; c < headers.length; c++) {
          const header = headers[c];
          if (header) {
            rowObj[header] = rowCells[c];
          }
        }
        rows.push(rowObj);
      }

      console.log("Excel import - Header Index:", headerRowIndex);
      console.log("Excel import - Headers:", headers);
      console.log("Excel import - Rows:", rows);

      if (rows.length === 0) {
        showToast("Nenhuma linha de dados encontrada na planilha.", "warning");
        resetImportModal();
        return;
      }

      container.innerHTML = `
        <div style="max-height: 350px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px;" id="importLog">
          <div style="font-weight: 700; font-size: 14px; margin-bottom: 8px;">Resultado da Importação:</div>
        </div>
      `;
      const logContainer = document.getElementById('importLog');

      let successCount = 0;
      let errorCount = 0;

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        
        // Extrai chaves normalizadas
        const codigo = getCellValue(row, ['codigo', 'patrimonio']);
        const nome = getCellValue(row, ['descricao', 'nome', 'ferramenta', 'item']);
        const marca = getCellValue(row, ['marca']);
        const potencia = getCellValue(row, ['potencia', 'watts', 'voltagem', 'tensao']);
        const capacidade = getCellValue(row, ['capacidade', 'volume', 'peso']);
        const cor = getCellValue(row, ['cor', 'color']);
        const qtdRaw = getCellValue(row, ['quantidade', 'qtd', 'quant']);
        const estado = getCellValue(row, ['estado', 'condicao', 'estado de conservacao']) || 'Novo';
        const observacoes = getCellValue(row, ['observacao', 'observacoes', 'obs']);
        const categoriaNome = getCellValue(row, ['categoria', 'grupo']) || 'Outros';

        if (!nome) {
          logImportRow(logContainer, `Linha ${headerRowIndex + 2 + i}: Ignorada (Descrição/Nome não informado)`, 'error');
          errorCount++;
          continue;
        }

        const quantidade = parseInt(qtdRaw) || 1;

        try {
          // 1. Categoria
          let categoriaId = null;
          if (categoriaNome) {
            const catNameTrimmed = String(categoriaNome).trim();
            let cat = AppState.categorias.find(c => c.nome.toLowerCase() === catNameTrimmed.toLowerCase());
            if (!cat) {
              const { data: newCat, error: catError } = await db
                .from(TABLE.CATEGORIAS)
                .insert({ nome: catNameTrimmed, icone: '🔧' })
                .select()
                .single();
              if (catError) throw new Error(friendlyError(catError));
              cat = newCat;
              AppState.categorias.push(cat);
              populateCatSelects();
            }
            categoriaId = cat.id;
          }

          // 2. Busca ou cria ferramenta no estoque global
          let ferramenta = null;
          if (codigo) {
            const { data } = await db.from(TABLE.FERRAMENTAS).select('*').eq('codigo', String(codigo).trim());
            if (data && data.length > 0) ferramenta = data[0];
          }
          if (!ferramenta) {
            // Se não tem código, busca combinando nome, marca, potencia, capacidade e cor para evitar duplicar/juntar ferramentas diferentes
            const brandVal = (marca && String(marca).trim()) || null;
            const powerVal = (potencia && String(potencia).trim()) || null;
            const capVal = (capacidade && String(capacidade).trim()) || null;
            const colorVal = (cor && String(cor).trim()) || null;

            let query = db.from(TABLE.FERRAMENTAS).select('*').eq('nome', nome.trim());
            
            if (brandVal) query = query.eq('marca', brandVal);
            else query = query.is('marca', null);
            
            if (powerVal) query = query.eq('potencia', powerVal);
            else query = query.is('potencia', null);
            
            if (capVal) query = query.eq('capacidade', capVal);
            else query = query.is('capacidade', null);
            
            if (colorVal) query = query.eq('cor', colorVal);
            else query = query.is('cor', null);

            const { data } = await query;
            if (data && data.length > 0) ferramenta = data[0];
          }

          if (ferramenta) {
            // Ferramenta existente
            let newDisponivel = ferramenta.quantidade_disponivel;
            let newTotal = ferramenta.quantidade_total;
            
            if (newDisponivel < quantidade) {
              const needed = quantidade - newDisponivel;
              newTotal += needed;
              newDisponivel = 0; 
            } else {
              newDisponivel -= quantidade;
            }

            const { error: ferrUpdateErr } = await db
              .from(TABLE.FERRAMENTAS)
              .update({
                quantidade_total: newTotal,
                quantidade_disponivel: newDisponivel,
                potencia: potencia ? String(potencia).trim() : ferramenta.potencia,
                capacidade: capacidade ? String(capacidade).trim() : ferramenta.capacidade,
                cor: cor ? String(cor).trim() : ferramenta.cor,
                estado: estado ? String(estado).trim() : ferramenta.estado,
                observacoes: observacoes ? String(observacoes).trim() : ferramenta.observacoes,
                status: newDisponivel === 0 ? 'em_uso' : ferramenta.status
              })
              .eq('id', ferramenta.id);
            
            if (ferrUpdateErr) throw new Error("Erro ao atualizar estoque: " + friendlyError(ferrUpdateErr));
          } else {
            // Cria nova ferramenta no estoque global
            const { data: newFerr, error: ferrCreateErr } = await db
              .from(TABLE.FERRAMENTAS)
              .insert({
                nome: nome.trim(),
                categoria_id: categoriaId,
                codigo: codigo ? String(codigo).trim() : null,
                marca: marca ? String(marca).trim() : null,
                potencia: potencia ? String(potencia).trim() : null,
                capacidade: capacidade ? String(capacidade).trim() : null,
                cor: cor ? String(cor).trim() : null,
                estado: estado ? String(estado).trim() : 'Novo',
                quantidade_total: quantidade,
                quantidade_disponivel: 0,
                estoque_minimo: 1,
                valor_unitario: null,
                localizacao: null,
                observacoes: observacoes ? String(observacoes).trim() : null,
                status: 'em_uso'
              })
              .select()
              .single();
            
            if (ferrCreateErr) throw new Error("Erro ao cadastrar: " + friendlyError(ferrCreateErr));
            ferramenta = newFerr;
          }

          // 3. Cria ou atualiza atribuição
          const { data: atribExist } = await db
            .from(TABLE.ATRIBUICOES)
            .select('id, quantidade')
            .eq('funcionario_id', _currentFuncId)
            .eq('ferramenta_id', ferramenta.id)
            .maybeSingle();

          if (atribExist) {
            const { error: atribUpdateErr } = await db
              .from(TABLE.ATRIBUICOES)
              .update({ quantidade: atribExist.quantidade + quantidade })
              .eq('id', atribExist.id);
            if (atribUpdateErr) throw new Error("Erro ao atualizar atribuição: " + friendlyError(atribUpdateErr));
          } else {
            const { error: atribInsertErr } = await db
              .from(TABLE.ATRIBUICOES)
              .insert({
                funcionario_id: _currentFuncId,
                ferramenta_id: ferramenta.id,
                quantidade: quantidade
              });
            if (atribInsertErr) throw new Error("Erro ao atribuir: " + friendlyError(atribInsertErr));
          }

          // 4. Registra movimentação de retirada
          await db.from(TABLE.MOVIMENTACOES).insert({
            tipo: 'retirada',
            ferramenta_id: ferramenta.id,
            quantidade: quantidade,
            funcionario_id: _currentFuncId,
            responsavel_id: AppState.user?.id || null,
            observacoes: 'Importado via planilha Excel do funcionário'
          });

          logImportRow(logContainer, `✓ ${ferramenta.nome} (${quantidade} un.) — Atribuída com sucesso`, 'success');
          successCount++;

        } catch (itemErr) {
          logImportRow(logContainer, `✗ Erro na linha ${headerRowIndex + 2 + i} (${nome}): ${itemErr.message}`, 'error');
          errorCount++;
        }
      }

      showToast(`Importação concluída! Sucesso: ${successCount}, Erros: ${errorCount}`, successCount > 0 ? 'success' : 'warning');
      
      footer.innerHTML = `
        <button class="btn btn-primary" onclick="closeModal('modalImportExcel'); showFuncionarioPage('${_currentFuncId}')">Concluir</button>
      `;

    } catch (err) {
      showToast("Erro ao processar arquivo: " + err.message, "error");
      resetImportModal();
    }
  };
  reader.readAsArrayBuffer(file);
}

// ── Download do Template do Excel ─────────────────────────────────
function downloadExcelTemplate() {
  const ws_data = [
    ["Seq", "Código", "Descrição", "Marca", "Potência", "Capacidade", "Cor", "Quantidade", "Estado", "Observação"],
    [1, "PAR-001", "Parafusadeira 12V", "Bosch", "12V", "2.0 Ah", "Azul", 1, "Novo", "Com maleta e 2 baterias"],
    [2, "AL-012", "Alicate Universal 8", "Gedore", "N/A", "N/A", "Azul/Preto", 1, "Bom", "Isolação 1000V"]
  ];
  const ws = XLSX.utils.aoa_to_sheet(ws_data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Ferramentas");
  XLSX.writeFile(wb, "template_importacao_funcionarios.xlsx");
  showToast("Template de Excel baixado com sucesso!", "success");
}

// Abre modal de movimentação pré-selecionando o funcionário
function openMovimentacaoModalParaFunc(funcId, tipo) {
  openMovimentacaoModal(funcId, tipo);
}

// Abre modal com detalhes completos da ferramenta atribuída
function openDetalhamentoFerramentaAtribuida(atribId) {
  const atrib = _currentAtribs.find(a => a.id === atribId);
  if (!atrib) {
    showToast("Erro: Atribuição não encontrada na memória.", "error");
    return;
  }
  const f = atrib.ferramenta;
  if (!f) {
    showToast("Erro: Dados da ferramenta não encontrados.", "error");
    return;
  }

  // Categoria
  const cat = AppState.categorias.find(c => c.id === f.categoria_id);
  const catName = cat ? `${cat.icone || '🔧'} ${cat.nome}` : 'Outros';

  document.getElementById('detFerrNome').textContent = f.nome || '—';
  document.getElementById('detFerrCatCodigo').textContent = `${catName} ${f.codigo ? `[${f.codigo}]` : ''}`;
  document.getElementById('detFerrMarca').textContent = f.marca || '—';
  document.getElementById('detFerrModelo').textContent = f.modelo || '—';
  document.getElementById('detFerrPotencia').textContent = f.potencia || '—';
  document.getElementById('detFerrCapacidade').textContent = f.capacidade || '—';
  document.getElementById('detFerrCor').textContent = f.cor || '—';
  document.getElementById('detFerrQtd').textContent = `${atrib.quantidade} unidade(s)`;
  document.getElementById('detFerrEstado').textContent = f.estado || 'Novo';
  document.getElementById('detFerrLocal').textContent = f.localizacao || '—';
  document.getElementById('detFerrObs').textContent = f.observacoes || 'Sem observações cadastradas.';

  // Ações
  const actionsContainer = document.getElementById('detFerrActions');
  if (actionsContainer) {
    actionsContainer.innerHTML = `
      <button class="btn btn-ghost" onclick="closeModal('modalDetalheFerramentaAtribuida'); openMovimentacaoModal('${_currentFuncId}', 'transferencia', '${f.id}')">🔄 Transferir</button>
      <button class="btn btn-ghost" onclick="closeModal('modalDetalheFerramentaAtribuida'); openMovimentacaoModal(null, 'manutencao', '${f.id}')">🔧 Manutenção</button>
      <button class="btn btn-ghost" onclick="closeModal('modalDetalheFerramentaAtribuida'); devolverUnidade('${atrib.id}', '${f.id}', ${atrib.quantidade})">📥 Devolver ao Estoque</button>
      <button class="btn btn-danger" onclick="closeModal('modalDetalheFerramentaAtribuida'); registrarPerdaFerramenta('${atrib.id}', '${f.id}', ${atrib.quantidade})">⚠️ Registrar Perda</button>
    `;
  }

  openModal('modalDetalheFerramentaAtribuida');
}

// Inicia o processo de auditoria de inventário da mala do funcionário
function startInventarioMala() {
  if (!_currentAtribs || _currentAtribs.length === 0) {
    showToast("Este funcionário não possui ferramentas atribuídas para inventariar.", "warning");
    return;
  }

  const funcName = _currentFunc ? _currentFunc.nome : 'Funcionário';
  document.getElementById('invModalTitle').textContent = `Realizar Inventário da Mala — ${funcName}`;
  document.getElementById('invGeralObs').value = '';

  const body = document.getElementById('invModalTableBody');
  if (!body) return;

  body.innerHTML = _currentAtribs.map((a, idx) => {
    const f = a.ferramenta;
    if (!f) return '';

    return `
      <tr data-atrib-id="${a.id}" data-ferramenta-id="${f.id}" data-expected-qty="${a.quantidade}">
        <td style="text-align: center; padding: 10px 6px;">${idx + 1}</td>
        <td style="padding: 10px 8px; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" class="muted" title="${f.codigo || ''}">${f.codigo || '—'}</td>
        <td style="padding: 10px 8px;">
          <div style="font-weight: 600; font-size: 13px;">${f.nome || '—'}</div>
          ${f.marca ? `<span style="font-size: 11px; color: var(--text-3)">${f.marca}</span>` : ''}
        </td>
        <td style="text-align: center; font-weight: 700; color: var(--gold); font-size: 14px; padding: 10px 6px;">${a.quantidade}</td>
        <td style="padding: 10px 6px; text-align: center;">
          <input type="number" min="0" class="form-input inv-found-qty" value="${a.quantidade}" style="width: 60px; text-align: center; padding: 6px 4px; font-size: 12.5px; background: var(--bg-input); border: 1px solid var(--border); border-radius: var(--r-sm); color: var(--text-1);" />
        </td>
        <td style="padding: 10px 8px;">
          <select class="form-select inv-state" style="padding: 6px 4px; font-size: 12.5px; width: 100%; background: var(--bg-input); border: 1px solid var(--border); border-radius: var(--r-sm);">
            <option value="Novo" ${f.estado==='Novo'?'selected':''}>Novo</option>
            <option value="Bom" ${f.estado==='Bom'?'selected':''}>Bom</option>
            <option value="Regular" ${f.estado==='Regular'?'selected':''}>Regular</option>
            <option value="Ruim" ${f.estado==='Ruim'?'selected':''}>Ruim</option>
          </select>
        </td>
        <td style="padding: 10px 8px;">
          <input type="text" class="form-input inv-item-obs" placeholder="Observações..." style="padding: 6px 8px; font-size: 12.5px; width: 100%; background: var(--bg-input); border: 1px solid var(--border); border-radius: var(--r-sm);" />
        </td>
      </tr>
    `;
  }).join('');

  openModal('modalRealizarInventario');
}

// Salva o inventário da mala processando as perdas, acréscimos e estados
async function saveInventarioMala() {
  const btn = document.getElementById('btnConfirmarInventario');
  const txt = document.getElementById('btnConfirmarInventarioTxt');
  const spin = document.getElementById('btnConfirmarInventarioSpin');

  if (btn) btn.disabled = true;
  if (txt) txt.style.display = 'none';
  if (spin) spin.style.display = 'inline-block';

  try {
    const rows = Array.from(document.querySelectorAll('#invModalTableBody tr'));
    const geralObs = document.getElementById('invGeralObs').value.trim();
    const detalhes = [];
    const userId = AppState.user?.id || null;

    // Processamento de cada linha do inventário
    for (const row of rows) {
      const atribId = row.getAttribute('data-atrib-id');
      const ferrId = row.getAttribute('data-ferramenta-id');
      const expectedQty = parseInt(row.getAttribute('data-expected-qty'));
      const foundInput = row.querySelector('.inv-found-qty');
      const foundQty = parseInt(foundInput.value);
      const stateSelect = row.querySelector('.inv-state');
      const newState = stateSelect.value;
      const obsInput = row.querySelector('.inv-item-obs');
      const itemObs = obsInput.value.trim();

      if (isNaN(foundQty) || foundQty < 0) {
        throw new Error(`Quantidade encontrada inválida para a ferramenta.`);
      }

      // Detalhes a salvar no registro do inventário
      const atrib = _currentAtribs.find(x => x.id === atribId);
      detalhes.push({
        ferramenta_id: ferrId,
        codigo: atrib?.ferramenta?.codigo || '',
        nome: atrib?.ferramenta?.nome || '',
        quantidade_esperada: expectedQty,
        quantidade_encontrada: foundQty,
        estado_esperado: atrib?.ferramenta?.estado || 'Novo',
        estado_encontrado: newState,
        observacao_auditoria: itemObs
      });

      const { data: ferr } = await db.from(TABLE.FERRAMENTAS).select('*').eq('id', ferrId).single();
      if (!ferr) throw new Error(`Ferramenta não encontrada no banco.`);

      // 1. Atualizar Estado se mudou
      if (newState !== ferr.estado) {
        await db.from(TABLE.FERRAMENTAS).update({ estado: newState }).eq('id', ferrId);
      }

      // 2. Atualizar Observações se inserido
      if (itemObs) {
        const currentObs = ferr.observacoes ? `${ferr.observacoes} | ` : '';
        await db.from(TABLE.FERRAMENTAS)
          .update({ observacoes: `${currentObs}Inventário: ${itemObs}`.substring(0, 500) })
          .eq('id', ferrId);
      }

      // 3. Atualizar Quantidades
      if (foundQty !== expectedQty) {
        const diff = foundQty - expectedQty;

        if (diff < 0) {
          // Déficit (Perda)
          const absDiff = Math.abs(diff);
          const newTotal = Math.max(0, ferr.quantidade_total - absDiff);
          const newDisponivel = Math.min(ferr.quantidade_disponivel, newTotal);

          await db.from(TABLE.FERRAMENTAS)
            .update({
              quantidade_total: newTotal,
              quantidade_disponivel: newDisponivel,
              status: newTotal === 0 ? 'perdida' : (newDisponivel === 0 ? 'em_uso' : ferr.status)
            })
            .eq('id', ferrId);

          if (foundQty === 0) {
            await db.from(TABLE.ATRIBUICOES).delete().eq('id', atribId);
          } else {
            await db.from(TABLE.ATRIBUICOES).update({ quantidade: foundQty }).eq('id', atribId);
          }

          // Loga como descarte (perda)
          await db.from(TABLE.MOVIMENTACOES).insert({
            tipo: 'descarte',
            ferramenta_id: ferrId,
            quantidade: absDiff,
            funcionario_id: _currentFuncId,
            responsavel_id: userId,
            observacoes: `Déficit de inventário. Obs: ${itemObs || 'Nenhuma'}`
          });

        } else {
          // Excesso (Achou a mais)
          const surplus = diff - ferr.quantidade_disponivel;
          let newTotal = ferr.quantidade_total;
          let newDisponivel = 0;

          if (surplus > 0) {
            newTotal = ferr.quantidade_total + surplus;
            newDisponivel = 0;
          } else {
            newDisponivel = ferr.quantidade_disponivel - diff;
          }

          await db.from(TABLE.FERRAMENTAS)
            .update({
              quantidade_total: newTotal,
              quantidade_disponivel: newDisponivel,
              status: newDisponivel === 0 ? 'em_uso' : ferr.status
            })
            .eq('id', ferrId);

          await db.from(TABLE.ATRIBUICOES).update({ quantidade: foundQty }).eq('id', atribId);

          // Loga como retirada (acréscimo no inventário da mala)
          await db.from(TABLE.MOVIMENTACOES).insert({
            tipo: 'retirada',
            ferramenta_id: ferrId,
            quantidade: diff,
            funcionario_id: _currentFuncId,
            responsavel_id: userId,
            observacoes: `Acréscimo de inventário. Obs: ${itemObs || 'Nenhuma'}`
          });
        }
      }
    }

    // 4. Grava na tabela inventarios
    const { error: invErr } = await db.from(TABLE.INVENTARIOS).insert({
      funcionario_id: _currentFuncId,
      responsavel_id: userId,
      detalhes: detalhes,
      observacoes: geralObs || null
    });

    if (invErr) throw invErr;

    showToast("Inventário finalizado e registrado com sucesso!", "success");
    closeModal('modalRealizarInventario');
    await showFuncionarioPage(_currentFuncId);

  } catch (err) {
    showToast("Erro ao registrar inventário: " + err.message, "error");
  } finally {
    if (btn) btn.disabled = false;
    if (txt) txt.style.display = 'inline-block';
    if (spin) spin.style.display = 'none';
  }
}

// Abre o relatório detalhado de um inventário passado
function openRelatorioInventario(invId) {
  _currentActiveInvId = invId;
  const inv = _currentInventarios.find(x => x.id === invId);
  if (!inv) {
    showToast("Relatório não encontrado na memória.", "error");
    return;
  }

  const funcName = _currentFunc ? _currentFunc.nome : 'Funcionário';
  document.getElementById('repModalTitle').textContent = `Relatório de Inventário — ${funcName}`;
  document.getElementById('repModalDate').textContent = `Realizado em: ${fmtDate(inv.data_inventario)}`;
  document.getElementById('repModalAuditor').textContent = `Auditor: ${inv.responsavel?.nome || 'Sistema / Geral'}`;
  document.getElementById('repModalObs').textContent = inv.observacoes || 'Sem observações gerais registradas.';

  const body = document.getElementById('repModalTableBody');
  if (body) {
    body.innerHTML = (inv.detalhes || []).map((item, idx) => {
      const diff = item.quantidade_encontrada - item.quantidade_esperada;
      let diffBadge = '';
      if (diff === 0) {
        diffBadge = `<span class="badge badge-success" style="font-weight: 700; border-radius: var(--r-sm); font-size: 11px;">OK</span>`;
      } else if (diff < 0) {
        diffBadge = `<span class="badge badge-danger" style="font-weight: 700; border-radius: var(--r-sm); font-size: 11px;">${diff} (Falta)</span>`;
      } else {
        diffBadge = `<span class="badge badge-gold" style="font-weight: 700; border-radius: var(--r-sm); font-size: 11px;">+${diff} (Sobra)</span>`;
      }

      return `
        <tr>
          <td style="text-align: center; padding: 10px 6px; font-weight: 500;">${idx + 1}</td>
          <td class="muted" style="padding: 10px 8px; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${item.codigo || ''}">${item.codigo || '—'}</td>
          <td style="padding: 10px 8px; font-weight: 600; font-size: 13px; white-space: normal; word-break: break-word;">${item.nome || '—'}</td>
          <td style="text-align: center; padding: 10px 8px; font-size: 13px;">${item.quantidade_esperada}</td>
          <td style="text-align: center; padding: 10px 8px; font-weight: 700; color: var(--gold); font-size: 13px;">${item.quantidade_encontrada}</td>
          <td style="text-align: center; padding: 10px 8px;">${diffBadge}</td>
          <td style="padding: 10px 8px;"><span class="badge badge-gold" style="font-size: 11.5px; border-radius: var(--r-sm);">${item.estado_encontrado || 'Novo'}</span></td>
          <td class="muted" style="padding: 10px 8px; font-size: 12px; white-space: normal; word-break: break-word;">${item.observacao_auditoria || '—'}</td>
        </tr>
      `;
    }).join('');
  }

  openModal('modalRelatorioInventario');
}

// Exporta o inventário ativo em formato Excel (.xlsx)
function exportCurrentRelatorioExcel() {
  if (!_currentActiveInvId) {
    showToast("Nenhum inventário ativo selecionado.", "warning");
    return;
  }

  const inv = _currentInventarios.find(x => x.id === _currentActiveInvId);
  if (!inv) return;
  const funcName = _currentFunc ? _currentFunc.nome : 'Funcionário';
  
  // Cria dados para a planilha
  const data = [
    ["RELATÓRIO DE INVENTÁRIO DA MALA DE FERRAMENTAS"],
    [`Funcionário: ${funcName}`],
    [`Auditor Responsável: ${inv.responsavel?.nome || 'Sistema / Geral'}`],
    [`Data da Auditoria: ${fmtDate(inv.data_inventario)}`],
    [`Observações Gerais: ${inv.observacoes || 'Nenhuma'}`],
    [],
    ["Seq", "Código", "Descrição da Ferramenta", "Qtd Esperada", "Qtd Encontrada", "Balanço", "Estado Encontrado", "Observação da Auditoria"]
  ];

  (inv.detalhes || []).forEach((item, idx) => {
    const diff = item.quantidade_encontrada - item.quantidade_esperada;
    data.push([
      idx + 1,
      item.codigo || '—',
      item.nome || '—',
      item.quantidade_esperada,
      item.quantidade_encontrada,
      diff === 0 ? "OK" : (diff > 0 ? `+${diff}` : `${diff}`),
      item.estado_encontrado || 'Novo',
      item.observacao_auditoria || '—'
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(data);
  
  // Ajusta larguras básicas de coluna
  ws['!cols'] = [
    { wch: 6 },  // Seq
    { wch: 15 }, // Código
    { wch: 35 }, // Nome
    { wch: 12 }, // Esperada
    { wch: 12 }, // Encontrada
    { wch: 12 }, // Balanço
    { wch: 15 }, // Estado
    { wch: 35 }  // Observações
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Relatorio Inventario");
  
  const cleanFuncName = funcName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, '_');
  const dateStr = new Date(inv.data_inventario).toISOString().slice(0, 10);
  const fileName = `inventario_${cleanFuncName}_${dateStr}.xlsx`;

  XLSX.writeFile(wb, fileName);
  showToast("Planilha Excel exportada!", "success");
}

// Aciona a impressão do navegador para gerar PDF
function printRelatorioPDF() {
  window.print();
}
