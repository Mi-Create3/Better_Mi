import { storage } from './storage/indexed-db.js';
import { initTheme } from './theme.js';

initTheme();

const app = document.querySelector('#app');
const symbols = ['☀️', '💧', '📖', '🏃', '🧘', '🥗', '💤', '🎨', '🌱', '✍️', '🚶', '🎯'];
const initialGoals = [
  { name: 'Bewegung', symbol: '🏃', color: '#e48b68', criteria: 'Ein bisschen bewegen' },
  { name: 'Lesen', symbol: '📖', color: '#738dc3', criteria: 'Ein paar Seiten lesen' },
  { name: 'Achtsamkeit', symbol: '🧘', color: '#8d7fbd', criteria: 'Kurz innehalten' },
  { name: 'Wasser', symbol: '💧', color: '#66a7ba', criteria: 'Genug Wasser trinken' },
];

const state = {
  goals: [],
  dayStates: new Map(),
  selectedDate: startOfDay(new Date()),
  mode: 'daily',
  visibleDate: startOfDay(new Date()),
  editorOpen: false,
  editingId: null,
  deleteConfirmId: null,
  detailDate: null,
};

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dateFromKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(date, options) {
  return new Intl.DateTimeFormat('de-DE', options).format(date);
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function getEnabledIds(date) {
  return new Set(state.dayStates.get(dateKey(date))?.goalIds || []);
}

function makeId() {
  return crypto.randomUUID ? crypto.randomUUID() : `goal-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function addDays(date, amount) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

function mondayOf(date) {
  const day = date.getDay() || 7;
  return addDays(date, 1 - day);
}

function periodLabel() {
  if (state.mode === 'weekly') {
    const start = mondayOf(state.visibleDate);
    const end = addDays(start, 6);
    if (start.getMonth() === end.getMonth()) {
      return `${formatDate(start, { month: 'long' })} ${start.getFullYear()}`;
    }
    return `${formatDate(start, { month: 'short' })} – ${formatDate(end, { month: 'short', year: 'numeric' })}`;
  }
  return formatDate(state.visibleDate, { month: 'long', year: 'numeric' });
}

function renderGoalIcons(date, compact = false) {
  const enabled = getEnabledIds(date);
  if (!state.goals.length) return '<span class="empty-goals">Noch keine Ziele</span>';
  return state.goals.map((goal) => {
    const isOn = enabled.has(goal.id);
    const style = `--goal-color: ${escapeHtml(goal.color)}`;
    if (compact) {
      return `<span class="goal-static${isOn ? ' is-on' : ''}" style="${style}" aria-hidden="true">${escapeHtml(goal.symbol)}</span>`;
    }
    return `<button class="goal-toggle" type="button" data-action="toggle" data-date="${dateKey(date)}" data-goal-id="${escapeHtml(goal.id)}" aria-label="${escapeHtml(goal.name)}: ${isOn ? 'erledigt' : 'offen'}" aria-pressed="${isOn}" style="${style}">${escapeHtml(goal.symbol)}</button>`;
  }).join('');
}

function renderDaily() {
  const year = state.visibleDate.getFullYear();
  const month = state.visibleDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = dateKey(new Date());
  const rows = Array.from({ length: daysInMonth }, (_, index) => {
    const date = new Date(year, month, index + 1);
    const key = dateKey(date);
    const isToday = key === todayKey;
    return `<div class="day-row${isToday ? ' is-today' : ''}">
      <button class="date-open" type="button" data-action="open-day" data-date="${key}" aria-label="${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}${isToday ? ', heute' : ''}"><span class="date-label"><span class="date-number">${index + 1}</span><span class="date-copy"><span class="date-weekday">${formatDate(date, { weekday: 'long' })}${isToday ? '<span class="today-pill">HEUTE</span>' : ''}</span><span class="date-month">${formatDate(date, { month: 'long' })}</span></span></span></button>
      <span class="goal-icons" aria-label="Tagesziele">${renderGoalIcons(date)}</span>
    </div>`;
  }).join('');

  return `<section class="calendar-panel" aria-label="Tageskalender">
    ${renderCalendarToolbar()}
    <div class="calendar-head"><span>Tag</span><span class="goal-head" aria-hidden="true">${renderGoalIcons(state.selectedDate, true)}</span></div>
    <div class="day-list">${rows}</div>
    ${renderLegend()}
  </section>`;
}

function renderWeekly() {
  const monday = mondayOf(state.visibleDate);
  const todayKey = dateKey(new Date());
  const selectedKey = dateKey(state.selectedDate);
  const cards = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index);
    const key = dateKey(date);
    const enabled = getEnabledIds(date).size;
    return `<button class="weekday-card${key === todayKey ? ' is-today' : ''}${key === selectedKey ? ' is-selected' : ''}" type="button" data-action="open-day" data-date="${key}" aria-label="${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${enabled} von ${state.goals.length} erledigt">
      <span class="weekday-name">${formatDate(date, { weekday: 'short' })}</span><span class="weekday-date">${date.getDate()}</span>
      <span class="weekday-icons">${renderGoalIcons(date, true)}</span><span class="weekday-count">${enabled}/${state.goals.length}</span>
    </button>`;
  }).join('');
  return `<section class="calendar-panel" aria-label="Wochenübersicht">${renderCalendarToolbar()}<div class="weekly-grid">${cards}</div>${renderLegend()}</section>`;
}

function renderCalendarToolbar() {
  return `<div class="calendar-toolbar"><p class="period-label">${escapeHtml(periodLabel())}</p><div class="period-actions">
    <button class="text-button" type="button" data-action="today">Heute</button>
    <button class="icon-button" type="button" data-action="previous" aria-label="Vorheriger Zeitraum">‹</button>
    <button class="icon-button" type="button" data-action="next" aria-label="Nächster Zeitraum">›</button>
  </div></div>`;
}

function renderLegend() {
  return '<div class="calendar-legend"><span class="legend-item"><span class="legend-dot"></span>Erledigt</span><span class="legend-item"><span class="legend-dot off"></span>Noch offen</span><span>Tippe auf einen Tag für Details</span></div>';
}

function renderEditor() {
  const goalCards = state.goals.map((goal) => `<button class="goal-card" type="button" data-action="edit-goal" data-goal-id="${escapeHtml(goal.id)}" aria-label="${escapeHtml(goal.name)} bearbeiten">
    <span class="goal-card-icon" style="background:${escapeHtml(goal.color)}">${escapeHtml(goal.symbol)}</span>
    <span class="goal-card-copy"><span class="goal-card-name">${escapeHtml(goal.name)}</span><span class="goal-card-criteria">${escapeHtml(goal.criteria || 'Keine Beschreibung')}</span></span><span class="goal-card-action">Bearbeiten&nbsp; →</span>
  </button>`).join('');
  return `<section class="editor-panel" aria-label="Ziele bearbeiten">
    <div class="editor-toolbar"><h2>Deine Ziele</h2><button class="primary-button" type="button" data-action="new-goal">＋ Ziel hinzufügen</button></div>
    <div class="goal-list">${goalCards || '<p class="editor-empty">Noch keine Ziele angelegt. Füge dein erstes Ziel hinzu.</p>'}</div>
    ${state.deleteConfirmId ? renderDeleteConfirmation() : ''}
    ${state.editorOpen ? renderGoalForm() : ''}
  </section>`;
}

function renderDeleteConfirmation() {
  const goal = state.goals.find((item) => item.id === state.deleteConfirmId);
  if (!goal) return '';
  return `<div class="delete-confirm" role="group" aria-label="Löschen bestätigen"><span>„${escapeHtml(goal.name)}“ wirklich löschen?</span><span class="delete-confirm-actions"><button class="secondary-button" type="button" data-action="cancel-delete">Abbrechen</button><button class="danger-button" type="button" data-action="confirm-delete" data-goal-id="${escapeHtml(goal.id)}">Löschen</button></span></div>`;
}

function renderGoalForm(error = '') {
  const goal = state.goals.find((item) => item.id === state.editingId);
  const title = goal ? 'Ziel bearbeiten' : 'Neues Ziel';
  const symbol = goal?.symbol || symbols[0];
  const color = goal?.color || '#6e9c85';
  return `<form class="editor-form" data-form="goal" novalidate>
    <h3 class="form-heading">${title}</h3>
    <div class="form-grid">
      <div class="field full"><label for="goal-name">Name <span aria-hidden="true">*</span></label><input id="goal-name" name="name" maxlength="40" required value="${escapeHtml(goal?.name || '')}" placeholder="z. B. Morgenrunde" autocomplete="off"></div>
      <div class="field"><label for="goal-symbol">Symbol</label><select id="goal-symbol" name="symbol">${symbols.map((item) => `<option value="${escapeHtml(item)}"${item === symbol ? ' selected' : ''}>${escapeHtml(item)}</option>`).join('')}</select></div>
      <div class="field"><label for="goal-color">Hintergrundfarbe</label><input id="goal-color" name="color" type="color" value="${escapeHtml(color)}"></div>
      <div class="field full"><label for="goal-criteria">Kriterienbeschreibung <span>(optional)</span></label><textarea id="goal-criteria" name="criteria" maxlength="180" placeholder="Woran erkennst du, dass du es geschafft hast?">${escapeHtml(goal?.criteria || '')}</textarea></div>
    </div>
    ${error ? `<p class="form-error" role="alert">${escapeHtml(error)}</p>` : ''}
    <div class="form-actions">${goal ? `<button class="danger-button" type="button" data-action="request-delete" data-goal-id="${escapeHtml(goal.id)}">Löschen</button>` : ''}<button class="secondary-button" type="button" data-action="cancel-form">Abbrechen</button><button class="primary-button" type="submit">${goal ? 'Änderungen speichern' : 'Ziel speichern'}</button></div>
  </form>`;
}

function renderDetail() {
  const date = state.detailDate;
  if (!date) return '';
  const key = dateKey(date);
  const enabled = getEnabledIds(date);
  const goals = state.goals.length ? state.goals.map((goal) => {
    const isOn = enabled.has(goal.id);
    return `<button class="detail-goal" type="button" data-action="toggle" data-date="${key}" data-goal-id="${escapeHtml(goal.id)}" aria-pressed="${isOn}" style="--goal-color:${escapeHtml(goal.color)}">
      <span class="detail-goal-symbol">${escapeHtml(goal.symbol)}</span><span class="detail-goal-name">${escapeHtml(goal.name)}</span><span class="detail-goal-state">${isOn ? 'Erledigt' : 'Tippen zum Abhaken'}</span>
    </button>`;
  }).join('') : '<p class="detail-empty">Lege im Editor Ziele an, um sie hier abzuhaken.</p>';
  return `<dialog id="day-dialog" aria-labelledby="detail-date"><div class="detail-content"><div class="detail-top"><div><p class="eyebrow">Dein Tag</p><h2 class="detail-date" id="detail-date">${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><p class="detail-subtitle">Tippe auf ein Ziel, um den Status zu ändern.</p></div><button class="icon-button" type="button" data-action="close-detail" aria-label="Tagesansicht schließen">×</button></div><div class="detail-goals">${goals}</div><div class="detail-footer"><button class="secondary-button" type="button" data-action="close-detail">Fertig</button></div></div></dialog>`;
}

function render() {
  if (!app) return;
  app.innerHTML = `<section class="page-heading"><div><p class="eyebrow">Dein persönlicher Rhythmus</p><h1>${state.mode === 'editor' ? 'Ziele, die zu dir passen.' : 'Jeder Tag zählt.'}</h1><p class="subtitle">${state.mode === 'editor' ? 'Gestalte deine kleinen täglichen Vorhaben.' : 'Ein Blick auf deine Gewohnheiten – ganz in deinem Tempo.'}</p></div>
    <div class="view-switch" role="group" aria-label="Ansicht wählen"><button type="button" data-action="set-mode" data-mode="daily" aria-pressed="${state.mode === 'daily'}">Daily</button><button type="button" data-action="set-mode" data-mode="weekly" aria-pressed="${state.mode === 'weekly'}">Weekly</button><button type="button" data-action="set-mode" data-mode="editor" aria-pressed="${state.mode === 'editor'}">Editor</button></div></section>
    ${state.mode === 'editor' ? renderEditor() : state.mode === 'weekly' ? renderWeekly() : renderDaily()}
    ${renderDetail()}`;
  const dialog = document.querySelector('#day-dialog');
  if (dialog && state.detailDate && !dialog.open) dialog.showModal();
}

async function saveDay(date, goalId) {
  const key = dateKey(date);
  const enabled = getEnabledIds(date);
  enabled.has(goalId) ? enabled.delete(goalId) : enabled.add(goalId);
  const dayState = { date: key, goalIds: [...enabled] };
  state.dayStates.set(key, dayState);
  await storage.putDayState(dayState);
  render();
}

function closeDetail() {
  state.detailDate = null;
  render();
}

function resetForm() {
  state.editorOpen = false;
  state.editingId = null;
}

app.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, date: key, goalId, mode } = button.dataset;
  try {
    if (action === 'toggle') {
      event.stopPropagation();
      await saveDay(dateFromKey(key), goalId);
    } else if (action === 'open-day') {
      state.selectedDate = dateFromKey(key);
      state.detailDate = state.selectedDate;
      render();
    } else if (action === 'close-detail') {
      closeDetail();
    } else if (action === 'set-mode') {
      if (mode === 'editor') {
        state.mode = 'editor';
        state.detailDate = null;
      } else {
        state.mode = mode;
        state.visibleDate = new Date(state.selectedDate.getFullYear(), state.selectedDate.getMonth(), 1);
        if (mode === 'weekly') state.visibleDate = state.selectedDate;
      }
      resetForm();
      state.deleteConfirmId = null;
      render();
    } else if (action === 'previous' || action === 'next') {
      const direction = action === 'previous' ? -1 : 1;
      state.visibleDate = state.mode === 'weekly'
        ? addDays(state.visibleDate, 7 * direction)
        : new Date(state.visibleDate.getFullYear(), state.visibleDate.getMonth() + direction, 1);
      render();
    } else if (action === 'today') {
      state.selectedDate = startOfDay(new Date());
      state.visibleDate = state.mode === 'weekly' ? state.selectedDate : new Date(state.selectedDate.getFullYear(), state.selectedDate.getMonth(), 1);
      render();
    } else if (action === 'new-goal') {
      state.editorOpen = true;
      state.editingId = null;
      render();
      document.querySelector('#goal-name')?.focus();
    } else if (action === 'edit-goal') {
      state.editorOpen = true;
      state.editingId = goalId;
      state.deleteConfirmId = null;
      render();
      document.querySelector('#goal-name')?.focus();
    } else if (action === 'cancel-form') {
      resetForm();
      render();
    } else if (action === 'request-delete') {
      state.deleteConfirmId = goalId;
      render();
    } else if (action === 'cancel-delete') {
      state.deleteConfirmId = null;
      render();
    } else if (action === 'confirm-delete') {
      await storage.deleteGoal(goalId);
      state.goals = state.goals.filter((goal) => goal.id !== goalId);
      state.deleteConfirmId = null;
      if (state.editingId === goalId) resetForm();
      render();
    }
  } catch (error) {
    showError(error);
  }
});

app.addEventListener('submit', async (event) => {
  if (event.target.dataset.form !== 'goal') return;
  event.preventDefault();
  const formData = new FormData(event.target);
  const name = String(formData.get('name') || '').trim();
  if (!name) {
    render();
    const form = document.querySelector('[data-form="goal"]');
    form?.insertAdjacentHTML('afterbegin', '<p class="form-error" role="alert">Bitte gib deinem Ziel einen Namen.</p>');
    document.querySelector('#goal-name')?.focus();
    return;
  }
  const existing = state.goals.find((goal) => goal.id === state.editingId);
  const now = new Date().toISOString();
  const goal = {
    id: existing?.id || makeId(),
    name,
    symbol: String(formData.get('symbol') || symbols[0]),
    color: /^#[\da-f]{6}$/i.test(String(formData.get('color'))) ? String(formData.get('color')) : '#6e9c85',
    criteria: String(formData.get('criteria') || '').trim(),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  try {
    await storage.putGoal(goal);
    state.goals = [...state.goals.filter((item) => item.id !== goal.id), goal];
    resetForm();
    render();
  } catch (error) {
    showError(error);
  }
});

app.addEventListener('cancel', (event) => {
  if (event.target.id === 'day-dialog') closeDetail();
}, true);

function showError(error) {
  app.innerHTML = `<section class="error-card" role="alert"><strong>Speichern gerade nicht möglich</strong><p>${escapeHtml(error?.message || 'Bitte lade die App neu und versuche es noch einmal.')}</p><button class="secondary-button" type="button" data-action="reload">Neu laden</button></section>`;
  app.querySelector('[data-action="reload"]')?.addEventListener('click', () => window.location.reload());
}

async function init() {
  try {
    state.goals = await storage.getGoals();
    const dayStates = await storage.getDayStates();
    state.dayStates = new Map(dayStates.map((dayState) => [dayState.date, dayState]));
    if (!state.goals.length) {
      state.goals = await Promise.all(initialGoals.map(async (goal) => {
        const now = new Date().toISOString();
        const seeded = { ...goal, id: makeId(), createdAt: now, updatedAt: now };
        await storage.putGoal(seeded);
        return seeded;
      }));
    }
    render();
  } catch (error) {
    showError(error);
  }
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const serviceWorkerUrl = new URL('../service-worker.js', import.meta.url);
  navigator.serviceWorker.register(serviceWorkerUrl).catch(() => {
    // The app remains usable online even if this browser does not allow service workers.
  });
}

init();