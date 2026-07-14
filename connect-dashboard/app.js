const qs = sel => document.querySelector(sel);
const projectsEl = qs('#projects');

const SUPABASE_URL = 'https://YOUR_PROJECT.supabase.co';
const SUPABASE_KEY = 'YOUR_ANON_KEY';
const SUPABASE_TABLE = 'projects';
const supabaseClient = (SUPABASE_URL.includes('YOUR_PROJECT') || SUPABASE_KEY.includes('YOUR_ANON_KEY'))
  ? null
  : supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let projects = [];

const ICONS = {
  edit: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z" fill="currentColor"/><path d="M20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" fill="currentColor"/></svg>`,
  trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9 3v1H4v2h16V4h-5V3H9z" fill="currentColor"/><path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13H6z" fill="currentColor"/></svg>`
};

function localStorageLoad() {
  projects = JSON.parse(localStorage.getItem('ct_projects') || '[]');
}

function localStorageSave() {
  localStorage.setItem('ct_projects', JSON.stringify(projects));
}

function normalizeRow(row) {
  return {
    id: row.id,
    name: row.name,
    responsavel: row.responsavel,
    criticidade: row.criticidade,
    startDate: row.startDate,
    endDate: row.endDate,
    comments: row.comments || [],
    status: row.status || 'Ativo',
    created: row.created,
    updated: row.updated,
    blocked: row.blocked || false
  };
}

async function loadProjects() {
  if (!supabaseClient) {
    localStorageLoad();
    return;
  }

  const { data, error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .select('*')
    .order('created', { ascending: false });

  if (error) {
    console.error('Supabase load error:', error.message || error);
    localStorageLoad();
    return;
  }

  projects = (data || []).map(normalizeRow);
  localStorageSave();
}

async function persistProject(project) {
  if (!supabaseClient) return;

  const row = {
    id: project.id,
    name: project.name,
    responsavel: project.responsavel,
    criticidade: project.criticidade,
    startDate: project.startDate,
    endDate: project.endDate,
    comments: project.comments || [],
    status: project.status,
    created: project.created,
    updated: project.updated,
    blocked: project.blocked || false
  };

  const { error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .upsert(row, { onConflict: 'id' });

  if (error) {
    console.error('Supabase save error:', error.message || error);
  }
}

async function deleteProjectDB(id) {
  if (!supabaseClient) return;

  const { error } = await supabaseClient
    .from(SUPABASE_TABLE)
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Supabase delete error:', error.message || error);
  }
}

function save() {
  localStorageSave();
  render();
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function renderStats() {
  const total = projects.filter(p => p.status !== 'Concluído').length;
  const high = projects.filter(p => p.criticidade === 'Alta' && p.status !== 'Concluído').length;
  const done = projects.filter(p => p.status === 'Concluído').length;
  const blocked = projects.filter(p => p.impedimento || p.blocked || p.hasImpediment || p.impedimentos).length;
  qs('#totalProjects').textContent = total;
  qs('#highCrit').textContent = high;
  qs('#blockedCount').textContent = blocked;
  qs('#doneCount').textContent = done;
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString();
}

function render() {
  const query = qs('#search').value.toLowerCase();
  const activeFilter = document.querySelector('.chip.active')?.dataset.filter || 'all';
  const filtered = projects.filter(p => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'Concluído') return p.status === 'Concluído';
    return p.criticidade === activeFilter;
  }).filter(p => p.name.toLowerCase().includes(query));

  projectsEl.innerHTML = '';

  filtered.forEach(p => {
    const card = document.createElement('div');
    card.className = 'card';
    const done = p.status === 'Concluído';

    if (p._editing) {
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div style="flex:1;margin-right:8px"><input class="edit-name" value="${p.name}" /></div>
          <div class="badge ${p.criticidade}">${p.criticidade}</div>
        </div>
        <div class="meta">Responsável: <input class="edit-resp" value="${p.responsavel || ''}" /></div>
        <div class="meta">Data de início: <input class="edit-start" type="date" value="${p.startDate ? new Date(p.startDate).toISOString().slice(0, 10) : ''}" /></div>
        <div class="meta">Data de fim: <input class="edit-end" type="date" value="${p.endDate ? new Date(p.endDate).toISOString().slice(0, 10) : ''}" /></div>
        <div class="meta">Impedimento: <label class="switch"><input type="checkbox" class="edit-blocked" ${p.blocked ? 'checked' : ''} /><span class="slider"></span></label></div>
        <div style="margin-top:8px;display:flex;gap:8px;align-items:center">
          <select class="edit-crit">
            <option ${p.criticidade === 'Baixa' ? 'selected' : ''}>Baixa</option>
            <option ${p.criticidade === 'Média' ? 'selected' : ''}>Média</option>
            <option ${p.criticidade === 'Alta' ? 'selected' : ''}>Alta</option>
          </select>
          <div style="margin-left:auto;display:flex;gap:8px">
            <button class="btn ghost" data-id="${p.id}" data-action="save">Salvar</button>
            <button class="btn ghost" data-id="${p.id}" data-action="cancel">Cancelar</button>
          </div>
        </div>
        <div class="card-error"></div>`;
    } else {
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <h3>${p.name}</h3>
          <div style="display:flex;gap:8px;align-items:center">
            <div class="badge ${p.criticidade}">${p.criticidade}</div>
            ${p.blocked ? '<div class="badge Impedimento">Impedimento</div>' : ''}
          </div>
        </div>
        <div class="meta">Responsável: <strong>${p.responsavel || 'Não definido'}</strong></div>
        <div class="meta">Data de início: <strong>${formatDate(p.startDate)}</strong></div>
        <div class="meta">Data de fim: <strong>${formatDate(p.endDate)}</strong></div>
        <div class="small">Última interação: ${new Date(p.updated || p.created).toLocaleString()}</div>
        <div class="comments">
          <div class="comments-list">
            ${p.comments && p.comments.length ? p.comments.map(c => {
              const author = c.author || p.responsavel || 'Usuário';
              const initials = author.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase();
              return `<div class="comment-item"><div class="comment-left"><div class="avatar">${initials}</div></div><div class="comment-body"><div class="c-author">${author}</div><div class="c-text">${c.text}</div><div class="c-time small">${new Date(c.created).toLocaleString()}</div></div><div class="comment-actions"><button class="btn ghost icon-btn" data-id="${p.id}" data-comment-id="${c.id}" data-action="deleteComment">${ICONS.trash}</button></div></div>`;
            }).join('') : '<div class="small">Sem comentários</div>'}
          </div>
          <div style="margin-top:8px;display:flex;gap:8px;align-items:center">
            <input class="new-comment" placeholder="Adicionar comentário" />
            <button class="btn ghost" data-id="${p.id}" data-action="addComment">Adicionar</button>
          </div>
        </div>
        <div class="actions">
          <button class="btn ghost" data-id="${p.id}" data-action="toggle">${done ? 'Reabrir' : 'Concluir'}</button>
          <button class="btn ghost icon-btn" data-id="${p.id}" data-action="edit">${ICONS.edit}</button>
          <button class="btn ghost icon-btn" data-id="${p.id}" data-action="delete">${ICONS.trash}</button>
        </div>`;
    }

    if (done) card.style.opacity = 0.6;
    projectsEl.appendChild(card);
  });

  renderStats();
}

function createProjectObj(name, responsavel, criticidade, startDate, endDate) {
  return {
    id: uid(),
    name,
    responsavel,
    criticidade,
    startDate,
    endDate,
    comments: [],
    status: 'Ativo',
    created: Date.now(),
    updated: Date.now(),
    blocked: false
  };
}

const formErrorEl = qs('#formError');

function showFormError(message) {
  formErrorEl.textContent = message;
  formErrorEl.classList.add('show');
  qs('#projName').classList.add('input-error');
}

function hideFormError() {
  formErrorEl.textContent = '';
  formErrorEl.classList.remove('show');
  qs('#projName').classList.remove('input-error');
}

function showCardError(card, message) {
  const errorEl = card.querySelector('.card-error');
  if (!errorEl) return;
  errorEl.textContent = message;
  errorEl.classList.add('show');
  const input = card.querySelector('.edit-name');
  if (input) input.classList.add('input-error');
}

function hideCardError(card) {
  const errorEl = card.querySelector('.card-error');
  if (!errorEl) return;
  errorEl.textContent = '';
  errorEl.classList.remove('show');
  const input = card.querySelector('.edit-name');
  if (input) input.classList.remove('input-error');
}

async function addProject() {
  hideFormError();
  const name = qs('#projName').value.trim();
  if (!name) return showFormError('Nome do projeto é obrigatório. Preencha para continuar.');
  const responsavel = qs('#projResp').value.trim();
  const criticidade = qs('#projCrit').value;
  const startDate = qs('#projStart').value ? new Date(qs('#projStart').value).toISOString() : null;
  const endDate = qs('#projEnd').value ? new Date(qs('#projEnd').value).toISOString() : null;

  const project = createProjectObj(name, responsavel, criticidade, startDate, endDate);
  projects.unshift(project);
  save();
  await persistProject(project);

  qs('#projName').value = '';
  qs('#projResp').value = '';
  qs('#projStart').value = '';
  qs('#projEnd').value = '';
}

qs('#addBtn').addEventListener('click', async () => {
  await addProject();
});

projectsEl.addEventListener('click', async e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;

  if (action === 'delete') {
    projects = projects.filter(p => p.id !== id);
    save();
    await deleteProjectDB(id);
    return;
  }

  if (action === 'toggle') {
    projects = projects.map(p => p.id === id ? { ...p, status: p.status === 'Concluído' ? 'Ativo' : 'Concluído', updated: Date.now() } : p);
    save();
    const project = projects.find(p => p.id === id);
    if (project) await persistProject(project);
    return;
  }

  if (action === 'edit') {
    projects = projects.map(p => p.id === id ? { ...p, _editing: true } : { ...p, _editing: false });
    render();
    return;
  }

  if (action === 'cancel') {
    projects = projects.map(p => {
      const copy = { ...p };
      delete copy._editing;
      return copy;
    });
    render();
    return;
  }

  if (action === 'save') {
    const card = btn.closest('.card');
    const name = card.querySelector('.edit-name').value.trim();
    const responsavel = card.querySelector('.edit-resp').value.trim();
    const criticidade = card.querySelector('.edit-crit').value;
    const startDate = card.querySelector('.edit-start').value ? new Date(card.querySelector('.edit-start').value).toISOString() : null;
    const endDate = card.querySelector('.edit-end').value ? new Date(card.querySelector('.edit-end').value).toISOString() : null;
    const blockedFlag = card.querySelector('.edit-blocked')?.checked || false;

    hideCardError(card);
    if (!name) return showCardError(card, 'Nome do projeto é obrigatório. Preencha para continuar.');

    projects = projects.map(p => p.id === id ? { ...p, name, responsavel, criticidade, startDate, endDate, blocked: blockedFlag, updated: Date.now() } : p);
    projects = projects.map(p => {
      const copy = { ...p };
      delete copy._editing;
      return copy;
    });
    save();
    const project = projects.find(p => p.id === id);
    if (project) await persistProject(project);
    return;
  }

  if (action === 'addComment') {
    const card = btn.closest('.card');
    const input = card.querySelector('.new-comment');
    const text = input.value.trim();
    if (!text) return;

    projects = projects.map(p => p.id === id ? { ...p, comments: [...(p.comments || []), { id: uid(), text, created: Date.now(), author: p.responsavel || 'Você' }], updated: Date.now() } : p);
    save();
    const project = projects.find(p => p.id === id);
    if (project) await persistProject(project);
    return;
  }

  if (action === 'deleteComment') {
    const commentId = btn.dataset.commentId;
    if (!commentId) return;

    projects = projects.map(p => p.id === id ? { ...p, comments: (p.comments || []).filter(c => c.id !== commentId), updated: Date.now() } : p);
    save();
    const project = projects.find(p => p.id === id);
    if (project) await persistProject(project);
  }
});

qs('#search').addEventListener('input', render);

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(item => item.classList.remove('active'));
    chip.classList.add('active');
    render();
  });
});

const userBadge = qs('.user-badge');
const userMenu = qs('.user-menu');

userBadge.addEventListener('click', event => {
  event.stopPropagation();
  userMenu.classList.toggle('show');
  userMenu.setAttribute('aria-hidden', userMenu.classList.contains('show') ? 'false' : 'true');
});

document.addEventListener('click', event => {
  if (!userBadge.contains(event.target)) {
    userMenu.classList.remove('show');
    userMenu.setAttribute('aria-hidden', 'true');
  }
});

userMenu.addEventListener('click', async event => {
  const action = event.target.dataset.action;
  if (!action) return;

  if (action === 'new-user') {
    window.location.href = 'register.html';
    return;
  }

  if (action === 'users') {
    window.location.href = 'usuarios.html';
    return;
  }

  if (action === 'gannt') {
    window.location.href = 'gannt.html';
    return;
  }

  if (action === 'logout') {
    window.location.href = 'tela_login.html';
    return;
  }

  userMenu.classList.remove('show');
  userMenu.setAttribute('aria-hidden', 'true');
});

loadProjects().then(render).catch(err => {
  console.error(err);
  localStorageLoad();
  render();
});