import { resolve } from 'path';
import { existsSync, readdirSync } from 'fs';
import chokidar from 'chokidar';

const sseClients = new Set();

export default function watcher({
  tailwindConfig,
  templateDir
}) {
  const absoluteTemplateDir = resolve(templateDir);
  
  // Check if directory exists
  if (!existsSync(absoluteTemplateDir)) {
    console.error(`[AstroMail] Directory does not exist: ${absoluteTemplateDir}`);
    return sseClients;
  }
  
  const watcher = chokidar.watch(absoluteTemplateDir, {
    ignored: /(^|[\/\\])\../,
    persistent: true,
    ignoreInitial: false
  });
  
  watcher.on('change', (filepath) => {
    // Filter for relevant file types
    if (!/\.(astro|js|ts|jsx|tsx|json)$/.test(filepath)) {
      return;
    }
    
    console.log(`[AstroMail] File changed: ${filepath}`);
    
    sseClients.forEach(client => {
      client.write(`data: ${JSON.stringify({ 
        type: 'reload',
        file: filepath
      })}\n\n`);
    });
  });
  
  watcher.on('error', (error) => {
    console.error(`[AstroMail] Watcher error: ${error}`);
  });
  
  return sseClients;
}