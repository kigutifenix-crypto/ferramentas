// ================================================================
//  MOVIMENTACOES.JS — Retiradas, devoluções, transferências
//  Controle de Ferramentas — Golden Fenix
// ================================================================

let _allMovimentacoes = [];

// ── Carrega movimentações ────────────────────────────────────────
async function loadMovimentacoes() {
  const tbody = document.getElementById('movimentacoesBody');
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:40px"><div class="spinner" style="margin:0 auto"></div></td></tr>`;

  // Popula filtro de funcionários
  await populateMovFuncFilter();

  const { data, error } = await db
    .from(TABLE.MOVIMENTACOES)
    .select(`
      *,
      ferramenta:ferramenta_id(nome, codigo),
      funcionario:funcionario_id(nome),
      responsavel:responsavel_id(nome)
    `)
    .order('data_movimentacao', { ascending: false })
    .limit(200);

  if (error) {
    tbody.innerHTML = `<tr><td colspan="7" style="color:var(--danger);padding:20px">${friendlyError(error)}</td></tr>`;
    return;
  }

  _allMovimentacoes = data || [];
  renderMovimentacoesTable(_allMovimentacoes);
}

function renderMovimentacoesTable(list) {
  const tbody = document.getElementById('movimentacoesBody');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7">
          <div class="empty-state">
            <div class="empty-icon">📋</div>
            <div class="empty-title">Nenhuma movimentação encontrada</div>
            <div class="empty-desc">Registre retiradas e devoluções para visualizar o histórico.</div>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = list.map(m => `
    <tr>
      <td class="muted" style="font-size:12.5px;white-space:nowrap">${fmtDate(m.data_movimentacao)}</td>
      <td>${tipoMovBadge(m.tipo)}</td>
      <td>
        <div style="font-weight:600">${m.ferramenta?.nome || '—'}</div>
        ${m.ferramenta?.codigo ? `<div style="font-size:12px;color:var(--text-3)">Cód: ${m.ferramenta.codigo}</div>` : ''}
      </td>
      <td>
        ${m.funcionario?.nome
          ? `<div class="flex items-center gap-8">
               <div class="user-avatar-sm" style="width:26px;height:26px;font-size:10px;background:linear-gradient(135deg,${avatarColor(m.funcionario.nome)},${avatarColor(m.funcionario.nome)}aa)">${initials(m.funcionario.nome)}</div>
               <span style="font-size:13.5px">${m.funcionario.nome}</span>
             </div>`
          : '<span class="muted">—</span>'}
      </td>
      <td>
        <span class="badge badge-gold">×${m.quantidade}</span>
      </td>
      <td class="muted text-sm">${m.responsavel?.nome || '—'}</td>
      <td class="muted text-sm">${m.observacoes || '—'}</td>
    </tr>
  `).join('');
}

// ── Filtros ──────────────────────────────────────────────────────
function filterMovimentacoes() {
  const tipo      = document.getElementById('movTipoFilter')?.value  || '';
  const funcId    = document.getElementById('movFuncFilter')?.value  || '';
  const dataInicio= document.getElementById('movDataInicio')?.value;
  const dataFim   = document.getElementById('movDataFim')?.value;

  const filtered = _allMovimentacoes.filter(m => {
    const matchTipo  = !tipo   || m.tipo === tipo;
    const matchFunc  = !funcId || m.funcionario_id === funcId;
    const matchInicio = !dataInicio || new Date(m.data_movimentacao) >= new Date(dataInicio);
    const matchFim    = !dataFim    || new Date(m.data_movimentacao) <= new Date(dataFim + 'T23:59:59');
    return matchTipo && matchFunc && matchInicio && matchFim;
  });

  renderMovimentacoesTable(filtered);
}

