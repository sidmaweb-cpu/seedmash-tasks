/* ============================================================
   views.js — рендер всех разделов приложения
   Каждая view-функция получает контейнер el и заполняет его,
   затем навешивает обработчики событий.
   ============================================================ */

const Views = {};

/* ============================================================
   Общие компоненты
   ============================================================ */

/** Карточка задачи (список / доска) */
function taskCard(task, opts) {
  opts = opts || {};
  const project = Store.getProject(task.projectId);
  const assignee = Store.getUser(task.assigneeId);
  const overdue = Store.isOverdue(task);
  const soon = Store.dueSoon(task);
  const me = Store.currentUser();

  const canMove = Store.canMoveTask(task, me);
  const statusOptions = STATUS_LIST.map((s) =>
    '<option value="' + s.id + '"' + (s.id === task.status ? ' selected' : '') + '>' +
    UI.esc(s.label) + '</option>'
  ).join('');

  return '' +
  '<article class="task-card' + (overdue ? ' card-overdue' : '') + '"' +
    ' data-task-id="' + task.id + '"' +
    (canMove ? ' draggable="true"' : '') + '>' +
    '<div class="task-card-top">' +
      '<a class="task-key" href="#/task/' + task.id + '">' + UI.esc(task.id) + '</a>' +
      UI.priorityBadge(task.priority) +
    '</div>' +
    '<a class="task-title" href="#/task/' + task.id + '">' + UI.esc(task.title) + '</a>' +
    (opts.showProject && project
      ? '<a class="task-project" href="#/project/' + project.id + '">' + UI.esc(project.name) + '</a>'
      : '') +
    '<div class="task-card-meta">' +
      UI.statusBadge(task.status) +
      '<span class="due ' + (overdue ? 'due-overdue' : (soon ? 'due-soon' : '')) + '" ' +
        'title="Дедлайн">' + (overdue ? '⚠ ' : '📅 ') + UI.fmtDateSafe(task.dueDate) + '</span>' +
    '</div>' +
    '<div class="task-card-bottom">' +
      '<span class="assignee">' + UI.avatar(assignee, 22) +
        '<span class="assignee-name">' + UI.esc(Store.fullName(assignee)) + '</span></span>' +
      '<span class="task-badges">' +
        UI.countBadge('💬', task.comments.length) +
        UI.countBadge('📎', task.attachments.length) +
      '</span>' +
    '</div>' +
    (canMove
      ? '<div class="card-status-select"><label>Статус:' +
          '<select data-status-select="' + task.id + '">' + statusOptions + '</select>' +
        '</label></div>'
      : '') +
  '</article>';
}

/* Небольшая обёртка: безопасное форматирование даты в карточке */
UI.fmtDateSafe = function (d) { return d ? fmtDate(d) : 'без срока'; };
UI.fmtDateTime = function (iso) { return fmtDateTime(iso); };

/** Колонка Kanban-доски */
function kanbanColumn(status, tasks) {
  return '' +
  '<div class="kanban-col" data-col="' + status.id + '">' +
    '<div class="kanban-col-head">' +
      '<span class="pill pill-status-' + status.id + '">' + UI.esc(status.label) + '</span>' +
      '<span class="kanban-count">' + tasks.length + '</span>' +
    '</div>' +
    '<div class="kanban-col-body" data-dropzone="' + status.id + '">' +
      (tasks.length
        ? tasks.map((t) => taskCard(t)).join('')
        : '<div class="kanban-empty">Перетащите задачу сюда</div>') +
    '</div>' +
  '</div>';
}

/** Полная Kanban-доска из массива задач */
function kanbanBoard(tasks) {
  return '<div class="kanban">' + STATUS_LIST.map((st) =>
    kanbanColumn(st, tasks.filter((t) => t.status === st.id))
  ).join('') + '</div>';
}

/** Навешка перетаскивания и смены статуса на доске */
function bindBoard(el, rerender) {
  // Перетаскивание мышью (десктоп)
  let draggedId = null;
  el.querySelectorAll('.task-card[draggable="true"]').forEach((card) => {
    card.addEventListener('dragstart', (e) => {
      draggedId = card.getAttribute('data-task-id');
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', draggedId); } catch (err) {}
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      el.querySelectorAll('.kanban-col').forEach((c) => c.classList.remove('drop-hover'));
    });
  });

  el.querySelectorAll('.kanban-col-body').forEach((zone) => {
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.closest('.kanban-col').classList.add('drop-hover');
    });
    zone.addEventListener('dragleave', () => {
      zone.closest('.kanban-col').classList.remove('drop-hover');
    });
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.closest('.kanban-col').classList.remove('drop-hover');
      const id = draggedId || e.dataTransfer.getData('text/plain');
      const status = zone.getAttribute('data-dropzone');
      if (!id) return;
      const task = Store.getTask(id);
      if (!task || task.status === status) return;
      if (!Store.canMoveTask(task)) { UI.toast('Нет прав для изменения статуса', 'error'); return; }
      Store.moveTask(id, status);
      UI.toast('Задача переведена в «' + statusLabel(status) + '»');
      rerender();
    });
  });

  // Смена статуса селектом (удобно на смартфоне)
  el.querySelectorAll('[data-status-select]').forEach((sel) => {
    sel.addEventListener('click', (e) => e.stopPropagation());
    sel.addEventListener('change', () => {
      const id = sel.getAttribute('data-status-select');
      const task = Store.getTask(id);
      if (!task || task.status === sel.value) return;
      if (!Store.canMoveTask(task)) { UI.toast('Нет прав для изменения статуса', 'error'); return; }
      Store.moveTask(id, sel.value);
      UI.toast('Статус изменён на «' + statusLabel(sel.value) + '»');
      rerender();
    });
  });

  // Клик по карточке → открыть задачу
  el.querySelectorAll('.task-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a') || e.target.closest('select') || e.target.closest('button')) return;
      location.hash = '#/task/' + card.getAttribute('data-task-id');
    });
  });
}

/** Счётчик-плашка для главной */
function statCard(value, label, mod, icon) {
  return '<div class="stat-card ' + (mod || '') + '">' +
    '<div class="stat-value">' + value + '</div>' +
    '<div class="stat-label">' + UI.esc(label) + '</div>' +
    '<div class="stat-icon">' + icon + '</div>' +
  '</div>';
}

/** Строка задачи для списков (таблица → карточки на мобильном) */
function taskRow(task) {
  const project = Store.getProject(task.projectId);
  const assignee = Store.getUser(task.assigneeId);
  const reporter = Store.getUser(task.reporterId);
  const overdue = Store.isOverdue(task);
  return '' +
  '<a class="task-row' + (overdue ? ' card-overdue' : '') + '" href="#/task/' + task.id + '">' +
    '<span class="tr-key">' + UI.esc(task.id) + '</span>' +
    '<span class="tr-title">' + UI.esc(task.title) +
      (overdue ? ' <span class="overdue-tag">просрочена</span>' : '') + '</span>' +
    '<span class="tr-project">' + UI.esc(project ? project.name : '—') + '</span>' +
    '<span class="tr-status">' + UI.statusBadge(task.status) + '</span>' +
    '<span class="tr-priority">' + UI.priorityBadge(task.priority) + '</span>' +
    '<span class="tr-due ' + (overdue ? 'due-overdue' : '') + '">' + UI.fmtDateSafe(task.dueDate) + '</span>' +
    '<span class="tr-assignee">' + UI.avatar(assignee, 22) + ' ' + UI.esc(Store.fullName(assignee)) + '</span>' +
    '<span class="tr-reporter">' + UI.esc(Store.fullName(reporter)) + '</span>' +
  '</a>';
}

function taskListHeader() {
  return '<div class="task-row task-row-head">' +
    '<span class="tr-key">Ключ</span><span class="tr-title">Название</span>' +
    '<span class="tr-project">Проект</span><span class="tr-status">Статус</span>' +
    '<span class="tr-priority">Приоритет</span><span class="tr-due">Срок</span>' +
    '<span class="tr-assignee">Исполнитель</span><span class="tr-reporter">Постановщик</span>' +
  '</div>';
}

/* ============================================================
   Главная страница
   ============================================================ */

