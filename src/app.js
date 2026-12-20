import { storage } from './storage/indexed-db.js';
import { buildExportPayload, downloadJson, mergeImportedData, readImportFile } from './export-import.js';

const app = document.querySelector('#app');
const DEFAULT_SYMBOL = '☀️';
const initialGoals = [
  { name: 'Bewegung', symbol: '🏃', color: '#e48b68', criteriaLines: ['Ein bisschen bewegen'] },
  { name: 'Lesen', symbol: '📖', color: '#738dc3', criteriaLines: ['Ein paar Seiten lesen'] },
  { name: 'Achtsamkeit', symbol: '🧘', color: '#8d7fbd', criteriaLines: ['Kurz innehalten'] },
  { name: 'Wasser', symbol: '💧', color: '#66a7ba', criteriaLines: ['Genug Wasser trinken'] },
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

function isGoalActiveOn(goal, date) {
  const key = typeof date === 'string' ? date : dateKey(date);
  if (goal.startDate && goal.startDate > key) return false;
  if (goal.endDate && goal.endDate < key) return false;
  return true;
}

function normalizeSymbol(value) {
  const symbol = Array.from(String(value ?? '').trim()).slice(0, 2).join('');
  return symbol || DEFAULT_SYMBOL;
}

function parseDateKey(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? String(value) : null;
}

function normalizeGoal(goal) {
  const criteriaLines = Array.isArray(goal.criteriaLines)
    ? goal.criteriaLines.map((line) => String(line).trim()).filter(Boolean)
    : (typeof goal.criteria === 'string' && goal.criteria.trim() ? [goal.criteria.trim()] : []);
  return {
    ...goal,
    symbol: normalizeSymbol(goal.symbol),
    criteriaLines,
    startDate: parseDateKey(goal.startDate) || dateKey(new Date()),
    endDate: parseDateKey(goal.endDate),
  };
}

function goalPeriodLabel(goal) {
  const start = formatDate(dateFromKey(goal.startDate), { day: '2-digit', month: '2-digit', year: 'numeric' });
  if (!goal.endDate) return `Gültig ab ${start}`;
  const end = formatDate(dateFromKey(goal.endDate), { day: '2-digit', month: '2-digit', year: 'numeric' });
  return `Gültig von ${start} bis ${end}`;
}

function mondayOf(date) {
  const day = date.getDay() || 7;
  return addDays(date, 1 - day);
}

function isoWeeksOfYear(year) {
  // ISO-Woche 1 enthält den ersten Donnerstag des Jahres (4. Januar).
  const weeks = [];
  let monday = mondayOf(new Date(year, 0, 4));
  for (;;) {
    if (addDays(monday, 3).getFullYear() !== year) break;
    const day = new Date(monday);
    day.setDate(day.getDate() + 3 - (day.getDay() || 7));
    weeks.push({
      number: Math.ceil(((day - new Date(day.getFullYear(), 0, 1)) / 86400000 + 1) / 7),
      monday,
    });
    monday = addDays(monday, 7);
  }
  return weeks;
}

function weekStats(goal, monday) {
  let hit = 0;
  let max = 0;
  for (let index = 0; index < 7; index += 1) {
    const date = addDays(monday, index);
    if (!isGoalActiveOn(goal, date)) continue;
    max += 1;
    if (getEnabledIds(date).has(goal.id)) hit += 1;
  }
  return { hit, max };
}

function periodLabel() {
  return formatDate(state.visibleDate, { month: 'long', year: 'numeric' });
}

function renderGoalIcons(date) {
  const enabled = getEnabledIds(date);
  const goals = state.goals.filter((goal) => isGoalActiveOn(goal, date));
  if (!goals.length) return '<span class="empty-goals">Keine Ziele an diesem Tag</span>';
  return goals.map((goal) => {
    const isOn = enabled.has(goal.id);
    const style = `--goal-color: ${escapeHtml(goal.color)}`;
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
      <button class="date-open" type="button" data-action="open-day" data-date="${key}" aria-label="${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}${isToday ? ', heute' : ''}"><span class="date-label"><span class="date-number">${index + 1}</span><span class="date-copy"><span class="date-weekday">${formatDate(date, { weekday: 'long' })}</span></span></span></button>
      <span class="goal-icons" aria-label="Tagesziele">${renderGoalIcons(date)}</span>
    </div>`;
  }).join('');

  return `<section class="calendar-panel" aria-label="Tageskalender">
    ${renderCalendarToolbar()}
    <div class="day-list">${rows}</div>
    ${renderLegend()}
  </section>`;
}

function renderWeekly() {
  const year = state.visibleDate.getFullYear();
  const sections = isoWeeksOfYear(year).map((week) => {
    const sunday = addDays(week.monday, 6);
    const range = week.monday.getMonth() === sunday.getMonth()
      ? `${formatDate(week.monday, { day: '2-digit' })}. – ${formatDate(sunday, { day: '2-digit', month: '2-digit' })}`
      : `${formatDate(week.monday, { day: '2-digit', month: '2-digit' })} – ${formatDate(sunday, { day: '2-digit', month: '2-digit' })}`;
    const bars = state.goals.map((goal) => {
      const { hit, max } = weekStats(goal, week.monday);
      if (!max) return '';
      const percent = Math.round((hit / max) * 100);
      return `<div class="week-bar-row">
        <span class="week-bar-icon" aria-hidden="true">${escapeHtml(goal.symbol)}</span>
        <span class="week-bar-track"><span class="week-bar-fill" style="width:${percent}%"></span></span>
        <span class="week-bar-count">${hit}/${max}</span>
      </div>`;
    }).join('');
    const todayKey2 = dateKey(new Date());
    const isCurrent = dateKey(week.monday) <= todayKey2 && todayKey2 <= dateKey(sunday);
    return `<section class="week-section" aria-label="Kalenderwoche ${week.number}">
      <h3 class="week-title">KW ${week.number}${isCurrent ? '<span class="week-current"> · aktuelle Woche</span>' : ''}<span class="week-range">${range}</span></h3>
      ${bars || '<p class="week-empty">Keine gültigen Ziele in dieser Woche.</p>'}
    </section>`;
  }).join('');
  return `<section class="calendar-panel weekly-panel" aria-label="Kalenderwochen ${year}">
    <div class="calendar-toolbar"><p class="period-label">${year}</p><div class="period-actions">
      <button class="text-button" type="button" data-action="today">Heute</button>
      <button class="icon-button" type="button" data-action="previous" aria-label="Vorheriges Jahr">‹</button>
      <button class="icon-button" type="button" data-action="next" aria-label="Nächstes Jahr">›</button>
    </div></div>
    <div class="week-list">${sections}</div>
  </section>`;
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
  const goalCards = state.goals.map((goal) => `<div class="goal-card" data-action="edit-goal" data-goal-id="${escapeHtml(goal.id)}" role="button" tabindex="0" aria-label="${escapeHtml(goal.name)} bearbeiten">
    <span class="goal-card-icon" style="background:${escapeHtml(goal.color)}">${escapeHtml(goal.symbol)}</span>
    <div class="goal-card-copy"><span class="goal-card-name">${escapeHtml(goal.name)}</span>${goal.criteriaLines.length ? `<ul class="goal-card-criteria">${goal.criteriaLines.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>` : ''}<span class="goal-card-period">${escapeHtml(goalPeriodLabel(goal))}</span></div><span class="goal-card-action">Bearbeiten&nbsp; →</span>
  </div>`).join('');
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
  const symbol = goal?.symbol || DEFAULT_SYMBOL;
  const color = goal?.color || '#6e9c85';
  return `<form class="editor-form" data-form="goal" novalidate>
    <h3 class="form-heading">${title}</h3>
    <div class="form-grid">
      <div class="field full"><label for="goal-name">Name <span aria-hidden="true">*</span></label><input id="goal-name" name="name" maxlength="40" required value="${escapeHtml(goal?.name || '')}" placeholder="z. B. Morgenrunde" autocomplete="off"></div>
      <div class="field field-symbol"><label for="goal-symbol">Symbol <span>(Emoji)</span></label><input id="goal-symbol" name="symbol" type="text" maxlength="8" value="${escapeHtml(symbol)}" placeholder="z. B. ${DEFAULT_SYMBOL}" autocomplete="off"></div>
      <div class="field field-color"><label for="goal-color">Hintergrundfarbe</label><input id="goal-color" name="color" type="color" value="${escapeHtml(color)}"></div>
      <div class="field full"><label for="goal-criteria">Wann ist das Ziel erfüllt? <span>(je eine Antwort pro Zeile, optional)</span></label><textarea id="goal-criteria" name="criteriaLines" maxlength="400" placeholder="Eine Bedingung pro Zeile – wird als Bullet-Liste gespeichert.">${escapeHtml((goal?.criteriaLines || []).join('\n'))}</textarea></div>
      <div class="field field-date"><label for="goal-start">Startdatum <span aria-hidden="true">*</span></label><input id="goal-start" name="startDate" type="date" required value="${escapeHtml(goal?.startDate || dateKey(new Date()))}"></div>
      <div class="field field-date"><label for="goal-end">Enddatum<span class="label-block">(leer = unbegrenzt)</span></label><input id="goal-end" name="endDate" type="date" value="${escapeHtml(goal?.endDate || '')}"></div>
    </div>
    ${error ? `<p class="form-error" role="alert">${escapeHtml(error)}</p>` : ''}
    <div class="form-actions">${goal ? `<div class="form-action-row"><button class="danger-button" type="button" data-action="request-delete" data-goal-id="${escapeHtml(goal.id)}">Ziel löschen</button></div>` : ''}<div class="form-action-row"><button class="secondary-button" type="button" data-action="cancel-form">Abbrechen</button><button class="primary-button" type="submit">${goal ? 'Änderungen speichern' : 'Ziel speichern'}</button></div></div>
  </form>`;
}

function renderDetail() {
  const date = state.detailDate;
  if (!date) return '';
  const key = dateKey(date);
  const enabled = getEnabledIds(date);
  const activeGoals = state.goals.filter((goal) => isGoalActiveOn(goal, date));
  const goals = activeGoals.length ? activeGoals.map((goal) => {
    const isOn = enabled.has(goal.id);
    return `<button class="detail-goal" type="button" data-action="toggle" data-date="${key}" data-goal-id="${escapeHtml(goal.id)}" aria-pressed="${isOn}" style="--goal-color:${escapeHtml(goal.color)}">
      <span class="detail-goal-symbol">${escapeHtml(goal.symbol)}</span><span class="detail-goal-name">${escapeHtml(goal.name)}</span>
    </button>`;
  }).join('') : '<p class="detail-empty">Für diesen Tag sind keine Ziele gültig oder angelegt.</p>';
  return `<dialog id="day-dialog" tabindex="-1" aria-labelledby="detail-date"><div class="detail-content"><h2 class="detail-date" id="detail-date">${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><div class="detail-goals">${goals}</div><div class="detail-footer"><button class="secondary-button" type="button" data-action="close-detail">Fertig</button></div></div></dialog>`;
}

function render() {
  if (!app) return;
  // Scrollposition der Tagesliste über einen Re-Render hinweg bewahren – nur solange
  // derselbe Monat angezeigt wird (bei Monatswechsel beginnt die Liste oben).
  const previousList = app.querySelector('.day-list');
  const savedScrollTop = previousList ? previousList.scrollTop : null;
  const savedPeriod = previousList?.dataset.period || '';
  app.innerHTML = `<section class="page-heading"><div><p class="eyebrow">Mein Weg zum besseren Ich</p><h1>${state.mode === 'editor' ? 'Ziele, die zu dir passen.' : 'Jeder Tag zählt.'}</h1></div>
    <div class="view-switch" role="group" aria-label="Ansicht wählen"><button type="button" data-action="set-mode" data-mode="daily" aria-pressed="${state.mode === 'daily'}">Daily</button><button type="button" data-action="set-mode" data-mode="weekly" aria-pressed="${state.mode === 'weekly'}">Weekly</button><button type="button" data-action="set-mode" data-mode="editor" aria-pressed="${state.mode === 'editor'}">Editor</button></div></section>
    ${state.mode === 'editor' ? renderEditor() : state.mode === 'weekly' ? renderWeekly() : renderDaily()}
    ${renderDetail()}`;
  const periodKey = `${state.visibleDate.getFullYear()}-${state.visibleDate.getMonth()}`;
  const newList = app.querySelector('.day-list');
  if (newList) {
    newList.dataset.period = periodKey;
    if (savedScrollTop !== null && savedPeriod === periodKey) newList.scrollTop = savedScrollTop;
  }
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
}

// Aktualisiert die Toggle-Buttons direkt im DOM, statt die Ansicht neu zu rendern –
// so bleibt die gescrolte Listenposition beim Toggeln erhalten.
function refreshToggleButtons(key) {
  const enabled = new Set(state.dayStates.get(key)?.goalIds || []);
  document.querySelectorAll('button[data-action="toggle"]').forEach((button) => {
    if (button.dataset.date !== key) return;
    const isOn = enabled.has(button.dataset.goalId);
    button.setAttribute('aria-pressed', String(isOn));
    const goal = state.goals.find((item) => item.id === button.dataset.goalId);
    if (goal && button.classList.contains('goal-toggle')) {
      button.setAttribute('aria-label', `${goal.name}: ${isOn ? 'erledigt' : 'offen'}`);
    }
  });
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
      refreshToggleButtons(key);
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
        ? new Date(state.visibleDate.getFullYear() + direction, 0, 1)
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
  const startDate = parseDateKey(formData.get('startDate'));
  if (!startDate) {
    render();
    const form = document.querySelector('[data-form="goal"]');
    form?.insertAdjacentHTML('afterbegin', '<p class="form-error" role="alert">Bitte gib ein gültiges Startdatum an.</p>');
    document.querySelector('#goal-start')?.focus();
    return;
  }
  const endDate = parseDateKey(formData.get('endDate'));
  if (String(formData.get('endDate') || '').trim() && !endDate) {
    render();
    const form = document.querySelector('[data-form="goal"]');
    form?.insertAdjacentHTML('afterbegin', '<p class="form-error" role="alert">Bitte gib ein gültiges Enddatum an – oder lasse das Feld leer.</p>');
    document.querySelector('#goal-end')?.focus();
    return;
  }
  if (endDate && endDate < startDate) {
    render();
    const form = document.querySelector('[data-form="goal"]');
    form?.insertAdjacentHTML('afterbegin', '<p class="form-error" role="alert">Das Enddatum darf nicht vor dem Startdatum liegen.</p>');
    document.querySelector('#goal-end')?.focus();
    return;
  }
  const existing = state.goals.find((goal) => goal.id === state.editingId);
  const now = new Date().toISOString();
  const goal = {
    id: existing?.id || makeId(),
    name,
    symbol: normalizeSymbol(formData.get('symbol')),
    color: /^#[\da-f]{6}$/i.test(String(formData.get('color'))) ? String(formData.get('color')) : '#6e9c85',
    criteriaLines: String(formData.get('criteriaLines') || '').split('\n').map((line) => line.trim()).filter(Boolean),
    startDate,
    endDate,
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

app.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const card = event.target.closest?.('[role="button"][data-action]');
  if (!card || card.tagName === 'BUTTON') return;
  event.preventDefault();
  card.click();
});

function reloadState() {
  return Promise.all([storage.getGoals(), storage.getDayStates()]).then(([goals, dayStates]) => {
    state.goals = goals.map(normalizeGoal);
    state.dayStates = new Map(dayStates.map((dayState) => [dayState.date, dayState]));
  });
}

const exportButton = document.querySelector('#data-export');
const importButton = document.querySelector('#data-import');
const importInput = document.querySelector('#data-import-file');

exportButton?.addEventListener('click', () => {
  try {
    downloadJson(buildExportPayload(state.goals, [...state.dayStates.values()]));
  } catch (error) {
    window.alert(error?.message || 'Der Export ist fehlgeschlagen.');
  }
});

importButton?.addEventListener('click', () => importInput?.click());
importInput?.addEventListener('change', async () => {
  const file = importInput.files?.[0];
  if (!file) return;
  try {
    // Erst validieren, dann schreiben – bei einer fehlerhaften Datei bleibt die DB unangetastet.
    const payload = await readImportFile(file);
    await mergeImportedData({ goals: payload.goals.map(normalizeGoal), dayStates: payload.dayStates }, storage);
    await reloadState();
    render();
  } catch (error) {
    window.alert(error?.message || 'Der Import ist fehlgeschlagen.');
  } finally {
    importInput.value = '';
  }
});

app.addEventListener('cancel', (event) => {
  if (event.target.id === 'day-dialog') closeDetail();
}, true);

function showError(error) {
  app.innerHTML = `<section class="error-card" role="alert"><strong>Speichern gerade nicht möglich</strong><p>${escapeHtml(error?.message || 'Bitte lade die App neu und versuche es noch einmal.')}</p><button class="secondary-button" type="button" data-action="reload">Neu laden</button></section>`;
  app.querySelector('[data-action="reload"]')?.addEventListener('click', () => window.location.reload());
}

// Die Versionsnummer wird aus dem "version"-Feld des Manifests gelesen und im Footer angezeigt –
// einziger Stelle zum Ändern ist damit manifest.webmanifest.
async function renderAppVersion() {
  const footer = document.querySelector('#app-version');
  if (!footer) return;
  try {
    const response = await fetch('manifest.webmanifest');
    const manifest = JSON.parse(await response.text());
    if (manifest.version) footer.textContent = `Version ${manifest.version}`;
  } catch {
    // Ohne Manifest bleibt der Footer leer – die App funktioniert trotzdem.
  }
}

async function init() {
  renderAppVersion();
  try {
    await reloadState();
    if (!state.goals.length) {
      state.goals = await Promise.all(initialGoals.map(async (goal) => {
        const now = new Date().toISOString();
        const seeded = { ...goal, id: makeId(), startDate: dateKey(new Date()), endDate: null, criteriaLines: goal.criteriaLines || [], createdAt: now, updatedAt: now };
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