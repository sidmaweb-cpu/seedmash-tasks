/* ============================================================
   store.js — состояние приложения, сохранение в localStorage,
   права доступа, действия пользователя, уведомления
   ============================================================ */

/* ---------- Константы ---------- */

const STATUS_LIST = [
  { id: 'backlog',     label: 'Бэклог' },
  { id: 'planned',     label: 'Запланировано' },
  { id: 'in_progress', label: 'В работе' },
  { id: 'review',      label: 'На проверке' },
  { id: 'done',        label: 'Выполнено' },
];

const PRIORITY_LIST = [
  { id: 'low',      label: 'Низкий' },
  { id: 'medium',   label: 'Средний' },
  { id: 'high',     label: 'Высокий' },
  { id: 'critical', label: 'Критический' },
];

const PROJECT_STATUS_LIST = [
  { id: 'planned',  label: 'Планируется' },
  { id: 'active',   label: 'Активный' },
  { id: 'paused',   label: 'Приостановлен' },
  { id: 'done',     label: 'Завершён' },
  { id: 'archived', label: 'Архивный' },
];

const ROLE_LIST = [
  { id: 'admin',    label: 'Администратор' },
  { id: 'manager',  label: 'Руководитель проекта' },
  { id: 'employee', label: 'Сотрудник' },
];

const STORAGE_KEY = 'seedmash_tasks_state_v2';
const SESSION_KEY = 'seedmash_tasks_session_v2';

const statusLabel = (id) => (STATUS_LIST.find((s) => s.id === id) || {}).label || id;
const priorityLabel = (id) => (PRIORITY_LIST.find((p) => p.id === id) || {}).label || id;
const projectStatusLabel = (id) => (PROJECT_STATUS_LIST.find((s) => s.id === id) || {}).label || id;
const roleLabel = (id) => (ROLE_LIST.find((r) => r.id === id) || {}).label || id;

/* ---------- Хранилище ---------- */