Views.home = function (el) {
  const me = Store.currentUser();
  const my = Store.myTasks(me.id);
  const active = my.filter((t) => t.status !== 'done');
  const overdue = my.filter((t) => Store.isOverdue(t));

  // Неделя: до воскресенья включительно
  const now = new Date();
  const endOfWeek = addDaysStr(todayStr(), 7 - now.getDay());
  const week = my.filter((t) =>
    t.status !== 'done' && t.dueDate && t.dueDate >= todayStr() && t.dueDate <= endOfWeek
  );

  const upcoming = active
    .filter((t) => t.dueDate)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))
    .slice(0, 6);

  // Последние обновления по моим проектам
  const myProjectIds = Store.projects()
    .filter((p) => Store.isMember(p, me))
    .map((p) => p.id);
  const updates = [];
  Store.tasks().forEach((t) => {
    if (!myProjectIds.includes(t.projectId)) return;
    t.history.forEach((h) => updates.push({ h, task: t }));
  });
  updates.sort((a, b) => (a.h.at < b.h.at ? 1 : -1));

  const myProjects = Store.projects().filter((p) => Store.isMember(p, me) && p.status !== 'archived');

  const isLead = me.role === 'admin' || me.role === 'manager';

  /* Сводка по задачам команды (для руководителя) */
  let teamSummary = '';
  if (isLead) {
    const leadProjects = Store.projects().filter(
      (p) => me.role === 'admin' || p.managerId === me.id
    );
    const ids = leadProjects.map((p) => p.id);
    const teamTasks = Store.tasks().filter((t) => ids.includes(t.projectId));
    const counts = STATUS_LIST.map((s) => ({
      s, n: teamTasks.filter((t) => t.status === s.id).length,
    }));
    const total = teamTasks.length || 1;

    const leadMemberIds = [];
    leadProjects.forEach((p) => p.memberIds.forEach((id) => {
      if (!leadMemberIds.includes(id)) leadMemberIds.push(id);
    }));
    const load = leadMemberIds
      .map((id) => {
        const u = Store.getUser(id);
        if (!u) return null;
        const act = Store.tasks().filter((t) => t.assigneeId === id && t.status !== 'done').length;
        return { u, act };
      })
      .filter(Boolean)
      .sort((a, b) => b.act - a.act)
      .slice(0, 6);

    teamSummary =
    '<section class="card">' +
      '<div class="section-head"><h2>Сводка по задачам команды</h2>' +
        '<span class="muted">Проекты: ' + leadProjects.length + '</span></div>' +
      '<div class="status-bars">' +
        counts.map((c) =>
          '<div class="status-bar-row">' +
            '<span class="sbr-label">' + UI.esc(c.s.label) + '</span>' +
            '<div class="sbr-track"><div class="sbr-fill pill-status-' + c.s.id + '" ' +
              'style="width:' + Math.round((c.n / total) * 100) + '%"></div></div>' +
            '<span class="sbr-num">' + c.n + '</span>' +
          '</div>'
        ).join('') +
      '</div>' +
      '<h3 class="subhead">Загрузка сотрудников</h3>' +
      '<div class="load-list">' +
        load.map((x) =>
          '<div class="load-row" data-user-card="' + x.u.id + '">' +
            UI.avatar(x.u, 30) +
            '<span class="load-name">' + UI.esc(Store.fullName(x.u)) + '</span>' +
            '<span class="load-act">' + x.act + ' активных</span>' +
            loadBar(x.act) +
          '</div>'
        ).join('') +
      '</div>' +
    '</section>';
  }

  el.innerHTML =
  '<div class="page-head">' +
    '<div><h1>Привет, ' + UI.esc(me.firstName) + ' 👋</h1>' +
    '<p class="muted">' + UI.fmtDateSafe(todayStr()) + ' · ' + UI.esc(roleLabel(me.role)) + '</p></div>' +
    '<button class="btn btn-primary" data-action="new-task">＋ Создать задачу</button>' +
  '</div>' +

  '<div class="stats-grid">' +
    statCard(active.length, 'Активных задач', '', '🚀') +
    statCard(overdue.length, 'Просроченных', overdue.length ? 'stat-danger' : '', '⚠️') +
    statCard(week.length, 'Завершить на этой неделе', '', '📅') +
    statCard(myProjects.length, 'Мои проекты', '', '📁') +
  '</div>' +

  '<div class="home-grid">' +
    '<section class="card">' +
      '<div class="section-head"><h2>Ближайшие дедлайны</h2>' +
        '<a href="#/tasks" class="link">Все задачи →</a></div>' +
      (upcoming.length
        ? '<div class="deadline-list">' + upcoming.map((t) => {
            const over = Store.isOverdue(t);
            return '<a class="deadline-item' + (over ? ' card-overdue' : '') + '" href="#/task/' + t.id + '">' +
              '<span class="dl-date ' + (over ? 'due-overdue' : '') + '">' + UI.fmtDateSafe(t.dueDate) + '</span>' +
              '<span class="dl-body"><span class="dl-title">' + UI.esc(t.title) + '</span>' +
              '<span class="dl-project">' + UI.esc((Store.getProject(t.projectId) || {}).name || '') + '</span></span>' +
              UI.priorityBadge(t.priority) +
            '</a>';
          }).join('') + '</div>'
        : UI.empty('Ближайших дедлайнов нет', '🎉')) +
    '</section>' +

    '<section class="card">' +
      '<div class="section-head"><h2>Последние обновления</h2></div>' +
      (updates.length
        ? '<div class="updates-list">' + updates.slice(0, 8).map((u) => {
            const author = Store.getUser(u.h.by);
            return '<a class="update-item" href="#/task/' + u.task.id + '">' +
              UI.avatar(author, 26) +
              '<span class="up-body"><strong>' + UI.esc(Store.fullName(author)) + '</strong> ' +
              UI.esc(u.h.text) + ' <span class="up-task">' + UI.esc(u.task.title) + '</span></span>' +
              '<span class="up-time">' + UI.esc(timeAgo(u.h.at)) + '</span>' +
            '</a>';
          }).join('') + '</div>'
        : UI.empty('Пока нет обновлений')) +
    '</section>' +
  '</div>' +

  (teamSummary ? teamSummary : '') +

  '<section class="card">' +
    '<div class="section-head"><h2>Мои проекты</h2>' +
      '<a href="#/projects" class="link">Все проекты →</a></div>' +
    (myProjects.length
      ? '<div class="projects-grid">' + myProjects.map(projectCard).join('') + '</div>'
      : UI.empty('Вы ещё не добавлены в проекты', '📁')) +
  '</section>';

  // Обработчики
  const newBtn = el.querySelector('[data-action="new-task"]');
  if (newBtn) newBtn.addEventListener('click', () => openTaskForm(null, null));

  el.querySelectorAll('[data-user-card]').forEach((row) => {
    row.addEventListener('click', () => openEmployeeCard(row.getAttribute('data-user-card')));
  });
};

/** Полоска загрузки сотрудника */
function loadBar(activeCount) {
  const pct = Math.min(100, Math.round((activeCount / 8) * 100));
  const cls = activeCount >= 7 ? 'load-high' : (activeCount >= 4 ? 'load-mid' : 'load-low');
  return '<div class="load-track"><div class="load-fill ' + cls + '" style="width:' +
    Math.max(pct, 6) + '%"></div></div>';
}

/* ============================================================
   Мои задачи
   ============================================================ */

Views.taskFilters = {
  status: '', project: '', priority: '', due: '', overdueOnly: false, q: '', view: 'list',
};