async function populateMovFuncFilter() {
  const sel = document.getElementById('movFuncFilter');
  if (!sel) return;
  const current = sel.value;
  const first = sel.options[0];
  sel.innerHTML = '';
  sel.appendChild(first);

  const { data } = await db.from(TABLE.FUNCIONARIOS).select('id,nome').order('nome');
  (data || []).forEach(f => {
    const opt = document.createElement('option');
    opt.value = f.id;
    opt.textContent = f.nome;
    sel.appendChild(opt);
  });
  sel.value = current;
}

// ── Modal de movimentação ────────────────────────────────────────
async function openMovimentacaoModal(funcId = null, tipo = null, ferrId = null) {
  // Popula selects
  await Promise.all([
    populateMovFerramentasSelect(),
    populateMovFuncionariosSelect(),
  ]);

  // Pre-selects
  if (tipo)   document.getElementById('movTipo').value       = tipo;
  if (funcId) document.getElementById('movFuncionario').value = funcId;
  if (funcId) document.getElementById('movDestino').value    = '';
  if (ferrId) document.getElementById('movFerramenta').value = ferrId;

  document.getElementById('movQtd').value = '1';
  document.getElementById('movObs').value = '';

  // Se veio do drawer de funcionário, fecha o drawer
  // (Mantemos o overlay aberto para não perder contexto)

  onMovTipoChange();
  openModal('modalMovimentacao');
}

async function populateMovFerramentasSelect() {
  const sel = document.getElementById('movFerramenta');
  if (!sel) return;
  const current = sel.value;
  sel.innerHTML = '<option value="">Selecione a ferramenta</option>';

  const { data } = await db
    .from(TABLE.FERRAMENTAS)
    .select('id, nome, codigo, quantidade_disponivel')
    .neq('status', 'descartada')
    .order('nome');

  (data || []).forEach(f => {
    const opt = document.createElement('option');
    opt.value = f.id;
    opt.textContent = `${f.nome}${f.codigo ? ` [${f.codigo}]` : ''} — ${f.quantidade_disponivel} disp.`;
    sel.appendChild(opt);
  });
  if (current) sel.value = current;
}

async function populateMovFuncionariosSelect() {
  const ids = ['movFuncionario', 'movDestino'];
  for (const id of ids) {
    const sel = document.getElementById(id);
    if (!sel) continue;
    const current = sel.value;
    sel.innerHTML = `<option value="">${id === 'movDestino' ? 'Selecione o destino' : 'Selecione o funcionário'}</option>`;

    const { data } = await db
      .from(TABLE.FUNCIONARIOS)
      .select('id, nome, cargo')
      .eq('ativo', true)
      .order('nome');

    (data || []).forEach(f => {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = `${f.nome}${f.cargo ? ` — ${f.cargo}` : ''}`;
      sel.appendChild(opt);
    });
    if (current) sel.value = current;
  }
}

function onMovTipoChange() {
  const tipo = document.getElementById('movTipo')?.value;
  const funcGrp = document.getElementById('movFuncGrp');
  const destGrp = document.getElementById('movDestGrp');
  const funcLabel = document.getElementById('movFuncLabel');

  if (!tipo) return;

  // Controla visibilidade de campos
  const semFunc = ['manutencao','retorno_manutencao','descarte'];
  if (funcGrp) funcGrp.style.display = semFunc.includes(tipo) ? 'none' : '';
  if (destGrp) destGrp.style.display = tipo === 'transferencia' ? '' : 'none';

  if (funcLabel) {
    const labels = {
      retirada:     'Funcionário que recebe',
      devolucao:    'Funcionário que devolve',
      transferencia:'Funcionário de origem',
    };
    funcLabel.textContent = labels[tipo] || 'Funcionário';
  }
}