const Store = {
  state: null,

  /** Загрузка состояния из localStorage (при первом запуске — демоданные) */
  load() {
    // Уборка ключей старой версии бренда (NordFlow → Seedmash)
    try {
      localStorage.removeItem('nordflow_tasks_state_v1');
      localStorage.removeItem('nordflow_tasks_session_v1');
    } catch (e) {}

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      this.state = raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.warn('Не удалось прочитать сохранённые данные:', e);
      this.state = null;
    }
    if (!this.state || !this.state.users || !this.state.users.length) {
      this.state = buildSeedData();
      this.save();
    }
    this.migrate();
  },

  /** Небольшая подстраховка: старые версии данных могли без полей */
  migrate() {
    const s = this.state;
    s.notifications = s.notifications || [];
    s.nextTaskSeq = s.nextTaskSeq || (s.tasks.length + 1);
    s.nextCommentSeq = s.nextCommentSeq || 100;
    s.nextAttachSeq = s.nextAttachSeq || 100;
    s.nextNotifSeq = s.nextNotifSeq || 100;
    s.tasks.forEach((t) => {
      t.comments = t.comments || [];
      t.history = t.history || [];
      t.attachments = t.attachments || [];
      t.tags = t.tags || [];
    });
  },

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.error('Не удалось сохранить данные:', e);
      UI.toast('Ошибка: не удалось сохранить данные (возможно, переполнено хранилище)', 'error');
    }
  },

  /** Полный сброс к демоданным */
  resetDemo() {
    this.state = buildSeedData();
    this.save();
  },

  /* --- Сессия --- */

  getSessionUserId() {
    return localStorage.getItem(SESSION_KEY);
  },

  login(user) {
    localStorage.setItem(SESSION_KEY, user.id);
  },

  logout() {
    localStorage.removeItem(SESSION_KEY);
  },

  currentUser() {
    const id = this.getSessionUserId();
    return id ? this.getUser(id) : null;
  },

  /* --- Выборки --- */

  getUser(id) { return this.state.users.find((u) => u.id === id) || null; },
  getProject(id) { return this.state.projects.find((p) => p.id === id) || null; },
  getTask(id) { return this.state.tasks.find((t) => t.id === id) || null; },

  getUserByEmail(email) {
    const norm = String(email || '').trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === norm) || null;
  },

  users() { return this.state.users; },
  projects() { return this.state.projects; },
  tasks() { return this.state.tasks; },

  tasksOfProject(projectId) {
    return this.state.tasks.filter((t) => t.projectId === projectId);
  },

  openTasksOfProject(projectId) {
    return this.tasksOfProject(projectId).filter((t) => t.status !== 'done');
  },

  myTasks(userId) {
    return this.state.tasks.filter((t) => t.assigneeId === userId);
  },

  notificationsOf(userId) {
    return this.state.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },

  unreadCount(userId) {
    return this.state.notifications.filter((n) => n.userId === userId && !n.read).length;
  },

  fullName(user) {
    if (!user) return '—';
    return (user.firstName + ' ' + user.lastName).trim();
  },

  initials(user) {
    if (!user) return '?';
    return ((user.firstName || '')[0] || '?').toUpperCase() +
           ((user.lastName || '')[0] || '').toUpperCase();
  },

  /* --- Помощники по датам --- */

  isOverdue(task) {
    if (!task.dueDate || task.status === 'done') return false;
    return task.dueDate < todayStr();
  },

  /** Задача требует внимания: просрочена или дедлайн в ближайшие 3 дня */
  dueSoon(task) {
    if (!task.dueDate || task.status === 'done') return false;
    const t = todayStr();
    const limit = addDaysStr(t, 3);
    return task.dueDate >= t && task.dueDate <= limit;
  },

  /* --- Права доступа --- */

  isAdmin(user) { return (user || this.currentUser()).role === 'admin'; },

  isManager(user) { return (user || this.currentUser()).role === 'manager'; },

  /** Пользователь состоит в проекте (админ — всегда) */
  isMember(project, user) {
    user = user || this.currentUser();
    if (!project || !user) return false;
    if (user.role === 'admin') return true;
    return project.memberIds.includes(user.id) || project.managerId === user.id;
  },

  canSeeProject(project, user) {
    return this.isMember(project, user);
  },

  /** Можно ли просматривать проект целиком (все задачи, участники) */
  canViewProjectBoard(project, user) {
    user = user || this.currentUser();
    if (!project) return false;
    if (user.role === 'admin') return true;
    return project.managerId === user.id || project.memberIds.includes(user.id);
  },

  canCreateProject(user) { return this.isAdmin(user); },

  canEditProject(project, user) {
    user = user || this.currentUser();
    if (!project) return false;
    if (user.role === 'admin') return true;
    return project.managerId === user.id;
  },

  canCreateTask(project, user) {
    user = user || this.currentUser();
    if (!project || !this.isMember(project, user)) return false;
    if (user.role === 'admin') return true;
    if (project.managerId === user.id) return true;
    return !!project.allowEmployeeCreate;
  },

  canEditTask(task, user) {
    user = user || this.currentUser();
    if (!task) return false;
    const project = this.getProject(task.projectId);
    if (user.role === 'admin') return true;
    if (project && project.managerId === user.id) return true;
    return false;
  },

  /** Перемещать задачу по доске: админ, руководитель проекта, исполнитель */
  canMoveTask(task, user) {
    user = user || this.currentUser();
    if (!task) return false;
    if (this.canEditTask(task, user)) return true;
    return task.assigneeId === user.id;
  },

  canComment(user) { return !!user || !!this.currentUser(); },

  canDeleteComment(comment, user) {
    user = user || this.currentUser();
    if (!comment) return false;
    if (user.role === 'admin') return true;
    return comment.userId === user.id;
  },

  canEditComment(comment, user) {
    user = user || this.currentUser();
    return !!comment && comment.userId === user.id;
  },

  /* ---------- Уведомления ---------- */

  notify(userId, type, text, taskId) {
    if (!userId) return;
    this.state.nextNotifSeq += 1;
    this.state.notifications.push({
      id: 'n' + this.state.nextNotifSeq,
      userId,
      type,
      taskId: taskId || null,
      text,
      createdAt: new Date().toISOString(),
      read: false,
    });
  },

  markNotificationRead(id) {
    const n = this.state.notifications.find((x) => x.id === id);
    if (n) n.read = true;
    this.save();
  },

  markAllNotificationsRead(userId) {
    this.state.notifications.forEach((n) => {
      if (n.userId === userId) n.read = true;
    });
    this.save();
  },

  /**
   * Проверка дедлайнов при запуске: просроченные и ближайшие задачи.
   * Дубли не создаются — на каждую задачу и день только одно уведомление.
   */
  checkDeadlines() {
    const today = todayStr();
    const limit = addDaysStr(today, 3);
    let changed = false;

    this.state.tasks.forEach((task) => {
      if (!task.dueDate || task.status === 'done' || !task.assigneeId) return;

      const exists = (type) => this.state.notifications.some(
        (n) => n.userId === task.assigneeId && n.type === type &&
               n.taskId === task.id && localDateStr(n.createdAt) === today
      );

      if (task.dueDate < today && !exists('overdue')) {
        this.notify(task.assigneeId, 'overdue',
          'Задача «' + task.title + '» стала просроченной', task.id);
        changed = true;
      } else if (task.dueDate >= today && task.dueDate <= limit && !exists('deadline')) {
        this.notify(task.assigneeId, 'deadline',
          'Приближается дедлайн: «' + task.title + '»', task.id);
        changed = true;
      }
    });

    if (changed) this.save();
  },

  /* ---------- История изменений ---------- */

  addHistory(task, text) {
    const user = this.currentUser();
    task.history.push({
      id: 'h' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      at: new Date().toISOString(),
      by: user ? user.id : null,
      text,
    });
  },

  /* ---------- Пользователи ---------- */

  addUser(data) {
    const id = 'u' + (Date.now().toString(36));
    const user = {
      id,
      email: data.email.trim().toLowerCase(),
      password: data.password,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      position: (data.position || '').trim(),
      role: data.role || 'employee',
      avatar: null,
    };
    this.state.users.push(user);
    this.save();
    return user;
  },

  updateUser(id, patch) {
    const user = this.getUser(id);
    if (!user) return null;
    Object.assign(user, patch);
    this.save();
    return user;
  },

  deleteUser(id) {
    const me = this.currentUser();
    if (me && me.id === id) return false; // нельзя удалить себя
    const idx = this.state.users.findIndex((u) => u.id === id);
    if (idx === -1) return false;

    // Освобождаем задачи: переназначаем на автора или адмиста
    const fallback = this.state.users.find((u) => u.role === 'admin' && u.id !== id);
    this.state.tasks.forEach((t) => {
      if (t.assigneeId === id) t.assigneeId = fallback ? fallback.id : null;
      if (t.reporterId === id && fallback) t.reporterId = fallback.id;
    });

    // Убираем из проектов
    this.state.projects.forEach((p) => {
      p.memberIds = p.memberIds.filter((m) => m !== id);
      if (p.managerId === id && fallback) p.managerId = fallback.id;
    });

    this.state.users.splice(idx, 1);
    this.save();
    return true;
  },

  /* ---------- Проекты ---------- */

  createProject(data) {
    const id = 'p' + Date.now().toString(36);
    const project = {
      id,
      name: data.name.trim(),
      description: (data.description || '').trim(),
      managerId: data.managerId,
      memberIds: Array.from(new Set(data.memberIds || [])),
      startDate: data.startDate,
      dueDate: data.dueDate,
      status: data.status || 'planned',
      allowEmployeeCreate: !!data.allowEmployeeCreate,
      createdAt: new Date().toISOString(),
    };
    if (!project.memberIds.includes(project.managerId)) {
      project.memberIds.push(project.managerId);
    }
    this.state.projects.push(project);
    this.save();
    return project;
  },

  updateProject(id, patch) {
    const project = this.getProject(id);
    if (!project) return null;
    Object.assign(project, patch);
    if (!project.memberIds.includes(project.managerId)) {
      project.memberIds.push(project.managerId);
    }
    this.save();
    return project;
  },

  /* ---------- Задачи ---------- */

  createTask(data) {
    this.state.nextTaskSeq += 1;
    const task = {
      id: 'SMH-' + this.state.nextTaskSeq,
      projectId: data.projectId,
      title: data.title.trim(),
      description: (data.description || '').trim(),
      status: data.status || 'backlog',
      priority: data.priority || 'medium',
      assigneeId: data.assigneeId,
      reporterId: data.reporterId,
      createdAt: new Date().toISOString(),
      dueDate: data.dueDate || '',
      tags: data.tags || [],
      attachments: data.attachments || [],
      comments: [],
      history: [],
    };
    this.addHistory(task, 'создал(а) задачу');
    this.state.tasks.push(task);
    this.save();

    // Уведомление исполнителю
    if (task.assigneeId && task.assigneeId !== task.reporterId) {
      this.notify(task.assigneeId, 'assigned',
        'Вам назначена задача «' + task.title + '»', task.id);
      this.save();
    }
    return task;
  },

  updateTask(id, patch) {
    const task = this.getTask(id);
    if (!task) return null;
    const me = this.currentUser();

    if ('dueDate' in patch && patch.dueDate !== task.dueDate) {
      const old = task.dueDate || 'не указан';
      task.dueDate = patch.dueDate;
      this.addHistory(task, 'изменил(а) дедлайн: ' + old + ' → ' + (patch.dueDate || 'не указан'));
      if (task.assigneeId && task.assigneeId !== me.id) {
        this.notify(task.assigneeId, 'deadline',
          'Срок задачи «' + task.title + '» изменён на ' + (patch.dueDate || 'не указан'), task.id);
      }
    }
    if ('assigneeId' in patch && patch.assigneeId !== task.assigneeId) {
      task.assigneeId = patch.assigneeId;
      const who = this.getUser(patch.assigneeId);
      this.addHistory(task, 'назначил(а) исполнителем: ' + this.fullName(who));
      if (patch.assigneeId && patch.assigneeId !== me.id) {
        this.notify(patch.assigneeId, 'assigned',
          'Вам назначена задача «' + task.title + '»', task.id);
      }
    }
    if ('priority' in patch && patch.priority !== task.priority) {
      task.priority = patch.priority;
      this.addHistory(task, 'изменил(а) приоритет на «' + priorityLabel(patch.priority) + '»');
    }
    if ('title' in patch && patch.title !== task.title) {
      task.title = patch.title.trim();
      this.addHistory(task, 'изменил(а) название задачи');
    }
    if ('description' in patch && patch.description !== task.description) {
      task.description = patch.description;
      this.addHistory(task, 'изменил(а) описание');
    }
    if ('projectId' in patch && patch.projectId !== task.projectId) {
      task.projectId = patch.projectId;
      this.addHistory(task, 'перенёс(а) задачу в другой проект');
    }
    if ('reporterId' in patch && patch.reporterId !== task.reporterId) {
      task.reporterId = patch.reporterId;
      this.addHistory(task, 'изменил(а) постановщика');
    }
    if ('tags' in patch) {
      task.tags = patch.tags || [];
      this.addHistory(task, 'обновил(а) теги');
    }
    if ('attachments' in patch) {
      task.attachments = patch.attachments || [];
      this.addHistory(task, 'обновил(а) вложения');
    }
    this.save();
    return task;
  },

  /** Перемещение задачи между статусами (Kanban) */
  moveTask(id, status) {
    const task = this.getTask(id);
    if (!task || task.status === status) return task;
    const old = statusLabel(task.status);
    task.status = status;
    this.addHistory(task, 'перевёл(а) задачу из «' + old + '» в «' + statusLabel(status) + '»');

    const me = this.currentUser();
    // Уведомляем постановщика (если это не он сам) и исполнителя
    if (task.reporterId && task.reporterId !== me.id) {
      this.notify(task.reporterId, 'status',
        'Статус задачи «' + task.title + '» изменён на «' + statusLabel(status) + '»', task.id);
    }
    if (task.assigneeId && task.assigneeId !== me.id && task.assigneeId !== task.reporterId) {
      this.notify(task.assigneeId, 'status',
        'Статус вашей задачи «' + task.title + '» изменён на «' + statusLabel(status) + '»', task.id);
    }
    this.save();
    return task;
  },

  /* ---------- Комментарии ---------- */

  addComment(taskId, text) {
    const task = this.getTask(taskId);
    const me = this.currentUser();
    if (!task || !me || !text.trim()) return null;
    this.state.nextCommentSeq += 1;
    const comment = {
      id: 'c' + this.state.nextCommentSeq,
      userId: me.id,
      text: text.trim(),
      createdAt: new Date().toISOString(),
      editedAt: null,
    };
    task.comments.push(comment);
    this.addHistory(task, 'оставил(а) комментарий');

    // Уведомляем участников задачи о новом комментарии
    [task.assigneeId, task.reporterId].forEach((uid) => {
      if (uid && uid !== me.id) {
        this.notify(uid, 'comment',
          this.fullName(me) + ' оставил(а) комментарий в задаче «' + task.title + '»', task.id);
      }
    });
    this.save();
    return comment;
  },

  editComment(taskId, commentId, text) {
    const task = this.getTask(taskId);
    if (!task) return;
    const c = task.comments.find((x) => x.id === commentId);
    if (!c || !text.trim()) return;
    c.text = text.trim();
    c.editedAt = new Date().toISOString();
    this.save();
  },

  deleteComment(taskId, commentId) {
    const task = this.getTask(taskId);
    if (!task) return;
    task.comments = task.comments.filter((x) => x.id !== commentId);
    this.addHistory(task, 'удалил(а) комментарий');
    this.save();
  },
};