Views.myTasks = function (el) {
  const me = Store.currentUser();
  const f = Views.taskFilters;
  let tasks = Store.myTasks(me.id);

  // --- Фильтры ---
  if (f.status) tasks = tasks.filter((t) => t.status === f.status);
  if (f.project) tasks = tasks.filter((t) => t.projectId === f.project);
  if (f.priority) tasks = tasks.filter((t) => t.priority === f.priority);
  if (f.overdueOnly) tasks = tasks.filter((t) => Store.isOverdue(t));
  if (f.q) {
    const q = f.q.toLowerCase();
    tasks = tasks.filter((t) => t.title.toLowerCase().includes(q));
  }
  if (f.due === 'today') tasks = tasks.filter((t) => t.dueDate === todayStr());
  if (f.due === 'week') {
    const end = addDaysStr(todayStr(), 7);
    tasks = tasks.filter((t) => t.dueDate && t.dueDate <= end);
  }
  if (f.due === 'month') {
    const end = addDaysStr(todayStr(), 30);
    tasks = tasks.filter((t) => t.dueDate && t.dueDate <= end);
  }

  tasks.sort((a, b) => (a.dueDate || '9999') < (b.dueDate || '9999') ? -1 : 1);

  const myProjects = Store.projects().filter((p) => Store.isMember(p, me));

  el.innerHTML =
  '<div class="page-head">' +
    '<div><h1>Мои задачи</h1><p class="muted">Найдено: ' + tasks.length + '</p></div>' +
    '<div class="view-toggle">' +
      '<button class="btn ' + (f.view === 'list' ? 'btn-primary' : 'btn-ghost') + '" data-view="list">☰ Список</button>' +
      '<button class="btn ' + (f.view === 'board' ? 'btn-primary' : 'btn-ghost') + '" data-view="board">▦ Доска</button>' +
    '</div>' +
  '</div>' +

  '<div class="filters card">' +
    '<div class="filter-item"><label>Поиск</label>' +
      '<input type="search" id="f-q" placeholder="По названию…" value="' + UI.esc(f.q) + '"></div>' +
    '<div class="filter-item"><label>Статус</label>' +
      UI.select('f-status', [{ id: '', label: 'Все' }].concat(STATUS_LIST), f.status, 'id="f-status"') + '</div>' +
    '<div class="filter-item"><label>Проект</label>' +
      UI.select('f-project', [{ id: '', label: 'Все' }].concat(myProjects.map((p) => ({ id: p.id, label: p.name }))), f.project, 'id="f-project"') + '</div>' +
    '<div class="filter-item"><label>Приоритет</label>' +
      UI.select('f-priority', [{ id: '', label: 'Все' }].concat(PRIORITY_LIST), f.priority, 'id="f-priority"') + '</div>' +
    '<div class="filter-item"><label>Срок</label>' +
      UI.select('f-due', [
        { id: '', label: 'Любой' }, { id: 'today', label: 'Сегодня' },
        { id: 'week', label: 'Ближайшая неделя' }, { id: 'month', label: 'Ближайший месяц' },
      ], f.due, 'id="f-due"') + '</div>' +
    '<div class="filter-item filter-check"><label>&nbsp;</label>' +
      '<label class="checkbox"><input type="checkbox" id="f-overdue"' +
      (f.overdueOnly ? ' checked' : '') + '> Только просроченные</label></div>' +
    '<div class="filter-item filter-reset"><label>&nbsp;</label>' +
      '<button class="btn btn-ghost" id="f-reset">Сбросить</button></div>' +
  '</div>' +

  (tasks.length
    ? (f.view === 'list'
        ? '<div class="card list-card">' + taskListHeader() +
            tasks.map(taskRow).join('') + '</div>'
        : '<div class="board-wrap card">' + kanbanBoard(tasks) + '</div>')
    : '<div class="card">' + UI.empty('По вашему запросу задач нет', '🔍') + '</div>');

  // --- Обработчики фильтров ---
  const rerender = () => App.rerender();

  const q = el.querySelector('#f-q');
  let timer = null;
  q.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { f.q = q.value.trim(); rerender(); }, 300);
  });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { f.q = q.value.trim(); rerender(); } });

  el.querySelector('#f-status').addEventListener('change', (e) => { f.status = e.target.value; rerender(); });
  el.querySelector('#f-project').addEventListener('change', (e) => { f.project = e.target.value; rerender(); });
  el.querySelector('#f-priority').addEventListener('change', (e) => { f.priority = e.target.value; rerender(); });
  el.querySelector('#f-due').addEventListener('change', (e) => { f.due = e.target.value; rerender(); });
  el.querySelector('#f-overdue').addEventListener('change', (e) => { f.overdueOnly = e.target.checked; rerender(); });
  el.querySelector('#f-reset').addEventListener('click', () => {
    Views.taskFilters = { status: '', project: '', priority: '', due: '', overdueOnly: false, q: '', view: f.view };
    rerender();
  });

  el.querySelectorAll('[data-view]').forEach((b) => {
    b.addEventListener('click', () => { f.view = b.getAttribute('data-view'); rerender(); });
  });

  if (f.view === 'board') bindBoard(el, rerender);
};

/* ============================================================
   Проекты
   ============================================================ */

function projectCard(p) {
  const manager = Store.getUser(p.managerId);
  const open = Store.openTasksOfProject(p.id).length;
  const members = p.memberIds.length;
  const canEdit = Store.canEditProject(p);
  return '' +
  '<article class="project-card" data-project="' + p.id + '">' +
    '<div class="pc-head">' +
      '<h3><a href="#/project/' + p.id + '">' + UI.esc(p.name) + '</a></h3>' +
      UI.projectStatusBadge(p.status) +
    '</div>' +
    '<p class="pc-desc">' + UI.esc(p.description || 'Описание отсутствует') + '</p>' +
    '<div class="pc-manager">' + UI.avatar(manager, 26) +
      '<span>' + UI.esc(Store.fullName(manager)) + '</span></div>' +
    '<div class="pc-stats">' +
      '<span title="Открытых задач">🗂 ' + open + '</span>' +
      '<span title="Участников">👥 ' + members + '</span>' +
      '<span title="Завершение">🏁 ' + UI.fmtDateSafe(p.dueDate) + '</span>' +
    '</div>' +
    '<div class="pc-actions">' +
      '<a class="btn btn-soft" href="#/project/' + p.id + '">Открыть</a>' +
      (canEdit ? '<button class="btn btn-ghost" data-edit-project="' + p.id + '">Редактировать</button>' : '') +
    '</div>' +
  '</article>';
}

Views.projects = function (el) {
  const me = Store.currentUser();
  const visible = Store.projects().filter((p) => Store.canSeeProject(p, me));

  el.innerHTML =
  '<div class="page-head">' +
    '<div><h1>Проекты</h1><p class="muted">Доступно проектов: ' + visible.length + '</p></div>' +
    (Store.canCreateProject(me)
      ? '<button class="btn btn-primary" id="new-project">＋ Создать проект</button>'
      : '') +
  '</div>' +
  (visible.length
    ? '<div class="projects-grid">' + visible.map(projectCard).join('') + '</div>'
    : '<div class="card">' + UI.empty('Нет проектов с доступом для вас', '📁') + '</div>');

  const btn = el.querySelector('#new-project');
  if (btn) btn.addEventListener('click', () => openProjectForm(null));

  el.querySelectorAll('[data-edit-project]').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      openProjectForm(Store.getProject(b.getAttribute('data-edit-project')));
    });
  });
};

/* ============================================================
   Страница проекта (вкладки)
   ============================================================ */

Views.projectTab = 'board';