// ── Salvar movimentação ──────────────────────────────────────────
async function saveMovimentacao() {
  const tipo      = document.getElementById('movTipo').value;
  const ferrId    = document.getElementById('movFerramenta').value;
  const funcId    = document.getElementById('movFuncionario').value;
  const destId    = document.getElementById('movDestino').value;
  const qtd       = parseInt(document.getElementById('movQtd').value) || 1;
  const obs       = document.getElementById('movObs').value.trim();

  if (!ferrId) { showToast('Selecione a ferramenta.', 'warning'); return; }
  if (!['manutencao','retorno_manutencao','descarte'].includes(tipo) && !funcId) {
    showToast('Selecione o funcionário.', 'warning'); return;
  }
  if (tipo === 'transferencia' && !destId) {
    showToast('Selecione o funcionário de destino.', 'warning'); return;
  }
  if (qtd < 1) { showToast('Quantidade deve ser ao menos 1.', 'warning'); return; }

  setBtnLoading('btnSaveMov','btnSaveMovTxt','btnSaveMovSpin', true);

  try {
    // Busca ferramenta atual
    const { data: ferr } = await db
      .from(TABLE.FERRAMENTAS)
      .select('quantidade_disponivel, quantidade_total')
      .eq('id', ferrId)
      .single();

    if (!ferr) throw new Error('Ferramenta não encontrada.');

    let newDisponivel = ferr.quantidade_disponivel;
    let newStatus = null;

    // Calcula novo estoque e atualiza atribuições
    switch (tipo) {
      case 'retirada': {
        if (qtd > ferr.quantidade_disponivel) throw new Error(`Apenas ${ferr.quantidade_disponivel} unidades disponíveis.`);
        newDisponivel -= qtd;
        // Upsert atribuição
        const { data: atribExist } = await db
          .from(TABLE.ATRIBUICOES)
          .select('id, quantidade')
          .eq('funcionario_id', funcId)
          .eq('ferramenta_id', ferrId)
          .single();

        if (atribExist) {
          await db.from(TABLE.ATRIBUICOES)
            .update({ quantidade: atribExist.quantidade + qtd })
            .eq('id', atribExist.id);
        } else {
          await db.from(TABLE.ATRIBUICOES)
            .insert({ funcionario_id: funcId, ferramenta_id: ferrId, quantidade: qtd });
        }
        if (newDisponivel === 0) newStatus = 'em_uso';
        break;
      }
      case 'devolucao': {
        // Verifica se o funcionário tem a ferramenta
        const { data: atrib } = await db
          .from(TABLE.ATRIBUICOES)
          .select('id, quantidade')
          .eq('funcionario_id', funcId)
          .eq('ferramenta_id', ferrId)
          .single();

        if (!atrib) throw new Error('Este funcionário não possui esta ferramenta.');
        if (qtd > atrib.quantidade) throw new Error(`Funcionário tem apenas ${atrib.quantidade} unidades.`);

        newDisponivel = Math.min(ferr.quantidade_disponivel + qtd, ferr.quantidade_total);

        if (atrib.quantidade - qtd === 0) {
          await db.from(TABLE.ATRIBUICOES).delete().eq('id', atrib.id);
        } else {
          await db.from(TABLE.ATRIBUICOES)
            .update({ quantidade: atrib.quantidade - qtd })
            .eq('id', atrib.id);
        }
        if (newDisponivel > 0) newStatus = 'disponivel';
        break;
      }
      case 'transferencia': {
        // Origem
        const { data: atribOrig } = await db
          .from(TABLE.ATRIBUICOES)
          .select('id, quantidade')
          .eq('funcionario_id', funcId)
          .eq('ferramenta_id', ferrId)
          .single();

        if (!atribOrig) throw new Error('Funcionário de origem não possui esta ferramenta.');
        if (qtd > atribOrig.quantidade) throw new Error(`Funcionário tem apenas ${atribOrig.quantidade} unidades.`);

        // Remove da origem
        if (atribOrig.quantidade - qtd === 0) {
          await db.from(TABLE.ATRIBUICOES).delete().eq('id', atribOrig.id);
        } else {
          await db.from(TABLE.ATRIBUICOES)
            .update({ quantidade: atribOrig.quantidade - qtd })
            .eq('id', atribOrig.id);
        }

        // Adiciona no destino
        const { data: atribDest } = await db
          .from(TABLE.ATRIBUICOES)
          .select('id, quantidade')
          .eq('funcionario_id', destId)
          .eq('ferramenta_id', ferrId)
          .single();

        if (atribDest) {
          await db.from(TABLE.ATRIBUICOES)
            .update({ quantidade: atribDest.quantidade + qtd })
            .eq('id', atribDest.id);
        } else {
          await db.from(TABLE.ATRIBUICOES)
            .insert({ funcionario_id: destId, ferramenta_id: ferrId, quantidade: qtd });
        }
        break;
      }
      case 'manutencao': {
        newStatus = 'manutencao';
        newDisponivel = Math.max(0, ferr.quantidade_disponivel - qtd);
        break;
      }
      case 'retorno_manutencao': {
        newStatus = ferr.quantidade_disponivel + qtd > 0 ? 'disponivel' : ferr.status;
        newDisponivel = Math.min(ferr.quantidade_disponivel + qtd, ferr.quantidade_total);
        break;
      }
      case 'descarte': {
        newStatus = 'descartada';
        newDisponivel = Math.max(0, ferr.quantidade_disponivel - qtd);
        break;
      }
    }

    // Atualiza quantidade disponível
    const updatePayload = { quantidade_disponivel: newDisponivel };
    if (newStatus) updatePayload.status = newStatus;
    await db.from(TABLE.FERRAMENTAS).update(updatePayload).eq('id', ferrId);

    // Registra movimentação
    const movPayload = {
      tipo, ferramenta_id: ferrId, quantidade: qtd,
      funcionario_id: funcId || null,
      funcionario_destino_id: destId || null,
      responsavel_id: AppState.user?.id || null,
      observacoes: obs || null,
    };
    const { error: movError } = await db.from(TABLE.MOVIMENTACOES).insert(movPayload);
    if (movError) throw new Error(friendlyError(movError));

    const tipoLabels = {
      retirada: 'Retirada', devolucao: 'Devolução', transferencia: 'Transferência',
      manutencao: 'Envio para manutenção', retorno_manutencao: 'Retorno de manutenção', descarte: 'Descarte',
    };
    showToast(`${tipoLabels[tipo] || tipo} registrada com sucesso!`, 'success');
    closeModal('modalMovimentacao');
    closeDrawer();

    // Recarrega dados relevantes
    const currentView = document.querySelector('.view.active')?.id;
    if (currentView === 'view-ferramentas')    await loadFerramentas();
    if (currentView === 'view-funcionarios')   await loadFuncionarios();
    if (currentView === 'view-movimentacoes')  await loadMovimentacoes();

  } catch (err) {
    showToast(err.message || friendlyError(err), 'error');
  }

  setBtnLoading('btnSaveMov','btnSaveMovTxt','btnSaveMovSpin', false);
}

// ── Export CSV ───────────────────────────────────────────────────
function exportMovCSV() {
  const list = _allMovimentacoes;
  if (list.length === 0) { showToast('Nenhum dado para exportar.', 'warning'); return; }

  const header = ['Data', 'Tipo', 'Ferramenta', 'Código', 'Funcionário', 'Quantidade', 'Registrado por', 'Observações'];
  const rows   = list.map(m => [
    fmtDate(m.data_movimentacao),
    m.tipo,
    m.ferramenta?.nome || '—',
    m.ferramenta?.codigo || '—',
    m.funcionario?.nome || '—',
    m.quantidade,
    m.responsavel?.nome || '—',
    m.observacoes || '',
  ]);

  const csv = [header, ...rows]
    .map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(';'))
    .join('\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `movimentacoes_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV exportado com sucesso!', 'success');
}
