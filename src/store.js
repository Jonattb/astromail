export const set = (key, value) => {
  if(!globalThis._ASTROMAIL_STORE) globalThis._ASTROMAIL_STORE = {}

  globalThis._ASTROMAIL_STORE[key] = value
}

export const get = (key) => {
  if(!globalThis._ASTROMAIL_STORE) globalThis._ASTROMAIL_STORE = {}
  
  return globalThis._ASTROMAIL_STORE[key]
}

export const store = () => {
  if(!globalThis._ASTROMAIL_STORE) globalThis._ASTROMAIL_STORE = {}
  
  return globalThis._ASTROMAIL_STORE
}

export const clear = () => {
  globalThis._ASTROMAIL_STORE = {}
}