Views.project = function (el, id) {
  const p = Store.getProject(id);
  const me = Store.currentUser();
  if (!p || !Store.canSeeProject(p, me)) {
    el.innerHTML = '<div class="card">' + UI.empty('Проект не найден или у вас нет доступа', '🔒') + '</div>';
    return;
  }

  const tasks = Store.tasksOfProject(p.id);
  const open = tasks.filter((t) => t.status !== 'done').length;
  const overdue = tasks.filter((t) => Store.isOverdue(t)).length;
  const tab = Views.projectTab;

  const tabs = [
    ['board', 'Доска'], ['list', 'Список задач'],
    ['members', 'Участники'], ['info', 'Информация о проекте'],
  ];

  let content = '';

  if (tab === 'board') {
    content = Store.canViewProjectBoard(p, me)
      ? (tasks.length
          ? '<div class="board-wrap card">' + kanbanBoard(tasks) + '</div>'
          : '<div class="card">' + UI.empty('В проекте пока нет задач', '🗂') + '</div>')
      : '<div class="card">' + UI.empty('Нет доступа к доске проекта', '🔒') + '</div>';
  }

  if (tab === 'list') {
    const sorted = tasks.slice().sort((a, b) => (a.dueDate || '9999') < (b.dueDate || '9999') ? -1 : 1);
    content = sorted.length
      ? '<div class="card list-card">' + taskListHeader() + sorted.map(taskRow).join('') + '</div>'
      : '<div class="card">' + UI.empty('Задач пока нет', '🗂') + '</div>';
  }

  if (tab === 'members') {
    content = '<div class="card"><div class="members-grid">' +
      p.memberIds.map((uid) => {
        const u = Store.getUser(uid);
        if (!u) return '';
        const act = Store.tasks().filter((t) => t.assigneeId === uid && t.projectId === p.id && t.status !== 'done').length;
        const over = Store.tasks().filter((t) => t.assigneeId === uid && t.projectId === p.id && Store.isOverdue(t)).length;
        return '<div class="member-item" data-user-card="' + u.id + '">' +
          UI.avatar(u, 44) +
          '<div class="mi-body">' +
            '<strong>' + UI.esc(Store.fullName(u)) + (u.id === p.managerId ? ' 👑' : '') + '</strong>' +
            '<span class="muted">' + UI.esc(u.position || '') + '</span>' +
            '<span class="mi-stats">активных: ' + act + (over ? ' · просрочено: ' + over : '') + '</span>' +
          '</div>' +
        '</div>';
      }).join('') +
    '</div></div>';
  }

  if (tab === 'info') {
    const manager = Store.getUser(p.managerId);
    const canEdit = Store.canEditProject(p, me);
    content =
    '<div class="card project-info">' +
      '<div class="pi-grid">' +
        '<div><span class="pi-label">Название</span><p>' + UI.esc(p.name) + '</p></div>' +
        '<div><span class="pi-label">Статус</span><p>' + UI.projectStatusBadge(p.status) + '</p></div>' +
        '<div><span class="pi-label">Руководитель</span><p class="pi-person">' +
          UI.avatar(manager, 26) + ' ' + UI.esc(Store.fullName(manager)) + '</p></div>' +
        '<div><span class="pi-label">Период</span><p>' + UI.fmtDateSafe(p.startDate) + ' — ' + UI.fmtDateSafe(p.dueDate) + '</p></div>' +
        '<div><span class="pi-label">Открытых задач</span><p>' + open + ' (просрочено: ' + overdue + ')</p></div>' +
        '<div><span class="pi-label">Всего задач</span><p>' + tasks.length + '</p></div>' +
        '<div class="pi-full"><span class="pi-label">Описание</span><p>' + UI.esc(p.description || '—') + '</p></div>' +
        '<div><span class="pi-label">Создание задач сотрудниками</span><p>' +
          (p.allowEmployeeCreate ? 'Разрешено' : 'Только руководитель') + '</p></div>' +
        '<div><span class="pi-label">Дата создания</span><p>' + UI.fmtDateTime(p.createdAt) + '</p></div>' +
      '</div>' +
      (canEdit
        ? '<div class="form-actions"><button class="btn btn-primary" id="edit-project-info">Редактировать проект</button>' +
          (p.status !== 'archived'
            ? '<button class="btn btn-ghost" id="archive-project">Архивировать</button>' : '') +
          '</div>'
        : '') +
    '</div>';
  }

  el.innerHTML =
  '<div class="page-head project-head">' +
    '<div>' +
      '<a href="#/projects" class="back-link">← Проекты</a>' +
      '<h1>' + UI.esc(p.name) + ' ' + UI.projectStatusBadge(p.status) + '</h1>' +
      '<p class="muted">Открытых задач: ' + open + (overdue ? ' · просрочено: ' + overdue : '') +
        ' · участников: ' + p.memberIds.length + '</p>' +
    '</div>' +
    (Store.canCreateTask(p, me)
      ? '<button class="btn btn-primary" id="new-task">＋ Создать задачу</button>' : '') +
  '</div>' +

  '<div class="tabs">' + tabs.map(([tid, label]) =>
    '<button class="tab' + (tab === tid ? ' tab-active' : '') + '" data-tab="' + tid + '">' +
    UI.esc(label) + '</button>').join('') + '</div>' +

  content;

  // Обработчики
  el.querySelectorAll('[data-tab]').forEach((b) => {
    b.addEventListener('click', () => { Views.projectTab = b.getAttribute('data-tab'); App.rerender(); });
  });

  const nt = el.querySelector('#new-task');
  if (nt) nt.addEventListener('click', () => openTaskForm(null, p.id));

  const ep = el.querySelector('#edit-project-info');
  if (ep) ep.addEventListener('click', () => openProjectForm(p));

  const ap = el.querySelector('#archive-project');
  if (ap) ap.addEventListener('click', () => {
    UI.confirm('Архивировать проект', 'Проект «' + p.name + '» перейдёт в архив. Его можно будет вернуть позже.', () => {
      Store.updateProject(p.id, { status: 'archived' });
      UI.toast('Проект архивирован');
      App.rerender();
    });
  });

  el.querySelectorAll('[data-user-card]').forEach((x) => {
    x.addEventListener('click', () => openEmployeeCard(x.getAttribute('data-user-card')));
  });

  if (tab === 'board') bindBoard(el, () => App.rerender());
};

/* ============================================================
   Страница задачи
   ============================================================ */

