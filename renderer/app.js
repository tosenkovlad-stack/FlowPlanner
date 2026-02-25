const STORAGE_KEY = 'flow-planner-state-v1';
const defaultState = {
  user: null,
  theme: 'dark',
  mobileMode: false,
  selectedDate: new Date().toISOString().slice(0, 10),
  dataByDate: {},
  weeklyMode: 'numerator',
  weeklySchedule: {
    numerator: {},
    denominator: {}
  }
};

const weekdayLabels = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const monthLabels = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const shortDay = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

let state = loadState();
let calendarCursor = new Date(state.selectedDate);

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return raw ? { ...defaultState, ...raw } : structuredClone(defaultState);
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getDayData(dateKey) {
  if (!state.dataByDate[dateKey]) {
    state.dataByDate[dateKey] = { affirmation: '', schedule: [], tasks: [], notes: [] };
  }
  return state.dataByDate[dateKey];
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function showModal({ title, fields, submitText = 'Save', onSubmit }) {
  const modal = document.getElementById('modal');
  modal.innerHTML = `
    <form method="dialog" class="modal-content">
      <h3>${title}</h3>
      ${fields
        .map(
          (f) => {
            if (f.type === 'select') {
              return `<label>${f.label}<select name="${f.name}" ${f.required ? 'required' : ''}>${(f.options || [])
                .map((opt) => `<option value="${opt.value}" ${opt.value === f.value ? 'selected' : ''}>${opt.label}</option>`)
                .join('')}</select></label>`;
            }
            return `<label>${f.label}<input name="${f.name}" type="${f.type || 'text'}" value="${f.value || ''}" ${f.required ? 'required' : ''} /></label>`;
          }
        )
        .join('')}
      <div class="modal-actions">
        <button type="button" id="modal-cancel" class="ghost">Cancel</button>
        <button type="submit" value="ok">${submitText}</button>
      </div>
    </form>
  `;
  const form = modal.querySelector('form');
  modal.showModal();
  modal.querySelector('#modal-cancel').onclick = () => modal.close();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const fd = new FormData(form);
    const payload = Object.fromEntries(fd.entries());
    onSubmit(payload);
    modal.close();
  });
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  document.body.classList.toggle('mobile-mode', !!state.mobileMode);
  if (window.desktopApi) {
    window.desktopApi.setTheme(state.theme === 'dark' ? 'dark' : 'light');
  }
}

