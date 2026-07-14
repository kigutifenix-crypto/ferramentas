// ================================================================
//  FERRAMENTAS.JS — Inventário de ferramentas e peças
//  Controle de Ferramentas — Golden Fenix
// ================================================================

let _allFerramentas = [];

// ── Carrega ferramentas ──────────────────────────────────────────
async function loadFerramentas() {
  const tbody = document.getElementById('ferramentasBody');
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:40px"><div class="spinner" style="margin:0 auto"></div></td></tr>`;

  const { data, error } = await db
    .from(TABLE.FERRAMENTAS)
    .select(`*, categoria:categoria_id(nome, icone, cor)`)
    .neq('status', 'descartada')
    .order('nome');

  if (error) {
    tbody.innerHTML = `<tr><td colspan="8" style="color:var(--danger);padding:20px">${friendlyError(error)}</td></tr>`;
    return;
  }

  _allFerramentas = data || [];
  AppState.ferramentas = _allFerramentas;
  renderFerramentasTable(_allFerramentas);
}

function renderFerramentasTable(list) {
  const tbody = document.getElementById('ferramentasBody');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8">
          <div class="empty-state">
            <div class="empty-icon">🔧</div>
            <div class="empty-title">Nenhuma ferramenta encontrada</div>
            <div class="empty-desc">Adicione ferramentas ao inventário para começar o controle.</div>
            <button class="btn btn-primary" style="margin-top:16px" onclick="openFerramentaModal()">
              + Nova Ferramenta
            </button>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = list.map(f => {
    const catLabel = f.categoria
      ? `<span style="display:inline-flex;align-items:center;gap:5px;font-size:12.5px;color:var(--text-2)">${f.categoria.icone || '🔧'} ${f.categoria.nome}</span>`
      : `<span class="text-muted text-xs">—</span>`;

    const disponPercent = f.quantidade_total > 0
      ? Math.round(f.quantidade_disponivel / f.quantidade_total * 100)
      : 0;

    const estoqueOk = f.quantidade_disponivel > f.estoque_minimo;
    const estoqueAlert = f.quantidade_disponivel <= f.estoque_minimo && f.quantidade_disponivel > 0;
    const estoqueCrit  = f.quantidade_disponivel === 0;

    const qtdColor = estoqueCrit ? 'var(--danger)' : estoqueAlert ? 'var(--warning)' : 'var(--success)';

    return `
      <tr>
        <td>
          <div style="font-weight:600;font-size:14px">${f.nome}</div>
          ${f.marca ? `<div style="font-size:12px;color:var(--text-3)">${f.marca}${f.modelo ? ` · ${f.modelo}` : ''}</div>` : ''}
          ${f.localizacao ? `<div style="font-size:11px;color:var(--text-3)">📍 ${f.localizacao}</div>` : ''}
        </td>
        <td>${catLabel}</td>
        <td class="muted">${f.codigo || '—'}</td>
        <td>
          <div style="font-size:18px;font-weight:800;color:${qtdColor};line-height:1">${f.quantidade_disponivel}</div>
          <div style="font-size:11px;color:var(--text-3);margin-top:2px">Mín: ${f.estoque_minimo}</div>
          <div class="progress-bar-wrap" style="margin-top:5px;width:80px">
            <div class="progress-bar-fill ${estoqueCrit ? 'danger' : estoqueAlert ? '' : 'success'}"
              style="width:${disponPercent}%"></div>
          </div>
        </td>
        <td>
          <div style="font-size:16px;font-weight:700">${f.quantidade_total}</div>
        </td>
        <td>${statusBadge(f.status)}</td>
        <td>${f.valor_unitario ? fmtCurrency(f.valor_unitario) : '<span class="muted">—</span>'}</td>
        <td>
          <div class="table-actions">
            <button class="btn-icon" title="Registrar movimentação" onclick="openMovimentacaoModal(null,null,'${f.id}')">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>
            </button>
            <button class="btn-icon" title="Editar" onclick="openFerramentaModal('${f.id}')">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="btn-icon" title="Excluir" style="color:var(--danger)" onclick="deleteFerramenta('${f.id}','${f.nome.replace(/'/g,"\\'")}')">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ── Filtros ──────────────────────────────────────────────────────
function filterFerramentas() {
  const search = (document.getElementById('ferrSearch')?.value || '').toLowerCase();
  const cat    = document.getElementById('ferrCatFilter')?.value || '';
  const status = document.getElementById('ferrStatusFilter')?.value || '';

  const filtered = _allFerramentas.filter(f => {
    const matchSearch = !search ||
      f.nome.toLowerCase().includes(search) ||
      (f.codigo || '').toLowerCase().includes(search) ||
      (f.marca || '').toLowerCase().includes(search) ||
      (f.categoria?.nome || '').toLowerCase().includes(search);
    const matchCat    = !cat    || f.categoria_id === cat;
    const matchStatus = !status || f.status === status;
    return matchSearch && matchCat && matchStatus;
  });

  renderFerramentasTable(filtered);
}

// ── Modal CRUD ───────────────────────────────────────────────────
function openFerramentaModal(id = null) {
  document.getElementById('ferrId').value = id || '';
  document.getElementById('modalFerrTitle').textContent = id ? 'Editar Ferramenta' : 'Nova Ferramenta';

  // Limpa campos
  ['ferrNome','ferrCodigo','ferrMarca','ferrModelo','ferrPotencia','ferrCapacidade','ferrCor','ferrQtTotal','ferrQtMin',
   'ferrValor','ferrLocal','ferrDesc'].forEach(fId => {
    const el = document.getElementById(fId);
    if (el) el.value = fId === 'ferrQtTotal' || fId === 'ferrQtMin' ? '1' : '';
  });
  document.getElementById('ferrCat').value    = '';
  document.getElementById('ferrStatus').value = 'disponivel';
  document.getElementById('ferrEstado').value = 'Novo';

  if (id) {
    const f = _allFerramentas.find(x => x.id === id);
    if (f) {
      document.getElementById('ferrNome').value      = f.nome || '';
      document.getElementById('ferrCodigo').value    = f.codigo || '';
      document.getElementById('ferrMarca').value     = f.marca || '';
      document.getElementById('ferrModelo').value    = f.modelo || '';
      document.getElementById('ferrPotencia').value  = f.potencia || '';
      document.getElementById('ferrCapacidade').value = f.capacidade || '';
      document.getElementById('ferrCor').value       = f.cor || '';
      document.getElementById('ferrQtTotal').value   = f.quantidade_total ?? 1;
      document.getElementById('ferrQtMin').value     = f.estoque_minimo ?? 1;
      document.getElementById('ferrValor').value     = f.valor_unitario || '';
      document.getElementById('ferrLocal').value     = f.localizacao || '';
      document.getElementById('ferrDesc').value      = f.descricao || '';
      document.getElementById('ferrCat').value       = f.categoria_id || '';
      document.getElementById('ferrStatus').value    = f.status || 'disponivel';
      document.getElementById('ferrEstado').value    = f.estado || 'Novo';
    }
  }

  openModal('modalFerramenta');
}

async function saveFerramenta() {
  const id       = document.getElementById('ferrId').value;
  const nome     = document.getElementById('ferrNome').value.trim();
  const catId    = document.getElementById('ferrCat').value || null;
  const codigo   = document.getElementById('ferrCodigo').value.trim() || null;
  const marca    = document.getElementById('ferrMarca').value.trim() || null;
  const modelo   = document.getElementById('ferrModelo').value.trim() || null;
  const potencia = document.getElementById('ferrPotencia').value.trim() || null;
  const capacidade = document.getElementById('ferrCapacidade').value.trim() || null;
  const cor      = document.getElementById('ferrCor').value.trim() || null;
  const estado   = document.getElementById('ferrEstado').value;
  const qtTotal  = parseInt(document.getElementById('ferrQtTotal').value) || 0;
  const qtMin    = parseInt(document.getElementById('ferrQtMin').value) || 1;
  const valor    = parseFloat(document.getElementById('ferrValor').value) || null;
  const local    = document.getElementById('ferrLocal').value.trim() || null;
  const desc     = document.getElementById('ferrDesc').value.trim() || null;
  const status   = document.getElementById('ferrStatus').value;

  if (!nome) { showToast('Informe o nome da ferramenta.', 'warning'); return; }
  if (qtTotal < 0) { showToast('Quantidade total não pode ser negativa.', 'warning'); return; }

  setBtnLoading('btnSaveFerramentas','btnSaveFerrTxt','btnSaveFerrSpin', true);

  const payload = {
    nome, categoria_id: catId, codigo, marca, modelo, potencia, capacidade, cor, estado,
    quantidade_total: qtTotal,
    estoque_minimo: qtMin,
    valor_unitario: valor, localizacao: local, descricao: desc, status,
  };

  // Se novo, quantidade_disponivel = quantidade_total
  if (!id) payload.quantidade_disponivel = qtTotal;

  let error;
  if (id) {
    ({ error } = await db.from(TABLE.FERRAMENTAS).update(payload).eq('id', id));
  } else {
    ({ error } = await db.from(TABLE.FERRAMENTAS).insert(payload));
  }

  setBtnLoading('btnSaveFerramentas','btnSaveFerrTxt','btnSaveFerrSpin', false);

  if (error) { showToast(friendlyError(error), 'error'); return; }

  showToast(`Ferramenta ${id ? 'atualizada' : 'adicionada'} com sucesso!`, 'success');
  closeModal('modalFerramenta');
  await loadFerramentas();
}

async function deleteFerramenta(id, nome) {
  confirmAction(
    `Excluir "${nome}" do inventário? O histórico de movimentações deste item será preservado.`,
    async () => {
      // Remove atribuições ativas deste item
      await db.from(TABLE.ATRIBUICOES).delete().eq('ferramenta_id', id);
      
      // Realiza soft delete (descartada) para preservar FKs em movimentações antigas
      const { error } = await db
        .from(TABLE.FERRAMENTAS)
        .update({
          status: 'descartada',
          quantidade_total: 0,
          quantidade_disponivel: 0
        })
        .eq('id', id);

      if (error) { showToast(friendlyError(error), 'error'); return; }
      showToast('Ferramenta removida do catálogo.', 'success');
      await loadFerramentas();
    }
  );
}

// ── Lista de Compras (estoque baixo) ────────────────────────────
async function loadCompras() {
  const container = document.getElementById('comprasContent');
  if (!container) return;
  container.innerHTML = `<div class="loading-overlay"><div class="spinner"></div> Carregando alertas…</div>`;

  const { data, error } = await db
    .from('v_alertas_estoque')
    .select('*')
    .order('quantidade_necessaria', { ascending: false });

  if (error) {
    container.innerHTML = `<div class="alert alert-danger">Erro: ${friendlyError(error)}</div>`;
    return;
  }

  const alertas = data || [];

  // Atualiza badge
  const badgeEl = document.getElementById('badgeCompras');
  if (badgeEl) {
    badgeEl.textContent = alertas.length;
    badgeEl.style.display = alertas.length > 0 ? 'block' : 'none';
  }

  if (alertas.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">✅</div>
        <div class="empty-title">Estoque em dia!</div>
        <div class="empty-desc">Todos os itens estão acima do estoque mínimo. Nenhuma compra necessária.</div>
      </div>`;
    return;
  }

  const totalPrecisa = alertas.reduce((sum, a) => sum + (a.quantidade_necessaria > 0 ? a.quantidade_necessaria : 0), 0);

  container.innerHTML = `
    <div class="alert alert-warning mb-4" style="margin-bottom:20px">
      <span class="alert-icon">⚠️</span>
      <div>
        <strong>${alertas.length} ${alertas.length === 1 ? 'item precisa' : 'itens precisam'} ser repostos</strong> —
        Total de <strong>${totalPrecisa} unidades</strong> a comprar.
      </div>
    </div>

    <div id="listaComprasImprimivel">
      <div class="flex items-center justify-between mb-4">
        <div class="section-title">Lista de Compras</div>
        <div style="font-size:12px;color:var(--text-3)">Gerada em ${new Date().toLocaleDateString('pt-BR')}</div>
      </div>

      ${alertas.map(a => `
        <div class="alert-item">
          <div class="alert-item-icon">${a.categoria_icone || '📦'}</div>
          <div class="alert-item-info">
            <div class="alert-item-name">${a.nome}</div>
            <div class="alert-item-meta">
              ${a.categoria || '—'} ${a.codigo ? `· Cód: ${a.codigo}` : ''}
            </div>
            <div style="margin-top:6px">
              <div class="progress-bar-wrap" style="width:160px">
                <div class="progress-bar-fill danger"
                  style="width:${Math.round(a.quantidade_disponivel / a.estoque_minimo * 100)}%"></div>
              </div>
              <div style="font-size:11px;color:var(--text-3);margin-top:3px">
                ${a.quantidade_disponivel} de ${a.estoque_minimo} mínimo
              </div>
            </div>
          </div>
          <div class="alert-item-qty">
            <div class="alert-qty-label">Comprar</div>
            <div class="alert-qty-value">+${Math.max(0, a.quantidade_necessaria)}</div>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function printCompras() {
  window.print();
}
