const DATABASE_NAME = 'tageszeichen';
const DATABASE_VERSION = 1;

let databasePromise;

function openDatabase() {
  if (!('indexedDB' in window)) {
    return Promise.reject(new Error('Dieser Browser unterstützt keine lokale IndexedDB-Speicherung.'));
  }
  if (databasePromise) return databasePromise;

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('goals')) {
        database.createObjectStore('goals', { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains('dayStates')) {
        database.createObjectStore('dayStates', { keyPath: 'date' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Die lokale Datenbank konnte nicht geöffnet werden.'));
    request.onblocked = () => reject(new Error('Die Datenbank wird noch von einem anderen Fenster verwendet.'));
  }).catch((error) => {
    databasePromise = undefined;
    throw error;
  });

  return databasePromise;
}

function transact(storeName, mode, action) {
  return openDatabase().then((database) => new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const request = action(transaction.objectStore(storeName));
    let result;
    if (request) {
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error || new Error('Der Datenbankvorgang ist fehlgeschlagen.'));
    }
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error || new Error('Der Datenbankvorgang ist fehlgeschlagen.'));
    transaction.onabort = () => reject(transaction.error || new Error('Der Datenbankvorgang wurde abgebrochen.'));
  }));
}

export const storage = {
  getGoals: () => transact('goals', 'readonly', (store) => store.getAll()),
  putGoal: (goal) => transact('goals', 'readwrite', (store) => store.put(goal)),
  deleteGoal: (id) => transact('goals', 'readwrite', (store) => store.delete(id)),
  getDayStates: () => transact('dayStates', 'readonly', (store) => store.getAll()),
  putDayState: (dayState) => transact('dayStates', 'readwrite', (store) => store.put(dayState)),
};