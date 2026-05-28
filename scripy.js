// ── STATE ────────────────────────────────────────────────
let tasks         = JSON.parse(localStorage.getItem('tn_tasks') || '[]');
let activePrio    = 'low';
let activeFilter  = 'all';

// ── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Date chip
  document.getElementById('dateChip').textContent =
    new Date().toLocaleDateString('en-GB', {
      weekday: 'short', day: 'numeric', month: 'short'
    });

  // Default due date = today
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('dueDateInput').value = today;

  // Enter key
  document.getElementById('taskInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') addTask();
  });

  renderAll();
});

// ── PRIORITY ─────────────────────────────────────────────
function setPrio(p) {
  activePrio = p;
  document.querySelectorAll('.prio-btn').forEach(b => {
    b.classList.remove('active');
    if (b.dataset.p === p) b.classList.add('active');
  });
}

// ── ADD TASK ─────────────────────────────────────────────
function addTask() {
  const title = document.getElementById('taskInput').value.trim();
  if (!title) { showToast('⚠ Please enter a task title'); return; }

  tasks.push({
    id:       Date.now().toString(),
    title,
    subject:  document.getElementById('subjectInput').value,
    due:      document.getElementById('dueDateInput').value,
    priority: activePrio,
    status:   'todo',
    created:  Date.now()
  });

  document.getElementById('taskInput').value = '';
  save(); renderAll();
  showToast('✓ Task added!');
}

// ── DELETE ───────────────────────────────────────────────
function deleteTask(id) {
  if (!confirm('Delete this task?')) return;
  tasks = tasks.filter(t => t.id !== id);
  save(); renderAll();
  showToast('🗑 Task deleted');
}

// ── MOVE STATUS ──────────────────────────────────────────
function moveTask(id, status) {
  const t = tasks.find(t => t.id === id);
  if (t) { t.status = status; save(); renderAll(); }
}

// ── TOGGLE DONE ──────────────────────────────────────────
function toggleDone(id) {
  const t = tasks.find(t => t.id === id);
  if (!t) return;
  t.status = t.status === 'done' ? 'todo' : 'done';
  save(); renderAll();
}

// ── FILTER ───────────────────────────────────────────────
function setFilter(f, el) {
  activeFilter = f;
  document.querySelectorAll('.ftag').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  renderAll();
}

// ── RENDER ALL ───────────────────────────────────────────
function renderAll() {
  renderStats();
  renderTasks();
  renderSubjectBars();
}

// ── STATS ────────────────────────────────────────────────
function renderStats() {
  const total   = tasks.length;
  const done    = tasks.filter(t => t.status === 'done').length;
  const pending = total - done;
  const pct     = total === 0 ? 0 : Math.round((done / total) * 100);
  const circ    = 2 * Math.PI * 38; // circumference

  document.getElementById('ov-total').textContent   = total;
  document.getElementById('ov-pending').textContent = pending;
  document.getElementById('ov-done').textContent    = done;
  document.getElementById('ringPct').textContent    = pct + '%';
  document.getElementById('ringFill').setAttribute(
    'stroke-dasharray',
    `${(pct / 100) * circ} ${circ}`
  );
}

// ── SUBJECT BARS ─────────────────────────────────────────
function renderSubjectBars() {
  const counts = {};
  tasks.forEach(t => { counts[t.subject] = (counts[t.subject] || 0) + 1; });
  const max = Math.max(...Object.values(counts), 1);
  const el  = document.getElementById('subjectBars');

  if (Object.keys(counts).length === 0) {
    el.innerHTML = '<div style="font-size:0.72rem;color:var(--muted)">No tasks yet</div>';
    return;
  }

  el.innerHTML = Object.entries(counts)
    .sort((a,b) => b[1] - a[1])
    .map(([subj, count]) => `
      <div class="subj-row">
        <div class="subj-meta">
          <span>${subj}</span>
          <span>${count}</span>
        </div>
        <div class="subj-track">
          <div class="subj-bar" style="width:${(count/max)*100}%"></div>
        </div>
      </div>
    `).join('');
}

