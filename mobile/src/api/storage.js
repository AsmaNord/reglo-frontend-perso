let SecureStore;
try {
  SecureStore = require('expo-secure-store');
} catch {
  SecureStore = {
    getItemAsync: async (key) => localStorage.getItem(key),
    setItemAsync: async (key, value) => localStorage.setItem(key, value),
    deleteItemAsync: async (key) => localStorage.removeItem(key),
  };
}

export async function getItem(key) {
  return SecureStore.getItemAsync(key);
}

export async function setItem(key, value) {
  if (typeof value !== 'string') {
    throw new Error('Values must be strings');
  }
  return SecureStore.setItemAsync(key, value);
}

export async function removeItem(key) {
  return SecureStore.deleteItemAsync(key);
}
