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
      alertRes,
      movRes,
      funcRes,
    ] = await Promise.all([
      db.from(TABLE.FERRAMENTAS).select('*'),
      db.from(TABLE.ATRIBUICOES).select('quantidade'),
      db.from('v_alertas_estoque').select('*').limit(5),
      db.from(TABLE.MOVIMENTACOES)
        .select(`*, ferramenta:ferramenta_id(nome), funcionario:funcionario_id(nome)`)
        .order('data_movimentacao', { ascending: false })
        .limit(8),
      db.from(TABLE.FUNCIONARIOS).select('*').eq('ativo', true),
    ]);

    const ferramentas   = ferrRes.data || [];
    const atribuicoes   = atribRes.data || [];
    const alertas       = alertRes.data || [];
    const movimentacoes = movRes.data || [];
    const funcionarios  = funcRes.data || [];

    // KPIs
    const total      = ferramentas.filter(f => f.status !== 'descartada').length;
    const disponivel = ferramentas.filter(f => f.status === 'disponivel').length;
    const emUso      = atribuicoes.reduce((sum, a) => sum + (a.quantidade || 0), 0);
    const manut      = ferramentas.filter(f => f.status === 'manutencao').length;
    const perdidas   = ferramentas.filter(f => f.status === 'perdida').length;
    const patrimonio = ferramentas.reduce((sum, f) => sum + ((f.quantidade_total || 0) * (f.valor_unitario || 0)), 0);

    // Atualiza badge de compras no nav
    const badgeEl = document.getElementById('badgeCompras');
    if (badgeEl) {
      if (alertas.length > 0) {
        badgeEl.textContent = alertas.length;
        badgeEl.style.display = 'block';
      } else {
        badgeEl.style.display = 'none';
      }
    }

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
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>`)}
        ${kpiCard('Disponíveis', disponivel, '#10B981','16,185,129',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`)}
        ${kpiCard('Em Uso', emUso, '#3B82F6','59,130,246',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>`)}
        ${kpiCard('Em Manutenção', manut, '#8B5CF6','139,92,246',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>`)}
        ${kpiCard('Funcionários Ativos', funcionarios.length, '#EC4899','236,72,153',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`)}
        ${kpiCard('Perdidas', perdidas, '#EF4444','239,68,68',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`)}
        ${kpiCard('Alertas Estoque', alertas.length, alertas.length > 0 ? '#EF4444' : '#10B981', alertas.length > 0 ? '239,68,68' : '16,185,129',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>`)}
        ${kpiCard('Patrimônio Total', fmtCurrency(patrimonio), '#F59E0B','245,158,11',
          `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>`, true)}
      </div>

      <!-- Charts + Alertas -->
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
            ${statusPill('Disponível', disponivel, '#10B981')}
            ${statusPill('Em Uso', emUso, '#F59E0B')}
            ${statusPill('Manutenção', manut, '#8B5CF6')}
            ${statusPill('Perdidas', perdidas, '#EF4444')}
          </div>
        </div>

        <!-- Alertas de estoque -->
        <div class="chart-card">
          <div class="chart-title" style="justify-content:space-between">
            <span>
              <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" style="display:inline;margin-right:6px"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              Alertas de Estoque
            </span>
            <button class="btn btn-ghost btn-xs" onclick="showView('compras')">Ver todos</button>
          </div>
          ${alertas.length === 0
            ? `<div class="empty-state" style="padding:30px 0"><div class="empty-icon">✅</div><div class="empty-title">Tudo em ordem!</div><div class="empty-desc">Nenhum item abaixo do estoque mínimo.</div></div>`
            : alertas.map(a => `
              <div class="alert-item">
                <div class="alert-item-icon">${a.categoria_icone || '📦'}</div>
                <div class="alert-item-info">
                  <div class="alert-item-name">${a.nome}</div>
                  <div class="alert-item-meta">${a.categoria || '—'} · Mín: ${a.estoque_minimo}</div>
                </div>
                <div class="alert-item-qty">
                  <div class="alert-qty-label">Disponível</div>
                  <div class="alert-qty-value">${a.quantidade_disponivel}</div>
                </div>
              </div>
            `).join('')
          }
        </div>
      </div>

      <!-- Movimentações recentes + Funcionários com mais ferramentas -->
      <div class="chart-grid">
        <!-- Movimentações recentes -->
        <div class="chart-card">
          <div class="chart-title" style="justify-content:space-between">
            Movimentações Recentes
            <button class="btn btn-ghost btn-xs" onclick="showView('movimentacoes')">Ver todas</button>
          </div>
          ${movimentacoes.length === 0
            ? `<div class="empty-state" style="padding:30px 0"><div class="empty-icon">📋</div><div class="empty-title">Sem movimentações</div></div>`
            : `<div style="display:flex;flex-direction:column;gap:10px">
              ${movimentacoes.map(m => `
                <div class="flex items-center gap-10" style="padding:10px 0;border-bottom:1px solid var(--border)">
                  ${tipoMovBadge(m.tipo)}
                  <div style="flex:1;min-width:0">
                    <div style="font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${m.ferramenta?.nome || '—'}</div>
                    <div style="font-size:12px;color:var(--text-3)">${m.funcionario?.nome || '—'}</div>
                  </div>
                  <div style="font-size:12px;color:var(--text-3);flex-shrink:0">${fmtDateShort(m.data_movimentacao)}</div>
                </div>
              `).join('')}
            </div>`
          }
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

function kpiCard(label, value, color, rgb, iconSvg, noCounting = false) {
  return `
    <div class="kpi-card" style="--kpi-color:${color};--kpi-rgb:${rgb}">
      <div class="kpi-icon">${iconSvg}</div>
      <div class="kpi-value" data-target="${noCounting ? '' : value}">${value}</div>
      <div class="kpi-label">${label}</div>
    </div>
  `;
}

function statusPill(label, count, color) {
  return `<div style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-2)">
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
        <div>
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
