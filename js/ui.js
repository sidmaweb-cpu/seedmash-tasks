/* ============================================================
   ui.js — вспомогательные функциры интерфейса:
   экранирование, аватары, бейджи, модальные окна, тосты
   ============================================================ */

const UI = {

  /** Экранирование HTML (защита от вставки кода) */
  esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  /** HTML аватара: фото пользователя или инициалы на градиенте */
  avatar(user, size) {
    size = size || 32;
    const style = 'width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.4) + 'px';
    if (!user) {
      return '<span class="avatar avatar-empty" style="' + style + '">?</span>';
    }
    if (user.avatar) {
      return '<img class="avatar" style="' + style + '" src="' + user.avatar + '" alt="' +
        this.esc(Store.fullName(user)) + '">';
    }
    return '<span class="avatar avatar-initials" style="' + style + '">' +
      this.esc(Store.initials(user)) + '</span>';
  },

  /** Цветовая метка приоритета */
  priorityBadge(priority) {
    return '<span class="pill pill-priority-' + priority + '">' +
      this.esc(priorityLabel(priority)) + '</span>';
  },

  /** Цветовая метка статуса задачи */
  statusBadge(status) {
    return '<span class="pill pill-status-' + status + '">' +
      this.esc(statusLabel(status)) + '</span>';
  },

  /** Цветовая метка статуса проекта */
  projectStatusBadge(status) {
    return '<span class="pill pill-pstatus-' + status + '">' +
      this.esc(projectStatusLabel(status)) + '</span>';
  },

  roleBadge(role) {
    const cls = role === 'admin' ? 'pill-admin' : (role === 'manager' ? 'pill-manager' : 'pill-employee');
    return '<span class="pill ' + cls + '">' + this.esc(roleLabel(role)) + '</span>';
  },

  /** Бейдж количества комментариев / вложений */
  countBadge(icon, count) {
    if (!count) return '';
    return '<span class="mini-badge" title="' + icon + '">' + icon + ' ' + count + '</span>';
  },

  /* ---------- Тосты (краткие сообщения) ---------- */

  toast(text, type) {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'info');
    el.textContent = text;
    root.appendChild(el);
    setTimeout(() => el.classList.add('show'), 10);
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 300);
    }, 3000);
  },

  /* ---------- Модальные окна ---------- */

  /**
   * Открыть модальное окно.
   * opts: { title, body (HTML), wide, onMount(root), onSubmit(form) }
   * Если передан onSubmit — в окне рендерится <form>.
   */
  modal(opts) {
    const root = document.getElementById('modal-root');
    const overlay = document.getElementById('overlay');
    root.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'modal' + (opts.wide ? ' modal-wide' : '');

    const inner =
      '<div class="modal-head">' +
        '<h3>' + this.esc(opts.title) + '</h3>' +
        '<button type="button" class="icon-btn modal-close" aria-label="Закрыть">✕</button>' +
      '</div>' +
      '<div class="modal-body"></div>';

    wrap.innerHTML = inner;
    const body = wrap.querySelector('.modal-body');

    if (opts.onSubmit) {
      const form = document.createElement('form');
      form.noValidate = true;
      form.innerHTML = opts.body;
      body.appendChild(form);
    } else {
      body.innerHTML = opts.body;
    }

    root.appendChild(wrap);
    overlay.classList.remove('hidden');
    document.body.classList.add('modal-open');

    const close = () => this.closeModal();
    wrap.querySelector('.modal-close').addEventListener('click', close);
    overlay.onclick = close;

    if (opts.onSubmit) {
      const form = wrap.querySelector('form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const err = opts.onSubmit(form);
        if (err) {
          let box = form.querySelector('.form-error');
          if (!box) {
            box = document.createElement('div');
            box.className = 'form-error';
            form.prepend(box);
          }
          box.textContent = err;
          box.classList.remove('hidden');

          // Курсор — в первое незаполненное обязательное поле,
          // чтобы пользователь сразу видел, куда вводить данные
          const empty = Array.from(form.querySelectorAll('[required]'))
            .find((f) => !String(f.value || '').trim());
          form.querySelectorAll('.input-invalid').forEach((f) => f.classList.remove('input-invalid'));
          const target = empty || form.querySelector('input, textarea, select');
          if (target) {
            target.classList.add('input-invalid');
            target.focus();
            try { target.scrollIntoView({ block: 'center' }); } catch (e2) {}
          }
        } else {
          this.closeModal();
        }
      });
    }

    // При открытии сразу ставим курсор в первое поле ввода
    const firstField = wrap.querySelector('form input, form textarea, form select') ||
                       wrap.querySelector('input, textarea, select');
    if (firstField && !firstField.disabled) {
      setTimeout(() => { try { firstField.focus(); } catch (e) {} }, 0);
    }

    // Подсветка снимается, как только пользователь начал вводить
    wrap.addEventListener('input', (e) => {
      if (e.target && e.target.classList) e.target.classList.remove('input-invalid');
    });

    // Закрытие по Escape
    this._escHandler = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', this._escHandler);

    if (opts.onMount) opts.onMount(wrap);
    return wrap;
  },

  closeModal() {
    document.getElementById('modal-root').innerHTML = '';
    document.getElementById('overlay').classList.add('hidden');
    document.body.classList.remove('modal-open');
    if (this._escHandler) {
      document.removeEventListener('keydown', this._escHandler);
      this._escHandler = null;
    }
  },

  /** Простое окно подтверждения действия */
  confirm(title, text, onYes) {
    this.modal({
      title,
      body: '<p class="confirm-text">' + this.esc(text) + '</p>' +
            '<div class="form-actions">' +
              '<button type="button" class="btn btn-ghost" data-close>Отмена</button>' +
              '<button type="submit" class="btn btn-danger">Да, продолжить</button>' +
            '</div>',
      onMount(wrap) {
        wrap.querySelector('[data-close]').addEventListener('click', () => UI.closeModal());
      },
      onSubmit() { onYes(); return null; },
    });
  },

  /** Выпадающий список (select) из массива {id,label} */
  select(name, items, value, attrs) {
    const options = items.map((it) =>
      '<option value="' + this.esc(it.id) + '"' + (it.id === value ? ' selected' : '') + '>' +
      this.esc(it.label) + '</option>'
    ).join('');
    return '<select name="' + name + '" ' + (attrs || '') + '>' + options + '</select>';
  },

  /** Селект исполнителей/участников */
  userSelect(name, users, value, attrs) {
    const options = users.map((u) =>
      '<option value="' + u.id + '"' + (u.id === value ? ' selected' : '') + '>' +
      this.esc(Store.fullName(u)) + ' — ' + this.esc(u.position || '') + '</option>'
    ).join('');
    return '<select name="' + name + '" ' + (attrs || '') + '>' + options + '</select>';
  },

  /** Пустое состояние раздела */
  empty(text, icon) {
    return '<div class="empty-state"><div class="empty-icon">' + (icon || '📭') + '</div>' +
      '<p>' + this.esc(text) + '</p></div>';
  },
};
