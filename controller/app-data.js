/** Accès centralisé au pont de stockage exposé par le preload Electron. */
export const readData = key => window.tplanData.read(key);
export const writeData = (key, value) => window.tplanData.write(key, value);
export const diagnoseData = () => window.tplanData.diagnose();
export const onTasksChanged = callback => window.tplanData.onTasksChanged?.(callback);
