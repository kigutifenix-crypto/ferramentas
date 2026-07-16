// ================================================================
//  DASHBOARD.JS — Dashboard com KPIs, gráficos e alertas
//  Controle de Ferramentas — Golden Fenix
// ================================================================

let dashChartCategoria = null;
let dashChartStatus    = null;

async function loadDashboard() {
  const container = document.getElementById('dashboardContent');
  if (!container) return;
  container.innerHTML = `<div class="loading-overlay"><div class="spinner"></div> Carregando dados…</div>`;

  try {
    // Carrega dados em paralelo
    const [
      ferrRes,
      atribRes,
      movRes,
      funcRes,
    ] = await Promise.all([
      db.from(TABLE.FERRAMENTAS).select('*'),
      db.from(TABLE.ATRIBUICOES).select('quantidade'),
      db.from(TABLE.MOVIMENTACOES)
        .select(`*, ferramenta:ferramenta_id(nome), funcionario:funcionario_id(nome)`)
        .order('data_movimentacao', { ascending: false })
        .limit(8),
      db.from(TABLE.FUNCIONARIOS).select('*').eq('ativo', true),
    ]);

    const ferramentas   = ferrRes.data || [];
    const atribuicoes   = atribRes.data || [];
    const movimentacoes = movRes.data || [];
    const funcionarios  = funcRes.data || [];

    // KPIs
    const total      = ferramentas.filter(f => f.status !== 'descartada').length;
    const disponivel = ferramentas.filter(f => f.status === 'disponivel').length;
    const emUso      = atribuicoes.reduce((sum, a) => sum + (a.quantidade || 0), 0);
    const manut      = ferramentas.filter(f => f.status === 'manutencao').length;
    const perdidas   = ferramentas.filter(f => f.status === 'perdida').length;
    const patrimonio = ferramentas.reduce((sum, f) => sum + ((f.quantidade_total || 0) * (f.valor_unitario || 0)), 0);

    // Categorias para gráfico
    const catMap = {};
    ferramentas.forEach(f => {
      const nome = f.categoria_id || 'Sem categoria';
      catMap[nome] = (catMap[nome] || 0) + f.quantidade_total;
    });

    // Carrega nomes de categorias
    const catNomes = {};
    AppState.categorias.forEach(c => { catNomes[c.id] = `${c.icone} ${c.nome}`; });

    // Monta HTML
    container.innerHTML = `
      <!-- KPIs -->
      <div class="kpi-grid">
        ${kpiCard('Total Ferramentas', total, '#F59E0B','245,158,11',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>`,
          `navigateToFerramentas('')`)}
        ${kpiCard('Disponíveis', disponivel, '#10B981','16,185,129',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
          `navigateToFerramentas('disponivel')`)}
        ${kpiCard('Em Uso', emUso, '#3B82F6','59,130,246',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>`,
          `navigateToFerramentas('em_uso')`)}
        ${kpiCard('Em Manutenção', manut, '#8B5CF6','139,92,246',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>`,
          `navigateToFerramentas('manutencao')`)}
        ${kpiCard('Funcionários Ativos', funcionarios.length, '#EC4899','236,72,153',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
          `navigateToFuncionarios('true')`)}
        ${kpiCard('Perdidas', perdidas, '#EF4444','239,68,68',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
          `navigateToFerramentas('perdida')`)}
        ${kpiCard('Patrimônio Total', fmtCurrency(patrimonio), '#F59E0B','245,158,11',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>`,
          `navigateToFerramentas('')`, true)}
      </div>

      <!-- Charts + Top Funcionários -->
      <div class="chart-grid">
        <!-- Status chart -->
        <div class="chart-card">
          <div class="chart-title">
            <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
            Status do Estoque
          </div>
          <div style="position:relative;max-height:220px">
            <canvas id="chartStatus"></canvas>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
            ${statusPill('Disponível', disponivel, '#10B981', 'disponivel')}
            ${statusPill('Em Uso', emUso, '#F59E0B', 'em_uso')}
            ${statusPill('Manutenção', manut, '#8B5CF6', 'manutencao')}
            ${statusPill('Perdidas', perdidas, '#EF4444', 'perdida')}
          </div>
        </div>

        <!-- Top funcionários -->
        <div class="chart-card">
          <div class="chart-title">
            <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
            Funcionários com Mais Ferramentas
          </div>
          <div id="topFuncionarios">
            <div class="loading-overlay" style="min-height:100px"><div class="spinner"></div></div>
          </div>
        </div>
      </div>

      <!-- Movimentações recentes (Full Width) -->
      <div class="card" style="margin-bottom:28px">
        <div class="chart-title" style="justify-content:space-between">
          Movimentações Recentes
          <button class="btn btn-ghost btn-xs" onclick="showView('movimentacoes')">Ver todas</button>
        </div>
        ${movimentacoes.length === 0
          ? `<div class="empty-state" style="padding:30px 0"><div class="empty-icon">📋</div><div class="empty-title">Sem movimentações</div></div>`
          : `<div style="display:flex;flex-direction:column;gap:10px">
            ${movimentacoes.map(m => {
              const toolClick = m.ferramenta?.nome ? `onclick="event.stopPropagation(); navigateToFerramentas('', '${m.ferramenta.nome.replace(/'/g, "\\'")}')" style="cursor:pointer;text-decoration:underline;" title="Ver ferramenta"` : '';
              const funcClick = m.funcionario?.id ? `onclick="event.stopPropagation(); openFuncionarioDetails('${m.funcionario.id}')" style="cursor:pointer;text-decoration:underline;" title="Ver mala do funcionário"` : '';
              return `
                <div onclick="showView('movimentacoes')" class="flex items-center gap-10 list-row-hover" style="padding:10px 0;border-bottom:1px solid var(--border);cursor:pointer;" title="Ver todas as movimentações">
                  ${tipoMovBadge(m.tipo)}
                  <div style="flex:1;min-width:0">
                    <div ${toolClick} style="font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:inline-block;max-width:100%;">${m.ferramenta?.nome || '—'}</div>
                    <div ${funcClick} style="font-size:12px;color:var(--text-3);">${m.funcionario?.nome || '—'}</div>
                  </div>
                  <div style="font-size:12px;color:var(--text-3);flex-shrink:0">${fmtDateShort(m.data_movimentacao)}</div>
                </div>
              `;
            }).join('')}
          </div>`
        }
      </div>
    `;

    // Renderiza gráfico de status (doughnut)
    renderStatusChart(disponivel, emUso, manut, perdidas);

    // Carrega top funcionários
    loadTopFuncionarios();

  } catch (err) {
    container.innerHTML = `
      <div class="alert alert-danger">
        <span class="alert-icon">⚠️</span>
        Erro ao carregar dashboard: ${friendlyError(err)}
      </div>
    `;
    console.error(err);
  }
}