Views.taskPage = function (el, id) {
  const task = Store.getTask(id);
  const me = Store.currentUser();
  if (!task) {
    el.innerHTML = '<div class="card">' + UI.empty('Задача не найдена', '🔍') + '</div>';
    return;
  }
  const project = Store.getProject(task.projectId);
  if (!project || !Store.canSeeProject(project, me)) {
    el.innerHTML = '<div class="card">' + UI.empty('Нет доступа к этой задаче', '🔒') + '</div>';
    return;
  }

  const assignee = Store.getUser(task.assigneeId);
  const reporter = Store.getUser(task.reporterId);
  const overdue = Store.isOverdue(task);
  const soon = Store.dueSoon(task);
  const canEdit = Store.canEditTask(task, me);
  const canMove = Store.canMoveTask(task, me);

  const tags = (task.tags || []).map((t) => '<span class="tag">' + UI.esc(t) + '</span>').join('') || '<span class="muted">—</span>';

  const attachments = (task.attachments || []).map((a) =>
    '<li><a href="' + UI.esc(a.url || '#') + '" target="_blank" rel="noopener">📎 ' + UI.esc(a.name) + '</a>' +
    (canEdit ? '<button class="icon-btn" data-del-att="' + a.id + '" title="Удалить">✕</button>' : '') + '</li>'
  ).join('') || '<li class="muted">Нет вложений</li>';

  const history = task.history.slice().sort((a, b) => (a.at < b.at ? 1 : -1)).map((h) => {
    const u = Store.getUser(h.by);
    return '<li class="history-item">' +
      '<span class="hi-time">' + UI.esc(timeAgo(h.at)) + '</span>' +
      '<span class="hi-text"><strong>' + UI.esc(Store.fullName(u)) + '</strong> ' + UI.esc(h.text) + '</span>' +
    '</li>';
  }).join('');

  const comments = task.comments.map((c) => {
    const u = Store.getUser(c.userId);
    const mine = c.userId === me.id;
    const canDel = Store.canDeleteComment(c, me);
    return '<div class="comment" data-comment="' + c.id + '">' +
      '<div class="comment-head">' +
        UI.avatar(u, 32) +
        '<div class="ch-meta"><strong>' + UI.esc(Store.fullName(u)) + '</strong> ' +
          UI.roleBadge(u.role) +
          '<span class="muted">' + UI.fmtDateTime(c.createdAt) +
          (c.editedAt ? ' · изменено' : '') + '</span></div>' +
        '<div class="comment-actions">' +
          (mine ? '<button class="btn btn-ghost btn-sm" data-edit-comment="' + c.id + '">Редактировать</button>' : '') +
          (canDel ? '<button class="btn btn-ghost btn-sm btn-danger-text" data-del-comment="' + c.id + '">Удалить</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="comment-text">' + UI.esc(c.text) + '</div>' +
    '</div>';
  }).join('');

  el.innerHTML =
  '<div class="page-head">' +
    '<div>' +
      '<a href="#/project/' + project.id + '" class="back-link">← ' + UI.esc(project.name) + '</a>' +
      '<h1>' + UI.esc(task.title) + '</h1>' +
      '<p class="muted"><span class="task-key-lg">' + UI.esc(task.id) + '</span> ' +
        (overdue ? '<span class="overdue-tag">просрочена</span>' : '') + '</p>' +
    '</div>' +
    '<div class="task-head-actions">' +
      (canMove
        ? '<label class="inline-status">Статус: ' +
          UI.select('task-status', STATUS_LIST, task.status, 'id="task-status"') + '</label>' : '') +
      (canEdit ? '<button class="btn btn-primary" id="edit-task">✎ Редактировать</button>' : '') +
    '</div>' +
  '</div>' +

  '<div class="task-layout">' +
    '<div class="task-main">' +
      '<section class="card">' +
        '<h2 class="subhead">Описание</h2>' +
        '<p class="task-desc">' + (task.description ? UI.esc(task.description).replace(/\n/g, '<br>') : '<span class="muted">Описание не заполнено</span>') + '</p>' +
      '</section>' +

      '<section class="card">' +
        '<div class="section-head"><h2>Комментарии (' + task.comments.length + ')</h2></div>' +
        '<div class="comments">' + (comments || '<p class="muted">Комментариев пока нет — станьте первым!</p>') + '</div>' +
        '<form class="comment-form" id="comment-form">' +
          '<textarea id="comment-text" rows="3" placeholder="Написать комментарий…" required></textarea>' +
          '<div class="form-actions"><button class="btn btn-primary" type="submit">Отправить</button></div>' +
        '</form>' +
      '</section>' +
    '</div>' +

    '<aside class="task-side">' +
      '<section class="card side-card">' +
        '<div class="side-row"><span class="pi-label">Статус</span>' + UI.statusBadge(task.status) + '</div>' +
        '<div class="side-row"><span class="pi-label">Приоритет</span>' + UI.priorityBadge(task.priority) + '</div>' +
        '<div class="side-row"><span class="pi-label">Исполнитель</span>' +
          '<span class="pi-person">' + UI.avatar(assignee, 24) + ' ' + UI.esc(Store.fullName(assignee)) + '</span></div>' +
        '<div class="side-row"><span class="pi-label">Постановщик</span>' +
          '<span class="pi-person">' + UI.avatar(reporter, 24) + ' ' + UI.esc(Store.fullName(reporter)) + '</span></div>' +
        '<div class="side-row"><span class="pi-label">Проект</span>' +
          '<a href="#/project/' + project.id + '">' + UI.esc(project.name) + '</a></div>' +
        '<div class="side-row"><span class="pi-label">Создана</span><span>' + UI.fmtDateTime(task.createdAt) + '</span></div>' +
        '<div class="side-row"><span class="pi-label">Дедлайн</span>' +
          '<span class="' + (overdue ? 'due-overdue' : (soon ? 'due-soon' : '')) + '">' +
          UI.fmtDateSafe(task.dueDate) + (overdue ? ' ⚠' : '') + '</span></div>' +
        '<div class="side-row"><span class="pi-label">Теги</span><span class="tags">' + tags + '</span></div>' +
      '</section>' +

      '<section class="card side-card">' +
        '<div class="section-head"><h2>Вложения</h2>' +
          (canEdit ? '<button class="btn btn-soft btn-sm" id="add-att">＋ Ссылка</button>' : '') + '</div>' +
        '<ul class="att-list">' + attachments + '</ul>' +
        (canEdit ? '<label class="file-label">📎 Прикрепить файл' +
          '<input type="file" id="file-input" multiple hidden></label>' +
          '<p class="muted small">В демо-режиме сохраняется только имя файла.</p>' : '') +
      '</section>' +

      '<section class="card side-card">' +
        '<div class="section-head"><h2>История изменений</h2></div>' +
        '<ul class="history-list">' + (history || '<li class="muted">Пока пусто</li>') + '</ul>' +
      '</section>' +
    '</aside>' +
  '</div>';

  /* --- Обработчики --- */

  const statusSel = el.querySelector('#task-status');
  if (statusSel) {
    statusSel.addEventListener('change', () => {
      Store.moveTask(task.id, statusSel.value);
      UI.toast('Статус: «' + statusLabel(statusSel.value) + '»');
      App.rerender();
    });
  }

  const editBtn = el.querySelector('#edit-task');
  if (editBtn) editBtn.addEventListener('click', () => openTaskForm(task, null));

  // Комментарии
  el.querySelector('#comment-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const ta = el.querySelector('#comment-text');
    if (!ta.value.trim()) return;
    Store.addComment(task.id, ta.value);
    UI.toast('Комментарий добавлен');
    App.rerender();
  });

  el.querySelectorAll('[data-del-comment]').forEach((b) => {
    b.addEventListener('click', () => {
      UI.confirm('Удалить комментарий', 'Комментарий будет удалён безвозвратно.', () => {
        Store.deleteComment(task.id, b.getAttribute('data-del-comment'));
        UI.toast('Комментарий удалён');
        App.rerender();
      });
    });
  });

  el.querySelectorAll('[data-edit-comment]').forEach((b) => {
    b.addEventListener('click', () => {
      const cid = b.getAttribute('data-edit-comment');
      const box = el.querySelector('[data-comment="' + cid + '"]');
      const textEl = box.querySelector('.comment-text');
      const old = task.comments.find((c) => c.id === cid).text;
      textEl.innerHTML =
        '<textarea rows="3">' + UI.esc(old) + '</textarea>' +
        '<div class="form-actions">' +
          '<button class="btn btn-primary btn-sm" data-save>Сохранить</button>' +
          '<button class="btn btn-ghost btn-sm" data-cancel>Отмена</button>' +
        '</div>';
      textEl.querySelector('[data-save]').addEventListener('click', () => {
        Store.editComment(task.id, cid, textEl.querySelector('textarea').value);
        UI.toast('Комментарий обновлён');
        App.rerender();
      });
      textEl.querySelector('[data-cancel]').addEventListener('click', () => App.rerender());
    });
  });

  // Вложения
  const addAtt = el.querySelector('#add-att');
  if (addAtt) {
    addAtt.addEventListener('click', () => {
      UI.modal({
        title: 'Добавить ссылку',
        body:
          '<label class="field"><span>Название</span><input name="name" required placeholder="Например: Макет в Figma"></label>' +
          '<label class="field"><span>Ссылка</span><input name="url" type="url" required placeholder="https://…"></label>' +
          '<div class="form-actions">' +
            '<button type="button" class="btn btn-ghost" data-close>Отмена</button>' +
            '<button type="submit" class="btn btn-primary">Добавить</button>' +
          '</div>',
        onMount(w) {
          w.querySelector('[data-close]').addEventListener('click', () => UI.closeModal());
        },
        onSubmit(form) {
          const name = form.name.value.trim();
          const url = form.url.value.trim();
          if (!name || !url) return 'Заполните оба поля';
          const atts = task.attachments.concat([{ id: 'a' + Date.now(), name, url }]);
          Store.updateTask(task.id, { attachments: atts });
          UI.toast('Ссылка добавлена');
          App.rerender();
          return null;
        },
      });
    });
  }

  el.querySelectorAll('[data-del-att]').forEach((b) => {
    b.addEventListener('click', () => {
      const aid = b.getAttribute('data-del-att');
      const atts = task.attachments.filter((a) => a.id !== aid);
      Store.updateTask(task.id, { attachments: atts });
      UI.toast('Вложение удалено');
      App.rerender();
    });
  });

  const fileInput = el.querySelector('#file-input');
  if (fileInput) {
    fileInput.addEventListener('change', () => {
      const names = Array.from(fileInput.files).map((f) => f.name);
      if (!names.length) return;
      const atts = task.attachments.concat(names.map((n, i) => ({
        id: 'a' + Date.now() + '-' + i, name: n, url: '',
      })));
      Store.updateTask(task.id, { attachments: atts });
      UI.toast('Файлы прикреплены (имена сохранены)');
      App.rerender();
    });
  }
};

/* ============================================================
   Команда
   ============================================================ */

Views.team = function (el) {
  const rows = Store.users().map((u) => {
    const act = Store.tasks().filter((t) => t.assigneeId === u.id && t.status !== 'done').length;
    const over = Store.tasks().filter((t) => t.assigneeId === u.id && Store.isOverdue(t)).length;
    const load = act >= 7 ? 'Высокая' : (act >= 4 ? 'Средняя' : 'Низкая');
    return '<article class="team-card" data-user-card="' + u.id + '">' +
      UI.avatar(u, 56) +
      '<h3>' + UI.esc(Store.fullName(u)) + '</h3>' +
      '<p class="muted">' + UI.esc(u.position || '—') + '</p>' +
      UI.roleBadge(u.role) +
      '<a class="team-mail" href="mailto:' + UI.esc(u.email) + '">' + UI.esc(u.email) + '</a>' +
      '<div class="team-stats">' +
        '<span><b>' + act + '</b> активных</span>' +
        '<span class="' + (over ? 'due-overdue' : '') + '"><b>' + over + '</b> просрочено</span>' +
      '</div>' +
      '<div class="team-load"><span>Загрузка: ' + load + '</span>' + loadBar(act) + '</div>' +
    '</article>';
  }).join('');

  el.innerHTML =
  '<div class="page-head"><div><h1>Команда</h1>' +
    '<p class="muted">Сотрудников: ' + Store.users().length + '</p></div></div>' +
  '<div class="team-grid">' + rows + '</div>';

  el.querySelectorAll('[data-user-card]').forEach((c) => {
    c.addEventListener('click', () => openEmployeeCard(c.getAttribute('data-user-card')));
  });
};

