/* ============================================================
   app.js — запуск приложения, авторизация, роутинг,
   боковое меню, глобальный поиск, уведомления, тема
   ============================================================ */

const App = {

  /* ---------- Запуск ---------- */

  init() {
    Store.load();

    // Обработчики экрана входа
    document.getElementById('toggle-password').addEventListener('click', () => {
      const input = document.getElementById('login-password');
      input.type = input.type === 'password' ? 'text' : 'password';
    });

    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.tryLogin();
    });

    // Оболочка приложения
    document.getElementById('menu-btn').addEventListener('click', () => this.toggleSidebar());
    document.getElementById('overlay').addEventListener('click', () => this.closeSidebar());

    document.getElementById('bell-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleBell();
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.bell-wrap')) this.closeBell();
      if (!e.target.closest('.search-box')) this.closeSearch();
    });

    document.getElementById('avatar-btn').addEventListener('click', () => {
      location.hash = '#/profile';
    });

    this.bindGlobalSearch();

    window.addEventListener('hashchange', () => this.route());

    // Первичный вход
    if (Store.getSessionUserId() && Store.currentUser()) {
      this.enterApp();
    } else {
      this.showLogin();
    }
  },

  /* ---------- Авторизация ---------- */

  showLogin() {
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('app').classList.add('hidden');
    document.getElementById('login-email').focus();
  },

  tryLogin() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const err = document.getElementById('login-error');
    const user = Store.getUserByEmail(email);

    if (!user || user.password !== password) {
      err.classList.remove('hidden');
      return;
    }
    err.classList.add('hidden');
    Store.login(user);
    this.enterApp();
  },

  enterApp() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    this.applyTheme();
    Store.checkDeadlines();
    this.refreshShell();
    if (!location.hash) location.hash = '#/home';
    this.route();
  },

  logout() {
    Store.logout();
    location.hash = '';
    this.closeSidebar();
    this.showLogin();
  },

  /* ---------- Тема ---------- */

  applyTheme() {
    const me = Store.currentUser();
    document.documentElement.setAttribute('data-theme', me && me.theme === 'dark' ? 'dark' : 'light');
  },

  /* ---------- Оболочка (меню, аватар, колокольчик) ---------- */

  refreshShell() {
    const me = Store.currentUser();
    if (!me) return;

    const items = [
      { href: '#/home',          label: 'Главная',       icon: '🏠' },
      { href: '#/tasks',         label: 'Мои задачи',    icon: '✅' },
      { href: '#/projects',      label: 'Проекты',       icon: '📁' },
      { href: '#/team',          label: 'Команда',       icon: '👥' },
      { href: '#/notifications', label: 'Уведомления',   icon: '🔔' },
      { href: '#/profile',       label: 'Профиль',       icon: '⚙️' },
    ];
    if (me.role === 'admin') {
      items.splice(5, 0, { href: '#/admin/users', label: 'Пользователи', icon: '🛡' });
    }

    document.getElementById('sidebar-nav').innerHTML = items.map((i) =>
      '<a class="nav-item" href="' + i.href + '" data-nav="' + i.href + '">' +
        '<span class="nav-icon">' + i.icon + '</span>' + i.label +
      '</a>').join('');

    document.getElementById('sidebar-footer').innerHTML =
      '<div class="sf-user">' + UI.avatar(me, 36) +
        '<span><strong>' + UI.esc(Store.fullName(me)) + '</strong>' +
        '<em>' + UI.esc(roleLabel(me.role)) + '</em></span></div>' +
      '<button class="btn btn-ghost btn-block" id="logout-btn">Выйти</button>';

    document.getElementById('logout-btn').addEventListener('click', () => this.logout());

    document.getElementById('avatar-btn').innerHTML = UI.avatar(me, 32);

    this.updateBell();
    this.updateNavActive();
  },

  updateBell() {
    const me = Store.currentUser();
    if (!me) return;
    const count = Store.unreadCount(me.id);
    const badge = document.getElementById('bell-badge');
    badge.textContent = count > 99 ? '99+' : count;
    badge.classList.toggle('hidden', count === 0);
  },

  toggleBell() {
    const dd = document.getElementById('bell-dropdown');
    if (dd.classList.contains('hidden')) this.openBell();
    else this.closeBell();
  },

  openBell() {
    const me = Store.currentUser();
    const dd = document.getElementById('bell-dropdown');
    const list = Store.notificationsOf(me.id).slice(0, 6);

    dd.innerHTML =
      '<div class="bell-head"><strong>Уведомления</strong>' +
        '<button class="btn btn-ghost btn-sm" id="bell-read-all">Прочитать все</button></div>' +
      (list.length
        ? list.map((n) =>
            '<a class="bell-item' + (n.read ? '' : ' bell-unread') + '" href="#/task/' + (n.taskId || '') + '" data-bell="' + n.id + '">' +
              '<span>' + (NOTIF_ICONS[n.type] || '🔔') + '</span>' +
              '<span class="bi-text">' + UI.esc(n.text) +
                '<em>' + UI.esc(timeAgo(n.createdAt)) + '</em></span>' +
            '</a>').join('')
        : '<div class="bell-empty">Нет уведомлений</div>') +
      '<a class="bell-all" href="#/notifications">Все уведомления →</a>';

    dd.classList.remove('hidden');

    dd.querySelectorAll('[data-bell]').forEach((a) => {
      a.addEventListener('click', () => {
        Store.markNotificationRead(a.getAttribute('data-bell'));
        this.updateBell();
        this.closeBell();
      });
    });

    const ra = dd.querySelector('#bell-read-all');
    if (ra) ra.addEventListener('click', (e) => {
      e.stopPropagation();
      Store.markAllNotificationsRead(me.id);
      this.updateBell();
      this.openBell();
    });

    dd.querySelectorAll('.bell-all').forEach((a) => a.addEventListener('click', () => this.closeBell()));
  },

  closeBell() {
    document.getElementById('bell-dropdown').classList.add('hidden');
  },

  /* ---------- Глобальный поиск ---------- */

  bindGlobalSearch() {
    const input = document.getElementById('global-search');
    let timer = null;

    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => this.runSearch(input.value), 250);
    });
    input.addEventListener('focus', () => {
      if (input.value.trim()) this.runSearch(input.value);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeSearch();
      if (e.key === 'Enter') {
        const first = document.querySelector('#search-results .sr-item');
        if (first) first.click();
      }
    });
  },

  runSearch(query) {
    const box = document.getElementById('search-results');
    const q = query.trim().toLowerCase();
    if (!q) { this.closeSearch(); return; }

    const me = Store.currentUser();

    const tasks = Store.tasks().filter((t) => {
      const p = Store.getProject(t.projectId);
      return p && Store.canSeeProject(p, me) &&
        (t.title.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
    }).slice(0, 6);

    const projects = Store.projects().filter(
      (p) => Store.canSeeProject(p, me) && p.name.toLowerCase().includes(q)
    ).slice(0, 5);

    const users = Store.users().filter((u) =>
      Store.fullName(u).toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    ).slice(0, 5);

    if (!tasks.length && !projects.length && !users.length) {
      box.innerHTML = '<div class="sr-empty">Ничего не найдено</div>';
      box.classList.remove('hidden');
      return;
    }

    const group = (title, items) => items.length
      ? '<div class="sr-group"><div class="sr-title">' + title + '</div>' + items.join('') + '</div>'
      : '';

    box.innerHTML =
      group('Задачи', tasks.map((t) =>
        '<a class="sr-item" href="#/task/' + t.id + '">' +
          '<span class="sr-key">' + UI.esc(t.id) + '</span>' +
          '<span class="sr-name">' + UI.esc(t.title) + '</span></a>')) +
      group('Проекты', projects.map((p) =>
        '<a class="sr-item" href="#/project/' + p.id + '">' +
          '<span class="sr-key">📁</span>' +
          '<span class="sr-name">' + UI.esc(p.name) + '</span></a>')) +
      group('Сотрудники', users.map((u) =>
        '<a class="sr-item" href="#/team" data-emp="' + u.id + '">' +
          '<span class="sr-key">' + UI.esc(Store.initials(u)) + '</span>' +
          '<span class="sr-name">' + UI.esc(Store.fullName(u)) + ' <em class="muted">' +
          UI.esc(u.email) + '</em></span></a>'));

    box.classList.remove('hidden');

    box.querySelectorAll('.sr-item').forEach((a) => {
      a.addEventListener('click', () => {
        this.closeSearch();
        input.value = '';
        const emp = a.getAttribute('data-emp');
        if (emp) setTimeout(() => openEmployeeCard(emp), 150);
      });
    });
  },

  closeSearch() {
    document.getElementById('search-results').classList.add('hidden');
  },

  /* ---------- Боковое меню (мобильное) ---------- */

  toggleSidebar() {
    const sb = document.getElementById('sidebar');
    const ov = document.getElementById('overlay');
    if (sb.classList.contains('open')) this.closeSidebar();
    else {
      sb.classList.add('open');
      if (document.getElementById('modal-root').innerHTML === '') ov.classList.remove('hidden');
    }
  },

  closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    if (document.getElementById('modal-root').innerHTML === '') {
      document.getElementById('overlay').classList.add('hidden');
    }
  },

  /* ---------- Роутинг ---------- */

  updateNavActive() {
    const hash = location.hash || '#/home';
    document.querySelectorAll('[data-nav]').forEach((a) => {
      const href = a.getAttribute('data-nav');
      const active = hash === href || (href !== '#/home' && hash.startsWith(href));
      a.classList.toggle('nav-active', active);
    });
  },

  /** Повторный рендер текущего экрана */
  rerender() {
    this.route();
  },

  route() {
    const me = Store.currentUser();
    if (!me) { this.showLogin(); return; }

    this.closeSidebar();
    this.closeBell();
    this.updateNavActive();

    const hash = location.hash || '#/home';
    const parts = hash.replace(/^#\//, '').split('/');
    const view = parts[0] || 'home';
    const param = parts[1] || null;
    const el = document.getElementById('view');

    let handled = true;
    try {
      switch (view) {
        case 'home':          Views.home(el); break;
        case 'tasks':         Views.myTasks(el); break;
        case 'projects':      Views.projects(el); break;
        case 'project':       Views.project(el, param); break;
        case 'task':          Views.taskPage(el, param); break;
        case 'team':          Views.team(el); break;
        case 'notifications': Views.notifications(el); break;
        case 'profile':       Views.profile(el); break;
        case 'admin':         Views.adminUsers(el); break;
        default:
          handled = false;
          location.hash = '#/home';
      }
    } catch (err) {
      console.error('Ошибка при отрисовке экрана:', err);
      el.innerHTML = '<div class="card"><div class="empty-state">' +
        '<div class="empty-icon">😵</div>' +
        '<p>Произошла ошибка при отрисовке экрана. Попробуйте обновить страницу.</p></div></div>';
    }
    if (handled) {
      el.scrollTop = 0;
      window.scrollTo(0, 0);
      this.updateBell();
    }
  },
};

/* Запуск при загрузке страницы */
document.addEventListener('DOMContentLoaded', () => App.init());