function kpiCard(label, value, color, rgb, iconSvg, onClickStr = '', noCounting = false) {
  return `
    <div class="kpi-card" style="--kpi-color:${color};--kpi-rgb:${rgb}; cursor: pointer;" ${onClickStr ? `onclick="${onClickStr}"` : ''}>
      <div class="kpi-icon">${iconSvg}</div>
      <div class="kpi-value" data-target="${noCounting ? '' : value}">${value}</div>
      <div class="kpi-label">${label}</div>
    </div>
  `;
}

function statusPill(label, count, color, statusValue = '') {
  const clickAttr = statusValue ? `onclick="navigateToFerramentas('${statusValue}')" style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-2);cursor:pointer;" class="status-pill-hover"` : `style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-2);"`;
  return `<div ${clickAttr}>
    <div style="width:8px;height:8px;border-radius:50%;background:${color};flex-shrink:0"></div>
    ${label}: <strong style="color:var(--text-1)">${count}</strong>
  </div>`;
}

function renderStatusChart(disponivel, emUso, manut, perdidas) {
  const canvas = document.getElementById('chartStatus');
  if (!canvas) return;

  if (dashChartStatus) { dashChartStatus.destroy(); dashChartStatus = null; }

  const total = disponivel + emUso + manut + perdidas || 1;

  dashChartStatus = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: ['Disponível', 'Em Uso', 'Manutenção', 'Perdidas'],
      datasets: [{
        data: [disponivel, emUso, manut, perdidas],
        backgroundColor: ['#10B981','#F59E0B','#8B5CF6','#EF4444'],
        borderColor: 'transparent',
        borderWidth: 0,
        hoverOffset: 6,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '68%',
      onClick: (event, activeElements) => {
        if (activeElements && activeElements.length > 0) {
          const index = activeElements[0].index;
          const statusMap = ['disponivel', 'em_uso', 'manutencao', 'perdida'];
          const status = statusMap[index];
          if (status) {
            navigateToFerramentas(status);
          }
        }
      },
      onHover: (event, activeElements) => {
        event.native.target.style.cursor = activeElements.length ? 'pointer' : 'default';
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.raw} (${Math.round(ctx.raw / total * 100)}%)`
          }
        }
      }
    }
  });
}

async function loadTopFuncionarios() {
  const container = document.getElementById('topFuncionarios');
  if (!container) return;

  const { data } = await db
    .from(TABLE.ATRIBUICOES)
    .select(`quantidade, funcionario:funcionario_id(id, nome, cargo)`);

  if (!data || data.length === 0) {
    container.innerHTML = `<div class="empty-state" style="padding:30px 0"><div class="empty-icon">👷</div><div class="empty-title">Sem atribuições ainda</div></div>`;
    return;
  }

  // Agrupa por funcionário
  const map = {};
  data.forEach(a => {
    if (!a.funcionario) return;
    const id = a.funcionario.id;
    if (!map[id]) map[id] = { ...a.funcionario, total: 0 };
    map[id].total += a.quantidade;
  });

  const sorted = Object.values(map).sort((a, b) => b.total - a.total).slice(0, 5);
  const maxTotal = sorted[0]?.total || 1;

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px">
      ${sorted.map((f, i) => `
        <div onclick="openFuncionarioDetails('${f.id}')" class="list-row-hover" style="cursor:pointer; padding:6px; border-radius:var(--r-md); transition: background var(--t-fast);" title="Ver mala de ${f.nome}">
          <div class="flex items-center justify-between mb-1">
            <div class="flex items-center gap-8">
              <span style="font-size:12px;font-weight:700;color:var(--text-3);width:18px">#${i+1}</span>
              <div class="user-avatar-sm" style="width:28px;height:28px;font-size:11px;background:linear-gradient(135deg,${avatarColor(f.nome)},${avatarColor(f.nome)}aa)">${initials(f.nome)}</div>
              <span style="font-size:13.5px;font-weight:600">${f.nome}</span>
            </div>
            <span class="badge badge-gold">${f.total} ferr.</span>
          </div>
          <div class="progress-bar-wrap">
            <div class="progress-bar-fill" style="width:${Math.round(f.total / maxTotal * 100)}%"></div>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

// ── Funções de Roteamento com Filtros ───────────────────────────
function navigateToFerramentas(status = '', search = '') {
  const statusFilter = document.getElementById('ferrStatusFilter');
  if (statusFilter) statusFilter.value = status;
  const searchInput = document.getElementById('ferrSearch');
  if (searchInput) searchInput.value = search;
  const catFilter = document.getElementById('ferrCatFilter');
  if (catFilter) catFilter.value = '';

  showView('ferramentas');
}

function navigateToFuncionarios(status = '') {
  const statusFilter = document.getElementById('funcStatusFilter');
  if (statusFilter) statusFilter.value = status;
  const searchInput = document.getElementById('funcSearch');
  if (searchInput) searchInput.value = '';
  const setorFilter = document.getElementById('funcSetorFilter');
  if (setorFilter) setorFilter.value = '';

  showView('funcionarios');
}