/** Модальное окно карточки сотрудника (активные задачи) */
function openEmployeeCard(userId) {
  const u = Store.getUser(userId);
  if (!u) return;
  const me = Store.currentUser();
  const canSeeTasks = me.role === 'admin' || me.role === 'manager';

  const act = Store.tasks().filter((t) => t.assigneeId === u.id && t.status !== 'done');
  const over = act.filter((t) => Store.isOverdue(t));

  let body =
    '<div class="emp-head">' + UI.avatar(u, 64) +
      '<div><h3>' + UI.esc(Store.fullName(u)) + '</h3>' +
      '<p class="muted">' + UI.esc(u.position || '') + '</p>' +
      UI.roleBadge(u.role) + '</div>' +
    '</div>' +
    '<p class="team-mail">📧 ' + UI.esc(u.email) + '</p>' +
    '<div class="team-stats">' +
      '<span><b>' + act.length + '</b> активных задач</span>' +
      '<span class="' + (over.length ? 'due-overdue' : '') + '"><b>' + over.length + '</b> просрочено</span>' +
    '</div>';

  if (canSeeTasks) {
    body += '<h3 class="subhead">Активные задачи</h3>' +
      (act.length
        ? '<div class="emp-tasks">' + act.map((t) =>
            '<a class="emp-task" href="#/task/' + t.id + '" data-close-modal>' +
              '<span class="task-key">' + UI.esc(t.id) + '</span>' +
              '<span class="emp-title">' + UI.esc(t.title) + '</span>' +
              UI.statusBadge(t.status) +
              '<span class="' + (Store.isOverdue(t) ? 'due-overdue' : '') + '">' +
                UI.fmtDateSafe(t.dueDate) + '</span>' +
            '</a>').join('') + '</div>'
        : '<p class="muted">Активных задач нет</p>');
  } else {
    body += '<p class="muted">Полный список задач доступен руководителям и администратору.</p>';
  }

  UI.modal({ title: 'Карточка сотрудника', body, wide: true, onMount(wrap) {
    wrap.querySelectorAll('[data-close-modal]').forEach((a) => {
      a.addEventListener('click', () => UI.closeModal());
    });
  } });
}

/* ============================================================
   Уведомления
   ============================================================ */

const NOTIF_ICONS = {
  assigned: '📌', deadline: '⏰', status: '🔄', comment: '💬', overdue: '⚠️',
};

Views.notifications = function (el) {
  const me = Store.currentUser();
  const list = Store.notificationsOf(me.id);

  el.innerHTML =
  '<div class="page-head"><div><h1>Уведомления</h1>' +
    '<p class="muted">Непрочитанных: ' + Store.unreadCount(me.id) + '</p></div>' +
    (list.some((n) => !n.read)
      ? '<button class="btn btn-ghost" id="read-all">Прочитать все</button>' : '') +
  '</div>' +
  '<div class="card notif-list">' +
    (list.length
      ? list.map((n) =>
          '<div class="notif-item' + (n.read ? '' : ' notif-unread') + '" data-notif="' + n.id + '">' +
            '<span class="notif-icon">' + (NOTIF_ICONS[n.type] || '🔔') + '</span>' +
            '<div class="notif-body">' +
              '<p>' + UI.esc(n.text) + '</p>' +
              '<span class="muted small">' + UI.esc(timeAgo(n.createdAt)) + '</span>' +
            '</div>' +
            (n.taskId && Store.getTask(n.taskId)
              ? '<a class="btn btn-soft btn-sm" href="#/task/' + n.taskId + '">Открыть</a>' : '') +
          '</div>').join('')
      : UI.empty('Уведомлений пока нет', '🔔')) +
  '</div>';

  el.querySelectorAll('[data-notif]').forEach((item) => {
    item.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      Store.markNotificationRead(item.getAttribute('data-notif'));
      App.updateBell();
      App.rerender();
    });
  });

  const ra = el.querySelector('#read-all');
  if (ra) ra.addEventListener('click', () => {
    Store.markAllNotificationsRead(me.id);
    UI.toast('Все уведомления прочитаны');
    App.updateBell();
    App.rerender();
  });
};

/* ============================================================
   Профиль
   ============================================================ */

Views.profile = function (el) {
  const me = Store.currentUser();
  const isAdmin = me.role === 'admin';

  el.innerHTML =
  '<div class="page-head"><div><h1>Настройки профиля</h1>' +
    '<p class="muted">Вы вошли как ' + UI.esc(me.email) + ' · ' + UI.esc(roleLabel(me.role)) + '</p></div></div>' +

  '<div class="profile-grid">' +
    '<section class="card">' +
      '<h2 class="subhead">Личные данные</h2>' +
      '<form id="profile-form" novalidate>' +
        '<div class="profile-avatar-row">' +
          '<div id="avatar-preview">' + UI.avatar(me, 72) + '</div>' +
          '<div>' +
            '<label class="btn btn-soft">📷 Загрузить фото<input type="file" id="avatar-file" accept="image/*" hidden></label>' +
            (me.avatar ? '<button type="button" class="btn btn-ghost btn-sm" id="avatar-remove">Убрать фото</button>' : '') +
            '<p class="muted small">Рекомендуем квадратное изображение до 500 КБ.</p>' +
          '</div>' +
        '</div>' +
        '<label class="field"><span>Имя</span><input name="firstName" value="' + UI.esc(me.firstName) + '" required></label>' +
        '<label class="field"><span>Фамилия</span><input name="lastName" value="' + UI.esc(me.lastName) + '" required></label>' +
        '<label class="field"><span>Должность</span><input name="position" value="' + UI.esc(me.position || '') + '"></label>' +
        '<label class="field"><span>Электронная почта ' +
          (isAdmin ? '' : '<em class="muted">(может изменить только администратор)</em>') + '</span>' +
          '<input name="email" type="email" value="' + UI.esc(me.email) + '"' + (isAdmin ? '' : ' readonly') + '></label>' +
        '<div class="field"><span>Роль</span>' +
          (isAdmin
            ? UI.select('role', ROLE_LIST, me.role, 'name="role"')
            : '<div>' + UI.roleBadge(me.role) + ' <em class="muted">(может изменить только администратор)</em></div>') +
        '</div>' +
        '<div class="form-actions"><button class="btn btn-primary" type="submit">Сохранить</button></div>' +
      '</form>' +
    '</section>' +

    '<section class="card">' +
      '<h2 class="subhead">Смена пароля</h2>' +
      '<form id="password-form" novalidate>' +
        '<label class="field"><span>Текущий пароль</span><input name="old" type="password" required></label>' +
        '<label class="field"><span>Новый пароль</span><input name="new" type="password" required minlength="6"></label>' +
        '<label class="field"><span>Повторите новый пароль</span><input name="repeat" type="password" required></label>' +
        '<div class="form-actions"><button class="btn btn-primary" type="submit">Сменить пароль</button></div>' +
      '</form>' +

      '<h2 class="subhead">Тема интерфейса</h2>' +
      '<div class="theme-row">' +
        '<label class="radio-card"><input type="radio" name="theme" value="light"' +
          (me.theme !== 'dark' ? ' checked' : '') + '> ☀️ Светлая</label>' +
        '<label class="radio-card"><input type="radio" name="theme" value="dark"' +
          (me.theme === 'dark' ? ' checked' : '') + '> 🌙 Тёмная</label>' +
      '</div>' +

      '<h2 class="subhead">Данные</h2>' +
      '<p class="muted small">Данные хранятся в вашем браузере (localStorage) и переживают обновление страницы.</p>' +
      '<div class="form-actions">' +
        '<button class="btn btn-danger" id="reset-demo">Сбросить к демо-данным</button>' +
      '</div>' +
    '</section>' +
  '</div>';

  /* Сохранение профиля */
  el.querySelector('#profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const patch = {
      firstName: f.firstName.value.trim(),
      lastName: f.lastName.value.trim(),
      position: f.position.value.trim(),
    };
    if (!patch.firstName || !patch.lastName) return UI.toast('Имя и фамилия обязательны', 'error');

    if (isAdmin && f.email) {
      const email = f.email.value.trim().toLowerCase();
      const other = Store.getUserByEmail(email);
      if (other && other.id !== me.id) return UI.toast('Эта почта уже занята', 'error');
      patch.email = email;
      if (f.role) patch.role = f.role.value;
    }
    Store.updateUser(me.id, patch);
    UI.toast('Профиль сохранён');
    App.refreshShell();
    App.rerender();
  });

  /* Смена пароля */
  el.querySelector('#password-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.old.value !== me.password) return UI.toast('Текущий пароль неверен', 'error');
    if (f.new.value.length < 6) return UI.toast('Новый пароль слишком короткий (мин. 6)', 'error');
    if (f.new.value !== f.repeat.value) return UI.toast('Пароли не совпадают', 'error');
    Store.updateUser(me.id, { password: f.new.value });
    f.reset();
    UI.toast('Пароль изменён');
  });

  /* Фото профиля */
  const file = el.querySelector('#avatar-file');
  file.addEventListener('change', () => {
    const f = file.files[0];
    if (!f) return;
    if (f.size > 500 * 1024) return UI.toast('Фото больше 500 КБ', 'error');
    const reader = new FileReader();
    reader.onload = () => {
      Store.updateUser(me.id, { avatar: reader.result });
      UI.toast('Фото обновлено');
      App.refreshShell();
      App.rerender();
    };
    reader.readAsDataURL(f);
  });

  const rm = el.querySelector('#avatar-remove');
  if (rm) rm.addEventListener('click', () => {
    Store.updateUser(me.id, { avatar: null });
    App.refreshShell();
    App.rerender();
  });

  /* Тема */
  el.querySelectorAll('input[name="theme"]').forEach((r) => {
    r.addEventListener('change', () => {
      Store.updateUser(me.id, { theme: r.value });
      App.applyTheme();
      UI.toast('Тема переключена');
    });
  });

  /* Сброс демо-данных */
  el.querySelector('#reset-demo').addEventListener('click', () => {
    UI.confirm('Сбросить данные', 'Все изменения будут удалены, вернутся исходные демонстрационные данные.', () => {
      Store.resetDemo();
      Store.login(Store.getUser('u1'));
      UI.toast('Демо-данные восстановлены');
      App.refreshShell();
      location.hash = '#/home';
      App.rerender();
    });
  });
};