/* ---------- Вспомогательные функции дат ---------- */

function todayStr() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + day;
}

/** Локальная дата из ISO-строки в формате YYYY-MM-DD */
function localDateStr(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return String(iso).slice(0, 10);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + day;
}

function addDaysStr(dateStr, days) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + day;
}

/** «03.12.2026» */
function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const parts = String(dateStr).slice(0, 10).split('-');
  if (parts.length !== 3) return dateStr;
  return parts[2] + '.' + parts[1] + '.' + parts[0];
}

/** «3 декабря» или «3 дек» */
function fmtDateShort(dateStr) {
  if (!dateStr) return '—';
  const months = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const d = new Date(String(dateStr).slice(0, 10) + 'T00:00:00');
  if (isNaN(d)) return dateStr;
  return d.getDate() + ' ' + months[d.getMonth()];
}

/** «3 декабря 2026, 14:30» для datetime ISO */
function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return fmtDate(iso) + ', ' + hh + ':' + mm;
}

/** Человекочитаемое «2 часа назад» */
function timeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'только что';
  if (min < 60) return min + ' мин назад';
  const h = Math.floor(min / 60);
  if (h < 24) return h + ' ч назад';
  const d = Math.floor(h / 24);
  if (d < 30) return d + ' дн назад';
  return fmtDate(iso);
}
