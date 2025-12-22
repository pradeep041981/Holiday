const $ = (sel) => document.querySelector(sel);
 
// Derive base URL from current location (handles context path)
const base = (() => {
  const { origin, pathname } = window.location;
  // strip trailing /index.html if any
  const path = pathname.replace(/index\.html$/i, '').replace(/\/$/, '');
  return `${origin}${path}`;
})();
 
const API = {
  mandatory: `${base}/api/holidays/mandatory`,
  floating: `${base}/api/holidays/floating`,
  month: (type, m) => `${base}/api/holidays/${type}/month/${m}`,
  search: (q) => `${base}/api/holidays/search/${encodeURIComponent(q)}`,
};
 
const state = {
  lastEndpoint: null,
  lastType: null, // 'mandatory', 'floating', 'month', 'search'
  lastParams: {}, // { page, month, keyword, etc. }
  page: 0,
  lastResults: [],
  pageSize: 10
};

function updatePaginationControls() {
  $('#pageIndicator').textContent = `Page ${state.page + 1}`;
  $('#btnPrevPage').disabled = state.page === 0;
  // Disable next if less than pageSize results (means last page)
  $('#btnNextPage').disabled = !state.lastResults || state.lastResults.length < state.pageSize;
}

function setLoading(loading, label = '') {
  const spinner = $('#spinner');
  const meta = $('#resultMeta');
  spinner.classList.toggle('hidden', !loading);
  meta.textContent = loading ? `Loading ${label}\u2026` : (state.lastEndpoint ? `${state.lastEndpoint}` : '');
  $('#paginationControls').style.opacity = loading ? 0.5 : 1;
}

function showError(err) {
  const el = $('#error');
  el.textContent = err?.message || String(err);
  el.classList.remove('hidden');
}

function clearError() {
  const el = $('#error');
  el.textContent = '';
  el.classList.add('hidden');
}

function render(rows) {
  state.lastResults = rows;
  const tbody = $('#resultsBody');
  tbody.innerHTML = '';

  if (!Array.isArray(rows) || rows.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'muted';
    td.textContent = 'No results';
    tr.appendChild(td);
    tbody.appendChild(tr);
    updatePaginationControls();
    return;
  }

  for (const h of rows) {
    const tr = document.createElement('tr');
    const tds = [
      h.name,
      (h.date ? h.date : ''),
      h.dayOfWeek,
      h.city,
      h.type
    ].map(v => {
      const td = document.createElement('td');
      td.textContent = v ?? '';
      return td;
    });
    tds.forEach(td => tr.appendChild(td));
    tbody.appendChild(tr);
  }
  updatePaginationControls();
}

async function fetchJson(url, label, type, params) {
  setLoading(true, label);
  clearError();
  try {
    const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    const data = await res.json();
    state.lastEndpoint = `${url}`;
    state.lastType = type;
    state.lastParams = params || {};
    render(data);
  } catch (e) {
    showError(e);
  } finally {
    setLoading(false);
  }
}

function loadMandatory(page = 0) {
  state.page = page;
  fetchJson(`${API.mandatory}?page=${page}`, 'mandatory holidays', 'mandatory', { page });
}
function loadFloating(page = 0) {
  state.page = page;
  fetchJson(`${API.floating}?page=${page}`, 'floating holidays', 'floating', { page });
}
function loadByMonth(type, m, page = 0) {
  state.page = page;
  fetchJson(`${API.month(type, m)}?page=${page}`, `${type} month ${m}`, 'month', { type, month: m, page });
}
function loadSearch(q, page = 0) {
  state.page = page;
  fetchJson(`${API.search(q)}?page=${page}`, `search "${q}"`, 'search', { keyword: q, page });
}

function handlePrevPage() {
  if (state.page === 0) return;
  const newPage = state.page - 1;
  switch (state.lastType) {
    case 'mandatory': loadMandatory(newPage); break;
    case 'floating': loadFloating(newPage); break;
    case 'month': loadByMonth(state.lastParams.type, state.lastParams.month, newPage); break;
    case 'search': loadSearch(state.lastParams.keyword, newPage); break;
  }
}
function handleNextPage() {
  if (!state.lastResults || state.lastResults.length < state.pageSize) return;
  const newPage = state.page + 1;
  switch (state.lastType) {
    case 'mandatory': loadMandatory(newPage); break;
    case 'floating': loadFloating(newPage); break;
    case 'month': loadByMonth(state.lastParams.type, state.lastParams.month, newPage); break;
    case 'search': loadSearch(state.lastParams.keyword, newPage); break;
  }
}

function init() {
  $('#btnMandatory').addEventListener('click', () => loadMandatory(0));
  $('#btnFloating').addEventListener('click', () => loadFloating(0));
  $('#btnByMonth').addEventListener('click', () => {
    const m = $('#monthSelect').value;
    const t = $('#monthType').value;
    if (!m) return showError(new Error('Please choose a month'));
    loadByMonth(t, m, 0);
  });
  $('#btnSearch').addEventListener('click', () => {
    const q = $('#searchKeyword').value.trim();
    if (!q) return showError(new Error('Enter a keyword to search'));
    loadSearch(q, 0);
  });
  $('#btnPrevPage').addEventListener('click', handlePrevPage);
  $('#btnNextPage').addEventListener('click', handleNextPage);
  updatePaginationControls();
}

document.addEventListener('DOMContentLoaded', init);