function renderCalendar() {
  const root = document.getElementById('view-calendar');
  const y = calendarCursor.getFullYear();
  const m = calendarCursor.getMonth();
  const first = new Date(y, m, 1);
  const last = new Date(y, m + 1, 0);
  const pad = (first.getDay() + 6) % 7;
  const days = [];
  for (let i = 0; i < pad; i++) days.push('');
  for (let d = 1; d <= last.getDate(); d++) days.push(d);

  root.innerHTML = `
    <div class="panel">
      <div class="header-row">
        <button id="cal-prev" class="ghost">◀</button>
        <h2>${monthLabels[m]} <button id="year-picker" class="ghost year-btn">${y}</button></h2>
        <button id="cal-next" class="ghost">▶</button>
      </div>
      <div class="weekday-row">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<span>${d}</span>`).join('')}</div>
      <div class="calendar-grid">
        ${days
          .map((d) => {
            if (!d) return `<button class="day muted" disabled></button>`;
            const key = new Date(y, m, d).toISOString().slice(0, 10);
            const todayKey = new Date().toISOString().slice(0, 10);
            const cls = [
              'day',
              key === todayKey ? 'today-marker' : '',
              key === state.selectedDate ? 'selected' : ''
            ]
              .filter(Boolean)
              .join(' ');
            return `<button data-day="${key}" class="${cls}">${d}</button>`;
          })
          .join('')}
      </div>
    </div>
  `;

  root.querySelector('#cal-prev').onclick = () => {
    calendarCursor = new Date(y, m - 1, 1);
    renderCalendar();
  };
  root.querySelector('#cal-next').onclick = () => {
    calendarCursor = new Date(y, m + 1, 1);
    renderCalendar();
  };
  root.querySelector('#year-picker').onclick = () => {
    showModal({
      title: 'Choose year',
      fields: [{ label: 'Year', name: 'year', type: 'number', value: y, required: true }],
      onSubmit: ({ year }) => {
        calendarCursor = new Date(Number(year), m, 1);
        renderCalendar();
      }
    });
  };

  root.querySelectorAll('[data-day]').forEach((b) => {
    b.onclick = () => {
      state.selectedDate = b.dataset.day;
      saveState();
      switchView('today');
    };
  });
}

function renderToday() {
  const root = document.getElementById('view-today');
  const date = new Date(state.selectedDate);
  const dayData = getDayData(state.selectedDate);
  const dayName = weekdayLabels[date.getDay()];
  const uni = getUniversityRowsForDate(date);

  root.innerHTML = `
    <div class="header-row">
      <button id="day-prev" class="ghost">◀</button>
      <h1>${dayName}, ${date.getDate()} ${monthLabels[date.getMonth()]} ${date.getFullYear()}</h1>
      <button id="day-next" class="ghost">▶</button>
    </div>

    <div class="panel">
      <h3>✨ Daily Affirmation</h3>
      ${
        dayData.affirmation
          ? `<div class="affirmation-display"><strong>${dayData.affirmation}</strong><button id="affirmation-edit" class="ghost affirmation-edit-btn">✏️ Edit</button></div>`
          : `<div class="inline-row"><input id="affirmation-input" placeholder="Today I will..." value="" /><button id="affirmation-add">➕ Add</button></div>`
      }
    </div>

    <div class="panel"><div class="panel-title-row"><h3>🕒 Schedule for today</h3><button id="add-schedule">➕ Add</button></div>${listItems(dayData.schedule, 'schedule')}</div>
    <div class="panel"><div class="panel-title-row"><h3>✅ Tasks for today</h3><button id="add-task">➕ Add</button></div>${listItems(dayData.tasks, 'task')}</div>
    <div class="panel"><div class="panel-title-row"><h3>📝 Notes</h3><button id="add-note">➕ Add</button></div>${listItems(dayData.notes, 'note')}</div>

    <div class="panel">
      <h3>University schedule (from Weekly Schedule)</h3>
      <table>
        <thead><tr><th>#</th><th>Subject</th><th>🕒 Time</th><th>Room</th></tr></thead>
        <tbody>
          ${uni
            .map(
              (r, i) =>
                `<tr><td>${i + 1}</td><td>${r.subject || '—'}</td><td>${r.from && r.to ? `${r.from} - ${r.to}` : '—'}</td><td>${r.room || '—'}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  root.querySelector('#day-prev').onclick = () => moveDay(-1);
  root.querySelector('#day-next').onclick = () => moveDay(1);
  if (root.querySelector('#affirmation-add')) {
    root.querySelector('#affirmation-add').onclick = () => {
      const v = root.querySelector('#affirmation-input').value.trim();
      if (!v || dayData.affirmation) return;
      dayData.affirmation = v;
      saveState();
      renderAll();
    };
  }
  if (dayData.affirmation && root.querySelector('#affirmation-edit')) {
    root.querySelector('#affirmation-edit').onclick = () => {
      showModal({
        title: 'Edit affirmation',
        fields: [{ label: 'Text', name: 'text', value: dayData.affirmation, required: true }],
        onSubmit: ({ text }) => {
          dayData.affirmation = text;
          saveState();
          renderAll();
        }
      });
    };
  }

  root.querySelector('#add-schedule').onclick = () => createScheduleItem(dayData);
  root.querySelector('#add-task').onclick = () => createTask(dayData);
  root.querySelector('#add-note').onclick = () => createNote(dayData);

  root.querySelectorAll('[data-action]').forEach((btn) => {
    const { type, id, action } = btn.dataset;
    const collection = type === 'task' ? dayData.tasks : type === 'schedule' ? dayData.schedule : dayData.notes;
    const item = collection.find((x) => x.id === id);
    if (!item) return;

    btn.onclick = () => {
      if (action === 'delete') {
        const idx = collection.findIndex((x) => x.id === id);
        collection.splice(idx, 1);
      }
      if (action === 'toggle' && type === 'task') item.done = !item.done;
      if (action === 'edit') editItem(type, item);
      saveState();
      renderAll();
    };
  });
}

function listItems(items, type) {
  if (!items.length) return '<p class="muted">No items yet.</p>';
  return `<ul>${items
    .map((i) => {
      if (type === 'task') {
        return `<li class="${i.done ? 'done' : ''}"><span class="task-main"><input data-type="task" data-id="${i.id}" data-action="toggle" type="checkbox" ${i.done ? 'checked' : ''} /><span><b>${i.title}</b>${i.deadline ? ` · due ${i.deadline}` : ''}<br/><small class="item-desc">${i.description || ''}</small></span></span>
          <span class="item-actions"><span class="task-priority ${i.priority === 'urgent' ? 'urgent' : 'normal'}">${i.priority === 'urgent' ? 'Important' : ''}</span><button data-type="task" data-id="${i.id}" data-action="edit" class="ghost">✏️ Edit</button><button data-type="task" data-id="${i.id}" data-action="delete" class="ghost">🗑️ Delete</button></span></li>`;
      }
      if (type === 'schedule') {
        return `<li><span><b>${i.title}</b> (🕒 ${i.from}-${i.to})<br/><small class="item-desc">${i.description || ''}</small></span><span class="item-actions"><button data-type="schedule" data-id="${i.id}" data-action="edit" class="ghost">✏️ Edit</button><button data-type="schedule" data-id="${i.id}" data-action="delete" class="ghost">🗑️ Delete</button></span></li>`;
      }
      return `<li><span>${i.text}</span><span class="item-actions"><button data-type="note" data-id="${i.id}" data-action="edit" class="ghost">✏️ Edit</button><button data-type="note" data-id="${i.id}" data-action="delete" class="ghost">🗑️ Delete</button></span></li>`;
    })
    .join('')}</ul>`;
}

function createScheduleItem(dayData) {
  showModal({
    title: 'Add schedule item',
    fields: [
      { label: 'Title', name: 'title', required: true },
      { label: 'From', name: 'from', type: 'time', required: true },
      { label: 'To', name: 'to', type: 'time', required: true },
      { label: 'Description', name: 'description' }
    ],
    onSubmit: (p) => {
      dayData.schedule.push({ id: uid(), ...p });
      saveState();
      renderAll();
    }
  });
}

function createTask(dayData) {
  showModal({
    title: 'Add task',
    fields: [
      { label: 'Title', name: 'title', required: true },
      {
        label: 'Priority',
        name: 'priority',
        type: 'select',
        value: 'normal',
        required: true,
        options: [
          { value: 'normal', label: 'Normal' },
          { value: 'urgent', label: 'Important' }
        ]
      },
      { label: 'Deadline (optional)', name: 'deadline', type: 'date' },
      { label: 'Description', name: 'description' }
    ],
    onSubmit: (p) => {
      dayData.tasks.push({ id: uid(), done: false, ...p });
      saveState();
      renderAll();
    }
  });
}

function createNote(dayData) {
  showModal({
    title: 'Add note',
    fields: [{ label: 'Text', name: 'text', required: true }],
    onSubmit: (p) => {
      dayData.notes.push({ id: uid(), ...p });
      saveState();
      renderAll();
    }
  });
}

function editItem(type, item) {
  if (type === 'note') {
    showModal({
      title: 'Edit note',
      fields: [{ label: 'Text', name: 'text', value: item.text, required: true }],
      onSubmit: ({ text }) => {
        item.text = text;
        saveState();
        renderAll();
      }
    });
  }
  if (type === 'task') {
    showModal({
      title: 'Edit task',
      fields: [
        { label: 'Title', name: 'title', value: item.title, required: true },
        {
          label: 'Priority',
          name: 'priority',
          type: 'select',
          value: item.priority,
          required: true,
          options: [
            { value: 'normal', label: 'Normal' },
            { value: 'urgent', label: 'Important' }
          ]
        },
        { label: 'Deadline', name: 'deadline', type: 'date', value: item.deadline || '' },
        { label: 'Description', name: 'description', value: item.description || '' }
      ],
      onSubmit: (p) => {
        Object.assign(item, p);
        saveState();
        renderAll();
      }
    });
  }
  if (type === 'schedule') {
    showModal({
      title: 'Edit schedule item',
      fields: [
        { label: 'Title', name: 'title', value: item.title, required: true },
        { label: 'From', name: 'from', type: 'time', value: item.from, required: true },
        { label: 'To', name: 'to', type: 'time', value: item.to, required: true },
        { label: 'Description', name: 'description', value: item.description || '' }
      ],
      onSubmit: (p) => {
        Object.assign(item, p);
        saveState();
        renderAll();
      }
    });
  }
}

function renderAllTasks() {
  const root = document.getElementById('view-tasks');
  const tasks = Object.entries(state.dataByDate).flatMap(([date, val]) =>
    (val.tasks || []).map((t) => ({ ...t, date, deadlineOrDate: t.deadline || date }))
  );
  const active = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);

  const list = (arr, cls = '') =>
    arr.length
      ? `<ul>${arr
          .map((t) => `<li class="${cls}"><span>${t.title}</span><span>${t.deadlineOrDate}</span></li>`)
          .join('')}</ul>`
      : '<p class="muted">No tasks.</p>';

  root.innerHTML = `
    <h1>All Tasks</h1>
    <div class="panel"><h3>Active tasks</h3>${list(active)}</div>
    <div class="panel"><h3>Completed</h3>${list(done, 'done')}</div>
  `;
}

function getRows(day, mode) {
  const key = `${day}-${mode}`;
  if (!state.weeklySchedule[mode][key]) {
    state.weeklySchedule[mode][key] = Array.from({ length: 4 }, (_, i) => ({ slot: i + 1, subject: '', from: '', to: '', room: '' }));
  }
  return state.weeklySchedule[mode][key];
}

function renderWeekly() {
  const root = document.getElementById('view-weekly');
  root.innerHTML = `
    <div class="header-row">
      <h1>Weekly Schedule</h1>
      <div>
        <button id="mode-num" class="${state.weeklyMode === 'numerator' ? '' : 'ghost'}">Numerator</button>
        <button id="mode-den" class="${state.weeklyMode === 'denominator' ? '' : 'ghost'}">Denominator</button>
      </div>
    </div>
    <div class="week-grid">
      ${shortDay
        .map(
          (d, i) => `<div class="panel"><h3>${d}</h3>
        <table><thead><tr><th>#</th><th>Subject</th><th>Time</th><th>Room</th><th></th></tr></thead>
        <tbody>
          ${getRows(i + 1, state.weeklyMode)
            .map(
              (r, idx) => `<tr><td>${idx + 1}</td><td>${r.subject || '—'}</td><td>${r.from && r.to ? r.from + ' - ' + r.to : '—'}</td><td>${r.room || '—'}</td><td><button data-edit-slot="${i + 1}:${idx}">Edit</button></td></tr>`
            )
            .join('')}
        </tbody></table></div>`
        )
        .join('')}
    </div>
    <div class="panel center">Sunday — Day off</div>
  `;

  root.querySelector('#mode-num').onclick = () => {
    state.weeklyMode = 'numerator';
    saveState();
    renderAll();
  };
  root.querySelector('#mode-den').onclick = () => {
    state.weeklyMode = 'denominator';
    saveState();
    renderAll();
  };

  root.querySelectorAll('[data-edit-slot]').forEach((btn) => {
    btn.onclick = () => {
      const [day, idx] = btn.dataset.editSlot.split(':').map(Number);
      const item = getRows(day, state.weeklyMode)[idx];
      showModal({
        title: `Edit ${shortDay[day - 1]} slot ${idx + 1}`,
        fields: [
          { label: 'Subject', name: 'subject', value: item.subject },
          { label: 'From', name: 'from', type: 'time', value: item.from },
          { label: 'To', name: 'to', type: 'time', value: item.to },
          { label: 'Room', name: 'room', value: item.room }
        ],
        onSubmit: (p) => {
          Object.assign(item, p);
          saveState();
          renderAll();
        }
      });
    };
  });
}

function getUniversityRowsForDate(date) {
  const day = date.getDay();
  if (day === 0) return Array.from({ length: 4 }, () => ({ subject: 'Day off', from: '', to: '', room: '' }));
  return getRows(day, state.weeklyMode);
}

function renderSettings() {
  const root = document.getElementById('view-settings');
  root.innerHTML = `
    <h1>Settings</h1>
    <div class="panel">
      <h3>Theme</h3>
      <button id="theme-dark" class="${state.theme === 'dark' ? '' : 'ghost'}">Dark</button>
      <button id="theme-light" class="${state.theme === 'light' ? '' : 'ghost'}">Light</button>
    </div>
    <div class="panel">
      <h3>Mobile version</h3>
      <button id="mobile-toggle">${state.mobileMode ? 'Disable' : 'Enable'} mobile mode</button>
    </div>
    <div class="panel"><button id="logout-settings" class="ghost">Log out</button></div>
  `;
  root.querySelector('#theme-dark').onclick = () => {
    state.theme = 'dark';
    saveState();
    applyTheme();
    renderAll();
  };
  root.querySelector('#theme-light').onclick = () => {
    state.theme = 'light';
    saveState();
    applyTheme();
    renderAll();
  };
  root.querySelector('#mobile-toggle').onclick = () => {
    state.mobileMode = !state.mobileMode;
    saveState();
    applyTheme();
    renderAll();
  };
  root.querySelector('#logout-settings').onclick = logout;
}

function moveDay(delta) {
  const d = new Date(state.selectedDate);
  d.setDate(d.getDate() + delta);
  state.selectedDate = d.toISOString().slice(0, 10);
  calendarCursor = new Date(state.selectedDate);
  saveState();
  renderAll();
}

function switchView(view) {
  if (view === 'today') {
    state.selectedDate = new Date().toISOString().slice(0, 10);
    calendarCursor = new Date(state.selectedDate);
    saveState();
  }
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  document.querySelectorAll('.view').forEach((v) => v.classList.add('hidden'));
  document.getElementById(`view-${view}`).classList.remove('hidden');
  renderAll();
}

function renderAll() {
  renderCalendar();
  renderToday();
  renderAllTasks();
  renderWeekly();
  renderSettings();
}

function logout() {
  state.user = null;
  saveState();
  init();
}

function init() {
  applyTheme();
  const app = document.getElementById('app');
  const auth = document.getElementById('auth-screen');

  if (!state.user) {
    app.classList.add('hidden');
    auth.classList.remove('hidden');
  } else {
    auth.classList.add('hidden');
    app.classList.remove('hidden');
    document.getElementById('user-email').textContent = state.user.email;
    renderAll();
  }

  document.getElementById('auth-form').onsubmit = (e) => {
    e.preventDefault();
    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value.trim();
    if (!email || !password) return;
    state.user = { email, password };
    saveState();
    init();
  };

  document.getElementById('logout').onclick = logout;
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.onclick = () => switchView(b.dataset.view);
  });
}

init();