/* ============================================================
   Управление пользователями (админ)
   ============================================================ */

Views.adminUsers = function (el) {
  const me = Store.currentUser();
  if (!Store.isAdmin(me)) {
    el.innerHTML = '<div class="card">' + UI.empty('Раздел доступен только администратору', '🔒') + '</div>';
    return;
  }

  const rows = Store.users().map((u) => {
    const act = Store.tasks().filter((t) => t.assigneeId === u.id && t.status !== 'done').length;
    const over = Store.tasks().filter((t) => t.assigneeId === u.id && Store.isOverdue(t)).length;
    return '<div class="user-row" data-user-row="' + u.id + '">' +
      '<span class="ur-person">' + UI.avatar(u, 36) +
        '<span><strong>' + UI.esc(Store.fullName(u)) + '</strong>' +
        '<em class="muted">' + UI.esc(u.position || '—') + '</em></span></span>' +
      '<span class="ur-mail">' + UI.esc(u.email) + '</span>' +
      '<span class="ur-role">' + UI.roleBadge(u.role) + '</span>' +
      '<span class="ur-tasks">' + act + ' / ' + over + '</span>' +
      '<span class="ur-actions">' +
        '<button class="btn btn-soft btn-sm" data-edit-user="' + u.id + '">Изменить</button>' +
        (u.id !== me.id
          ? '<button class="btn btn-ghost btn-sm btn-danger-text" data-del-user="' + u.id + '">Удалить</button>'
          : '<span class="muted small">вы</span>') +
      '</span>' +
    '</div>';
  }).join('');

  el.innerHTML =
  '<div class="page-head"><div><h1>Пользователи</h1>' +
    '<p class="muted">Всего: ' + Store.users().length + '</p></div>' +
    '<button class="btn btn-primary" id="add-user">＋ Добавить пользователя</button></div>' +

  '<div class="card users-card">' +
    '<div class="user-row user-row-head">' +
      '<span class="ur-person">Сотрудник</span><span class="ur-mail">Почта</span>' +
      '<span class="ur-role">Роль</span><span class="ur-tasks">Акт. / Проср.</span>' +
      '<span class="ur-actions">Действия</span>' +
    '</div>' + rows +
  '</div>';

  el.querySelector('#add-user').addEventListener('click', () => openUserForm(null));

  el.querySelectorAll('[data-edit-user]').forEach((b) => {
    b.addEventListener('click', () => openUserForm(Store.getUser(b.getAttribute('data-edit-user'))));
  });

  el.querySelectorAll('[data-del-user]').forEach((b) => {
    b.addEventListener('click', () => {
      const u = Store.getUser(b.getAttribute('data-del-user'));
      UI.confirm('Удалить пользователя', 'Удалить ' + Store.fullName(u) + '? Его задачи будут переданы другому сотруднику.', () => {
        if (Store.deleteUser(u.id)) {
          UI.toast('Пользователь удалён');
          App.rerender();
        } else {
          UI.toast('Не удалось удалить', 'error');
        }
      });
    });
  });
};

/* ============================================================
   Формы: проект, задача, пользователь
   ============================================================ */

/** Форма создания / редактирования проекта */
function openProjectForm(project) {
  const editing = !!project;
  const users = Store.users();
  const me = Store.currentUser();
  const p = project || {
    name: '', description: '', managerId: me.id, memberIds: [me.id],
    startDate: todayStr(), dueDate: addDaysStr(todayStr(), 30), status: 'planned',
    allowEmployeeCreate: false,
  };

  const memberChecks = users.map((u) =>
    '<label class="checkbox"><input type="checkbox" name="member" value="' + u.id + '"' +
    (p.memberIds.includes(u.id) ? ' checked' : '') + '> ' +
    UI.esc(Store.fullName(u)) + ' <em class="muted">(' + UI.esc(roleLabel(u.role)) + ')</em></label>'
  ).join('');

  UI.modal({
    title: editing ? 'Редактировать проект' : 'Создать проект',
    wide: true,
    body:
      '<label class="field"><span>Название проекта *</span>' +
        '<input name="name" required value="' + UI.esc(p.name) + '" placeholder="Например: Сайт для клиента…"></label>' +
      '<label class="field"><span>Описание</span>' +
        '<textarea name="description" rows="3" placeholder="Кратко о цели проекта">' + UI.esc(p.description) + '</textarea></label>' +
      '<div class="form-row">' +
        '<label class="field"><span>Руководитель проекта *</span>' +
          UI.userSelect('managerId', users, p.managerId) + '</label>' +
        '<label class="field"><span>Статус</span>' +
          UI.select('status', PROJECT_STATUS_LIST, p.status) + '</label>' +
      '</div>' +
      '<div class="form-row">' +
        '<label class="field"><span>Дата начала</span>' +
          '<input name="startDate" type="date" value="' + UI.esc(p.startDate) + '"></label>' +
        '<label class="field"><span>Плановая дата завершения</span>' +
          '<input name="dueDate" type="date" value="' + UI.esc(p.dueDate) + '"></label>' +
      '</div>' +
      '<div class="field"><span>Участники</span><div class="checkbox-grid">' + memberChecks + '</div></div>' +
      '<label class="checkbox"><input type="checkbox" name="allowEmployeeCreate"' +
        (p.allowEmployeeCreate ? ' checked' : '') + '> Сотрудники могут создавать задачи в проекте</label>' +
      '<div class="form-actions">' +
        '<button type="button" class="btn btn-ghost" data-close>Отмена</button>' +
        '<button type="submit" class="btn btn-primary">' + (editing ? 'Сохранить' : 'Создать') + '</button>' +
      '</div>',
    onMount(wrap) {
      wrap.querySelector('[data-close]').addEventListener('click', () => UI.closeModal());
    },
    onSubmit(form) {
      const name = form.querySelector('[name="name"]').value.trim();
      if (!name) return 'Укажите название проекта';
      const memberIds = Array.from(form.querySelectorAll('input[name="member"]:checked'))
        .map((c) => c.value);
      const data = {
        name,
        description: form.description.value,
        managerId: form.managerId.value,
        memberIds,
        startDate: form.startDate.value,
        dueDate: form.dueDate.value,
        status: form.status.value,
        allowEmployeeCreate: form.allowEmployeeCreate.checked,
      };
      if (editing) {
        Store.updateProject(project.id, data);
        UI.toast('Проект обновлён');
      } else {
        Store.createProject(data);
        UI.toast('Проект создан');
      }
      App.rerender();
      return null;
    },
  });
}

