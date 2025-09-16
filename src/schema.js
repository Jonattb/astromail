import { set, get } from './store.js';

export function setScheme(scheme) {
  set('_ASTROMAIL_SCHEME', scheme)
  set('_ASTROMAIL_DATA', scheme);
}

export function getScheme() {
  if(!get('_ASTROMAIL_SCHEME')) throw new Error('[AstroMail] No scheme set. Please set a scheme using setScheme() before getting it.');
  return get('_ASTROMAIL_SCHEME')
}

export function getData() {
  if(!get('_ASTROMAIL_DATA')) throw new Error('[AstroMail] No data set. Please set a data using setScheme() before getting it.');
  return get('_ASTROMAIL_DATA');
}

export function setTemporalData(key, value) {
  const data = get('_ASTROMAIL_DATA') || {};
  data[key] = value;
  set('_ASTROMAIL_DATA', data);
}