// ── RENDER TASKS ─────────────────────────────────────────
function renderTasks() {
  const search = (document.getElementById('searchInput')?.value || '').toLowerCase();
  const sort   = document.getElementById('sortSelect')?.value || 'newest';
  const prioOrder = { high: 0, mid: 1, low: 2 };

  let list = tasks.filter(t => {
    const matchFilter = activeFilter === 'all' || t.status === activeFilter;
    const matchSearch = t.title.toLowerCase().includes(search) ||
                        t.subject.toLowerCase().includes(search);
    return matchFilter && matchSearch;
  });

  // Sort
  list = [...list].sort((a, b) => {
    if (sort === 'newest')   return b.created - a.created;
    if (sort === 'oldest')   return a.created - b.created;
    if (sort === 'priority') return prioOrder[a.priority] - prioOrder[b.priority];
    if (sort === 'due')      return (a.due || '9999') > (b.due || '9999') ? 1 : -1;
    return 0;
  });

  const container = document.getElementById('taskList');
  const emptyMsg  = document.getElementById('emptyMsg');

  if (list.length === 0) {
    container.innerHTML = '';
    emptyMsg.style.display = 'block';
    return;
  }
  emptyMsg.style.display = 'none';

  container.innerHTML = list.map(t => cardHTML(t)).join('');
}

// ── CARD HTML ────────────────────────────────────────────
function cardHTML(t) {
  const today    = new Date().toISOString().split('T')[0];
  const isOverdue = t.due && t.due < today && t.status !== 'done';
  const dueLabel  = t.due
    ? `<span class="tag ${isOverdue ? 'tag-overdue' : 'tag-due'}">
         ${isOverdue ? '⚠ ' : '📅 '}${formatDate(t.due)}
       </span>`
    : '';

  const prioMap = { low:'tag-low', mid:'tag-mid', high:'tag-high' };
  const stMap   = { todo:'st-todo', doing:'st-doing', done:'st-done' };
  const stLabel = { todo:'To Do', doing:'In Progress', done:'Done' };

  let moveBtns = '';
  if (t.status === 'todo') {
    moveBtns = `<button class="ic-btn move-fwd" title="Start" onclick="moveTask('${t.id}','doing')">▶</button>`;
  } else if (t.status === 'doing') {
    moveBtns = `
      <button class="ic-btn move-fwd" title="Mark done" onclick="moveTask('${t.id}','done')" style="font-size:1rem">✓</button>
      <button class="ic-btn move-bwd" title="Back to To Do" onclick="moveTask('${t.id}','todo')">◀</button>`;
  } else {
    moveBtns = `<button class="ic-btn move-bwd" title="Reopen" onclick="moveTask('${t.id}','doing')">↩</button>`;
  }

  return `
    <div class="task-card prio-${t.priority} ${t.status === 'done' ? 'done-card' : ''}">
      <div class="task-check ${t.status === 'done' ? 'checked' : ''}"
           onclick="toggleDone('${t.id}')">
        ${t.status === 'done' ? '✓' : ''}
      </div>
      <div class="task-body">
        <div class="task-title-text">${escHtml(t.title)}</div>
        <div class="task-tags">
          <span class="tag tag-subj">${escHtml(t.subject)}</span>
          <span class="tag ${prioMap[t.priority]}">${t.priority}</span>
          ${dueLabel}
          <span class="task-status ${stMap[t.status]}">${stLabel[t.status]}</span>
        </div>
      </div>
      <div class="task-actions">
        ${moveBtns}
        <button class="ic-btn edit-btn" title="Edit" onclick="openEdit('${t.id}')">✏️</button>
        <button class="ic-btn del-btn"  title="Delete" onclick="deleteTask('${t.id}')">🗑</button>
      </div>
    </div>`;
}

// ── EDIT MODAL ───────────────────────────────────────────
function openEdit(id) {
  const t = tasks.find(t => t.id === id);
  if (!t) return;
  document.getElementById('editId').value       = id;
  document.getElementById('editTitle').value    = t.title;
  document.getElementById('editSubject').value  = t.subject;
  document.getElementById('editDue').value      = t.due || '';
  document.getElementById('modalOverlay').classList.add('open');
}
function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
}
function saveEdit() {
  const id    = document.getElementById('editId').value;
  const title = document.getElementById('editTitle').value.trim();
  if (!title) { showToast('⚠ Title cannot be empty'); return; }
  const t = tasks.find(t => t.id === id);
  if (t) {
    t.title   = title;
    t.subject = document.getElementById('editSubject').value;
    t.due     = document.getElementById('editDue').value;
  }
  save(); renderAll(); closeModal();
  showToast('✓ Task updated!');
}

// ── HELPERS ──────────────────────────────────────────────
function save() {
  localStorage.setItem('tn_tasks', JSON.stringify(tasks));
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2200);
}

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function formatDate(d) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${day} ${months[parseInt(m)-1]}`;
}