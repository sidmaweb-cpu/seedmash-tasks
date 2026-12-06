/* ============================================================
   seed.js — демонстрационные данные для Seedmash Tasks
   Даты считаются относительно «сегодня», чтобы в демо всегда
   были и просроченные задачи, и ближайшие дедлайны.
   ============================================================ */

/** Дата со смещением в днях, формат YYYY-MM-DD */
function dayOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Дата и время со смещением в днях и часах, формат ISO */
function timeOffset(days, hours) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(d.getHours() + (hours || 0));
  return d.toISOString();
}

/** Возвращает полный набор демоданных (используется при первом запуске) */
function buildSeedData() {
  const users = [
    { id: 'u1', email: 'admin@seedmash.ru',  password: 'admin2026',  firstName: 'Анна',     lastName: 'Смирнова', position: 'Операционный директор',   role: 'admin',    avatar: null },
    { id: 'u2', email: 'max@seedmash.ru',    password: 'max2026',    firstName: 'Максим',   lastName: 'Иванов',   position: 'Руководитель проекта',    role: 'manager',  avatar: null },
    { id: 'u3', email: 'elena@seedmash.ru',  password: 'elena2026',  firstName: 'Елена',    lastName: 'Кузнецова', position: 'Дизайнер',               role: 'employee', avatar: null },
    { id: 'u4', email: 'ilya@seedmash.ru',   password: 'ilya2026',   firstName: 'Илья',     lastName: 'Попов',    position: 'Frontend-разработчик',    role: 'employee', avatar: null },
    { id: 'u5', email: 'victor@seedmash.ru', password: 'victor2026', firstName: 'Виктор',   lastName: 'Соколов',  position: 'Backend-разработчик',     role: 'employee', avatar: null },
    { id: 'u6', email: 'olga@seedmash.ru',   password: 'olga2026',   firstName: 'Ольга',    lastName: 'Новикова', position: 'Маркетолог',              role: 'manager',  avatar: null },
    { id: 'u7', email: 'dmitry@seedmash.ru', password: 'dmitry2026', firstName: 'Дмитрий',  lastName: 'Михайлов', position: 'Тестировщик',            role: 'employee', avatar: null },
    { id: 'u8', email: 'maria@seedmash.ru',  password: 'maria2026',  firstName: 'Мария',    lastName: 'Волкова',  position: 'Аналитик',                role: 'employee', avatar: null },
  ];

  const projects = [
    {
      id: 'p1',
      name: 'Сайт для клиента «GreenStone»',
      description: 'Разработка и запуск корпоративного сайта клиента: дизайн, вёрстка, интеграции, приёмка.',
      managerId: 'u2',
      memberIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u7', 'u8'],
      startDate: dayOffset(-45),
      dueDate: dayOffset(25),
      status: 'active',
      allowEmployeeCreate: true,
      createdAt: timeOffset(-45, 0),
    },
    {
      id: 'p2',
      name: 'Запуск рекламной кампании Seedmash',
      description: 'Медиаплан, креативы и запуск рекламной кампании для привлечения клиентов компании.',
      managerId: 'u6',
      memberIds: ['u1', 'u3', 'u6', 'u8'],
      startDate: dayOffset(-20),
      dueDate: dayOffset(20),
      status: 'active',
      allowEmployeeCreate: false,
      createdAt: timeOffset(-20, 0),
    },
    {
      id: 'p3',
      name: 'Внутренняя автоматизация отдела продаж',
      description: 'Автоматизация воронки продаж и отчётности: интеграция с 1С, почтой и аналитикой.',
      managerId: 'u2',
      memberIds: ['u1', 'u2', 'u4', 'u5', 'u7', 'u8'],
      startDate: dayOffset(-70),
      dueDate: dayOffset(30),
      status: 'paused',
      allowEmployeeCreate: false,
      createdAt: timeOffset(-70, 0),
    },
  ];

  /* Каждая задача: проект, название, статус, приоритет,
     исполнитель, постановщик, дедлайн (смещение в днях), описание, теги */
  const taskRows = [
    // --- Проект 1: сайт GreenStone ---
    ['p1', 'Настроить структуру страниц сайта', 'done', 'high', 'u4', 'u2', -20, 'Карта сайта, разделы и навигация согласованы с клиентом.', ['frontend']],
    ['p1', 'Подготовить макет главной страницы', 'done', 'medium', 'u3', 'u2', -15, 'Макет в Figma, три варианта hero-блоков.', ['дизайн']],
    ['p1', 'Развернуть базу данных и миграции', 'done', 'high', 'u5', 'u2', -10, 'Схема БД, миграции, наполнение демо-данными.', ['backend']],
    ['p1', 'Реализовать секцию «Услуги»', 'review', 'high', 'u4', 'u2', 1, 'Вёрстка секции по макету, адаптив для мобильных.', ['frontend']],
    ['p1', 'Интегрировать форму обратной связи с CRM', 'in_progress', 'critical', 'u5', 'u2', -1, 'Отправка заявок в CRM, обработка ошибок и дублей.', ['backend', 'интеграции']],
    ['p1', 'Дизайн каталога продукции', 'in_progress', 'high', 'u3', 'u2', 3, 'Карточки товаров, фильтры, состояния пустого списка.', ['дизайн']],
    ['p1', 'Верстать страницу «О компании»', 'in_progress', 'medium', 'u4', 'u2', 5, 'Адаптивная вёрстка, блоки с историями и командой.', ['frontend']],
    ['p1', 'Собрать требования к личному кабинету', 'planned', 'medium', 'u8', 'u2', 7, 'Интервью с клиентом, описание сценариев и полей.', ['аналитика']],
    ['p1', 'Подготовить чек-лист приёмки сайта', 'planned', 'low', 'u7', 'u2', 9, 'Список проверок перед сдачей проекта клиенту.', ['QA']],
    ['p1', 'Оценить этап интеграции с платежами', 'backlog', 'low', 'u2', 'u2', 14, 'Предварительная оценка работ по платёжному шлюзу.', ['оценка']],
    ['p1', 'Проверить форму регистрации на мобильных', 'in_progress', 'high', 'u7', 'u2', 2, 'Проверка на реальных устройствах, браузеры iOS/Android.', ['QA']],
    ['p1', 'Подключить шрифты и иконки', 'done', 'medium', 'u4', 'u2', -6, 'Оптимизация загрузки, подключение иконок.', ['frontend']],
    ['p1', 'Согласовать баннеры с клиентом', 'review', 'medium', 'u3', 'u2', 0, 'Отправить варианты, получить обратную связь.', ['дизайн']],
    ['p1', 'Настроить автодеплой на тестовый сервер', 'backlog', 'medium', 'u5', 'u2', 12, 'CI-пайплайн, деплой по коммитам в ветку test.', ['backend']],

    // --- Проект 2: рекламная кампания ---
    ['p2', 'Запустить таргет рекламной кампании', 'in_progress', 'critical', 'u6', 'u1', 2, 'Запуск объявлений в сетях, контроль ставок и бюджета.', ['реклама']],
    ['p2', 'Подготовить медиаплан на декабрь', 'in_progress', 'high', 'u8', 'u6', -2, 'Распределение бюджета по каналам и неделям.', ['медиаплан']],
    ['p2', 'Создать креативы для соцсетей', 'planned', 'high', 'u3', 'u6', 4, 'Баннеры и видео для VK и Telegram-каналов.', ['дизайн']],
    ['p2', 'Сегментировать целевую аудиторию', 'done', 'medium', 'u6', 'u1', -8, 'Сегменты по отраслям и размеру компании.', ['аналитика']],
    ['p2', 'Собрать аналитику прошлой кампании', 'done', 'high', 'u8', 'u6', -5, 'Отчёт по CTR, CPL и конверсиям прошлого запуска.', ['аналитика']],
    ['p2', 'Согласовать бюджет кампании', 'review', 'high', 'u6', 'u1', 1, 'Итоговая таблица бюджета на утверждение.', ['бюджет']],
    ['p2', 'Дизайн лендинга акции', 'in_progress', 'medium', 'u3', 'u6', 6, 'Лендинг акции, форма заявки, мобильная версия.', ['дизайн']],
    ['p2', 'Проработать идею вебинара', 'backlog', 'low', 'u6', 'u6', 10, 'Тема, спикер, сценарий вебинара как канала привлечения.', ['контент']],
    ['p2', 'Настроить события в аналитике', 'planned', 'medium', 'u8', 'u6', 3, 'События целей веб-аналитике для оценки кампании.', ['аналитика']],
    ['p2', 'Утвердить стратегию запуска', 'in_progress', 'high', 'u1', 'u6', -1, 'Финальное утверждение стратегии и этапов запуска.', ['стратегия']],

    // --- Проект 3: автоматизация продаж ---
    ['p3', 'Спроектировать схему интеграции с 1С', 'in_progress', 'high', 'u5', 'u2', 4, 'Обмен данными, регламенты синхронизации.', ['backend', 'интеграции']],
    ['p3', 'Согласовать автоматизацию воронки продаж', 'planned', 'critical', 'u2', 'u1', 8, 'Согласование процессов с руководителем продаж.', ['процессы']],
    ['p3', 'Исследовать API почтового сервиса', 'backlog', 'medium', 'u5', 'u2', 15, 'Возможности отправки и обработки писем.', ['исследование']],
    ['p3', 'Провести интервью с отделом продаж', 'done', 'medium', 'u8', 'u2', -12, '5 интервью, сводка болей и запросов.', ['аналитика']],
    ['p3', 'Написать тесты для модуля отчётов', 'review', 'high', 'u4', 'u2', 1, 'Юнит- и интеграционные тесты модуля отчётов.', ['тесты']],
    ['p3', 'Прототипировать автогенерацию отчётов', 'in_progress', 'medium', 'u7', 'u2', -4, 'Прототип регулярных отчётов по продажам.', ['прототип']],
  ];

  let seq = 0;
  const tasks = taskRows.map((row) => {
    seq += 1;
    const [projectId, title, status, priority, assigneeId, reporterId, due, description, tags] = row;
    const createdDays = due > 0 ? -Math.min(20, 30 - due) : due - 10;
    return {
      id: 'SMH-' + seq,
      projectId,
      title,
      description,
      status,
      priority,
      assigneeId,
      reporterId,
      createdAt: timeOffset(createdDays, 9),
      dueDate: dayOffset(due),
      tags: tags.slice(),
      attachments: [],
      comments: [],
      history: [
        { id: 'h' + seq + '-0', at: timeOffset(createdDays, 9), by: reporterId, text: 'создал(а) задачу' },
      ],
    };
  });

  const byId = (id) => tasks.find((t) => t.id === id);

  /* Комментарии к некоторым задачам */
  const commentRows = [
    ['SMH-5', 'u2', 'Клиент ждёт эту интеграцию до конца недели, приоритет — критический.', -1, -3],
    ['SMH-5', 'u5', 'Проблема с API CRM: лимит запросов. Ищу обход через очередь.', 0, -5],
    ['SMH-5', 'u4', 'У нас на тесте форма уже отправляет заявки, можно подключать.', 0, -2],
    ['SMH-4', 'u4', 'Вёрстка готова, отправил на проверку в статус «На проверке».', 0, -6],
    ['SMH-4', 'u2', 'Проверю сегодня вечером, адаптив посмотри на iPhone SE.', 0, -3],
    ['SMH-13', 'u3', 'Отправила клиенту два варианта баннеров, жду ответ.', -1, -4],
    ['SMH-15', 'u6', 'Кампания запущена на тестовый бюджет, следим за ставками.', -1, -2],
    ['SMH-15', 'u1', 'Отлично. Через два дня смотрим первые результаты.', 0, -1],
    ['SMH-16', 'u8', 'Медиаплан почти готов, нужна проверка бюджета по каналам.', -2, -7],
    ['SMH-24', 'u1', 'Стратегия требует правок по креативам, обсудим на созвоне.', -1, -5],
    ['SMH-30', 'u7', 'Прототип работает на демо-данных, нужен доступ к продажным.', -4, -3],
    ['SMH-30', 'u2', 'Доступ запросил у ИТ, сегодня дадут.', -3, -1],
  ];
  let cSeq = 0;
  commentRows.forEach(([taskId, userId, text, days, hours]) => {
    const task = byId(taskId);
    if (!task) return;
    cSeq += 1;
    task.comments.push({
      id: 'c' + cSeq,
      userId,
      text,
      createdAt: timeOffset(days, hours),
      editedAt: null,
    });
    task.history.push({
      id: 'h' + taskId + '-c' + cSeq,
      at: timeOffset(days, hours),
      by: userId,
      text: 'оставил(а) комментарий',
    });
  });

  /* Дополнительная история изменений */
  const historyRows = [
    ['SMH-5', 'u2', 'изменил(а) приоритет на «Критический»', -2, -4],
    ['SMH-5', 'u2', 'изменил(а) срок на ' + dayOffset(-1), -2, -3],
    ['SMH-4', 'u4', 'перевёл(а) задачу в статус «На проверке»', 0, -6],
    ['SMH-12', 'u4', 'перевёл(а) задачу в статус «Выполнено»', -6, -2],
    ['SMH-3', 'u5', 'перевёл(а) задачу в статус «Выполнено»', -10, -5],
    ['SMH-16', 'u6', 'изменил(а) срок на ' + dayOffset(-2), -3, -2],
    ['SMH-6', 'u3', 'взял(а) задачу в работу', -4, -1],
    ['SMH-29', 'u4', 'перевёл(а) задачу в статус «На проверке»', -1, -3],
    ['SMH-11', 'u7', 'перевёл(а) задачу в статус «В работе»', -3, -4],
    ['SMH-24', 'u1', 'изменил(а) приоритет на «Высокий»', -3, -6],
  ];
  let hSeq = 0;
  historyRows.forEach(([taskId, userId, text, days, hours]) => {
    const task = byId(taskId);
    if (!task) return;
    hSeq += 1;
    task.history.push({ id: 'hx' + hSeq, at: timeOffset(days, hours), by: userId, text });
  });

  /* Вложения-ссылки к некоторым задачам */
  const attachRows = [
    ['SMH-6', 'Макет каталога (Figma)', 'https://www.figma.com/'],
    ['SMH-16', 'Медиаплан (таблица)', 'https://docs.google.com/'],
    ['SMH-25', 'Схема интеграции (draw.io)', 'https://app.diagrams.net/'],
  ];
  attachRows.forEach(([taskId, name, url], i) => {
    const task = byId(taskId);
    if (!task) return;
    task.attachments.push({ id: 'a' + (i + 1), name, url });
  });

  /* Стартовые уведомления */
  const notifications = [
    { id: 'n1', userId: 'u5', type: 'overdue',    taskId: 'SMH-5',  text: 'Задача «Интегрировать форму обратной связи с CRM» стала просроченной', createdAt: timeOffset(0, -6), read: false },
    { id: 'n2', userId: 'u8', type: 'overdue',    taskId: 'SMH-16', text: 'Задача «Подготовить медиаплан на декабрь» стала просроченной', createdAt: timeOffset(0, -5), read: false },
    { id: 'n3', userId: 'u1', type: 'overdue',    taskId: 'SMH-24', text: 'Задача «Утвердить стратегию запуска» стала просроченной', createdAt: timeOffset(0, -4), read: false },
    { id: 'n4', userId: 'u4', type: 'assigned',   taskId: 'SMH-4',  text: 'Вам назначена задача «Реализовать секцию «Услуги»»', createdAt: timeOffset(-1, -2), read: false },
    { id: 'n5', userId: 'u4', type: 'comment',    taskId: 'SMH-4',  text: 'Максим Иванов оставил(а) комментарий в задаче «Реализовать секцию «Услуги»»', createdAt: timeOffset(0, -3), read: false },
    { id: 'n6', userId: 'u6', type: 'deadline',   taskId: 'SMH-20', text: 'Приближается дедлайн: «Согласовать бюджет кампании»', createdAt: timeOffset(0, -8), read: true },
    { id: 'n7', userId: 'u3', type: 'status',     taskId: 'SMH-13', text: 'Статус задачи «Согласовать баннеры с клиентом» изменён на «На проверке»', createdAt: timeOffset(-1, -4), read: true },
    { id: 'n8', userId: 'u5', type: 'deadline',   taskId: 'SMH-25', text: 'Приближается дедлайн: «Спроектировать схему интеграции с 1С»', createdAt: timeOffset(-1, -1), read: false },
  ];

  return {
    version: 1,
    users,
    projects,
    tasks,
    notifications,
    nextTaskSeq: seq,
    nextCommentSeq: cSeq,
    nextAttachSeq: attachRows.length,
    nextNotifSeq: notifications.length,
    seededAt: new Date().toISOString(),
  };
}