/**
 * Форма создания / редактирования задачи.
 * task — существующая задача или null; presetProject — проект по умолчанию.
 */
function openTaskForm(task, presetProject) {
  const editing = !!task;
  const me = Store.currentUser();
  const projects = Store.projects().filter((p) => Store.canCreateTask(p, me) || (editing && p.id === task.projectId));

  if (!editing && !projects.length) {
    UI.toast('У вас нет проектов, где можно создавать задачи', 'error');
    return;
  }

  const t = task || {
    title: '', description: '',
    projectId: presetProject || (projects[0] && projects[0].id),
    status: 'backlog', priority: 'medium',
    assigneeId: me.id, reporterId: me.id,
    dueDate: addDaysStr(todayStr(), 7), tags: [], attachments: [],
    createdAt: new Date().toISOString(),
  };

  const membersOf = (pid) => {
    const p = Store.getProject(pid);
    if (!p) return Store.users();
    return p.memberIds.map((id) => Store.getUser(id)).filter(Boolean);
  };

  const renderBody = () => {
    const memberUsers = membersOf(t.projectId);
    return '' +
      '<label class="field"><span>Название *</span>' +
        '<input name="title" required value="' + UI.esc(t.title) + '" placeholder="Что нужно сделать?"></label>' +
      '<label class="field"><span>Подробное описание</span>' +
        '<textarea name="description" rows="4" placeholder="Детали, ссылки, критерии готовности">' +
        UI.esc(t.description) + '</textarea></label>' +
      '<div class="form-row">' +
        '<label class="field"><span>Проект *</span>' +
          '<select name="projectId" id="tf-project">' + projects.map((p) =>
            '<option value="' + p.id + '"' + (p.id === t.projectId ? ' selected' : '') + '>' +
            UI.esc(p.name) + '</option>').join('') + '</select></label>' +
        '<label class="field"><span>Статус *</span>' +
          UI.select('status', STATUS_LIST, t.status) + '</label>' +
      '</div>' +
      '<div class="form-row">' +
        '<label class="field"><span>Исполнитель *</span>' +
          '<select name="assigneeId" id="tf-assignee">' + memberUsers.map((u) =>
            '<option value="' + u.id + '"' + (u.id === t.assigneeId ? ' selected' : '') + '>' +
            UI.esc(Store.fullName(u)) + '</option>').join('') + '</select></label>' +
        '<label class="field"><span>Постановщик</span>' +
          '<select name="reporterId">' + Store.users().map((u) =>
            '<option value="' + u.id + '"' + (u.id === t.reporterId ? ' selected' : '') + '>' +
            UI.esc(Store.fullName(u)) + '</option>').join('') + '</select></label>' +
      '</div>' +
      '<div class="form-row">' +
        '<label class="field"><span>Приоритет *</span>' +
          UI.select('priority', PRIORITY_LIST, t.priority) + '</label>' +
        '<label class="field"><span>Дедлайн</span>' +
          '<input name="dueDate" type="date" value="' + UI.esc(t.dueDate || '') + '"></label>' +
      '</div>' +
      '<label class="field"><span>Теги (через запятую)</span>' +
        '<input name="tags" value="' + UI.esc((t.tags || []).join(', ')) + '" placeholder="frontend, срочно"></label>' +
      '<div class="muted small">Дата создания: ' + UI.fmtDateTime(t.createdAt) + '</div>' +
      '<div class="form-actions">' +
        '<button type="button" class="btn btn-ghost" data-close>Отмена</button>' +
        '<button type="submit" class="btn btn-primary">' + (editing ? 'Сохранить' : 'Создать задачу') + '</button>' +
      '</div>';
  };

  const wrap = UI.modal({
    title: editing ? 'Редактировать задачу ' + task.id : 'Создать задачу',
    wide: true,
    body: renderBody(),
    onMount(w) {
      w.querySelector('[data-close]').addEventListener('click', () => UI.closeModal());
    },
    onSubmit(form) {
      const title = form.title.value.trim();
      if (!title) return 'Укажите название задачи';
      if (!form.projectId.value) return 'Выберите проект';
      if (!form.assigneeId.value) return 'Выберите исполнителя';

      const data = {
        title,
        description: form.description.value,
        projectId: form.projectId.value,
        status: form.status.value,
        priority: form.priority.value,
        assigneeId: form.assigneeId.value,
        reporterId: form.reporterId.value,
        dueDate: form.dueDate.value,
        tags: form.tags.value.split(',').map((s) => s.trim()).filter(Boolean),
      };

      if (editing) {
        Store.updateTask(task.id, data);
        UI.toast('Задача обновлена');
        App.rerender();
      } else {
        const created = Store.createTask(Object.assign({ reporterId: me.id }, data));
        UI.toast('Задача ' + created.id + ' создана');
        location.hash = '#/task/' + created.id;
      }
      return null;
    },
  });

  // При смене проекта обновляем список исполнителей
  const projSel = wrap.querySelector('#tf-project');
  projSel.addEventListener('change', () => {
    const pid = projSel.value;
    const sel = wrap.querySelector('#tf-assignee');
    const users = membersOf(pid);
    sel.innerHTML = users.map((u) =>
      '<option value="' + u.id + '">' + UI.esc(Store.fullName(u)) + '</option>').join('');
  });
}

/** Форма создания / редактирования пользователя (админ) */
function openUserForm(user) {
  const editing = !!user;
  const u = user || {
    email: '', password: '', firstName: '', lastName: '', position: '', role: 'employee',
  };

  UI.modal({
    title: editing ? 'Редактировать пользователя' : 'Новый пользователь',
    body:
      '<div class="form-row">' +
        '<label class="field"><span>Имя *</span><input name="firstName" required value="' + UI.esc(u.firstName) + '"></label>' +
        '<label class="field"><span>Фамилия *</span><input name="lastName" required value="' + UI.esc(u.lastName) + '"></label>' +
      '</div>' +
      '<label class="field"><span>Должность</span><input name="position" value="' + UI.esc(u.position || '') + '" placeholder="Например: Дизайнер"></label>' +
      '<label class="field"><span>Электронная почта *</span>' +
        '<input name="email" type="email" required value="' + UI.esc(u.email) + '" placeholder="user@seedmash.ru"></label>' +
      '<label class="field"><span>' + (editing ? 'Новый пароль (оставьте пустым, чтобы не менять)' : 'Пароль *') + '</span>' +
        '<input name="password" type="password" ' + (editing ? '' : 'required') + ' minlength="6"></label>' +
      '<label class="field"><span>Роль</span>' + UI.select('role', ROLE_LIST, u.role) + '</label>' +
      '<div class="form-actions">' +
        '<button type="button" class="btn btn-ghost" data-close>Отмена</button>' +
        '<button type="submit" class="btn btn-primary">' + (editing ? 'Сохранить' : 'Создать') + '</button>' +
      '</div>',
    onMount(wrap) {
      wrap.querySelector('[data-close]').addEventListener('click', () => UI.closeModal());
    },
    onSubmit(form) {
      const firstName = form.firstName.value.trim();
      const lastName = form.lastName.value.trim();
      const email = form.email.value.trim().toLowerCase();
      if (!firstName || !lastName) return 'Укажите имя и фамилию';
      if (!email || !email.includes('@')) return 'Укажите корректную почту';

      const byEmail = Store.getUserByEmail(email);
      if (byEmail && (!editing || byEmail.id !== user.id)) return 'Почта уже используется';

      if (editing) {
        const patch = { firstName, lastName, email, position: form.position.value.trim(), role: form.role.value };
        if (form.password.value) patch.password = form.password.value;
        Store.updateUser(user.id, patch);
        UI.toast('Пользователь обновлён');
      } else {
        if (!form.password.value) return 'Придумайте пароль (мин. 6 символов)';
        Store.addUser({
          firstName, lastName, email, position: form.position.value,
          password: form.password.value, role: form.role.value,
        });
        UI.toast('Пользователь создан');
      }
      App.rerender();
      return null;
    },
  });
}
