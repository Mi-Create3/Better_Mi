const EXPORT_VERSION = 1;

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function buildExportPayload(goals, dayStates) {
  return {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    goals,
    dayStates,
  };
}

export function downloadJson(payload) {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `better-mi-export-${dateKey(new Date())}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function readImportFile(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('Die Datei enthält kein gültiges JSON.');
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.goals)) {
    throw new Error('Ungültige Struktur: Es fehlt die Liste „goals“.');
  }
  const goals = data.goals.filter((goal) => goal && typeof goal === 'object' && typeof goal.id === 'string' && typeof goal.name === 'string');
  if (!goals.length || goals.length !== data.goals.length) {
    throw new Error('Ungültige Struktur: Mindestens ein Ziel hat keine gültige ID oder keinen Namen.');
  }
  const dayStates = (Array.isArray(data.dayStates) ? data.dayStates : []).filter(
    (dayState) => dayState && /^\d{4}-\d{2}-\d{2}$/.test(String(dayState.date)) && Array.isArray(dayState.goalIds),
  );
  if ((Array.isArray(data.dayStates) ? data.dayStates.length : 0) !== dayStates.length) {
    throw new Error('Ungültige Struktur: Mindestens ein Tageseintrag hat ein ungültiges Datum oder fehlende goalIds.');
  }
  return { goals, dayStates };
}

export async function mergeImportedData({ goals, dayStates }, storage) {
  for (const goal of goals) await storage.putGoal(goal);
  for (const dayState of dayStates) await storage.putDayState(dayState);
}