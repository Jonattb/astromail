import { set, get } from './store.js';

export function setEngine(engine) {
  set('_ASTROMAIL_ENGINE', true)
  set('_ASTROMAIL_ENGINE_INSTANCE', engine);
}

export function getEngine() {
  if(!get('_ASTROMAIL_ENGINE')) return null;
  
  return get('_ASTROMAIL_ENGINE_INSTANCE');
}

export function validateEngine(engine) {
  if(!engine?.name) {
    throw new Error('[AstroMail] Engine must have a "name" property');
  }

  const methods = [
    'output',
    'if',
    'each'
  ];
  
  methods.forEach(method => {
    if(typeof engine[method] !== 'function') {
      throw new Error(`[AstroMail] Engine must have a "${method}" method`);
    }
  });
}