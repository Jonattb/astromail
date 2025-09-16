// src/index.js
import { createServer } from 'http';
import { readdir, stat } from 'fs/promises';
import { join, extname, relative } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import ejs from 'ejs';

import processor from './processor.js';
import {set} from './store.js';
import watcher from './watcher.js';
import { validateEngine, setEngine } from './engine.js';
import output from './hooks/output.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const $output = output;
export const $ = output; // Alias

export default function astromail(options = {}) {
  const { port = 3000, templatesDir = join('src', 'templates'), engines = [] } = options;

  const sseClients = watcher({
    // tailwindConfig: {
    //   input: inputPath,
    //   output: outputPath,
    //   source: source
    // },
    templateDir: templatesDir
  });

  if(engines.length > 0) {
    engines.forEach(engine => {
      validateEngine(engine);
    });
  }

  return {
    name: 'astromail',
    hooks: {
      'astro:config:setup': ({ config, updateConfig, logger }) => {
        logger.info('🚀 AstroMail with EJS + Alpine.js loaded');
      },

      'astro:server:setup': ({ server, logger }) => {

        const loadAstroModule = async (modulePath) => {
          const mod = await server.ssrLoadModule(modulePath);
          return mod.default;
        }

        const nodeServer = createServer(async (req, res) => {
          const url = new URL(req.url, `http://${req.headers.host}`);
          
          try {
            if (url.pathname === '/hot-reload') {
              set('_ASTROMAIL_PREVIEW', true)
              res.writeHead(200, {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
                'Access-Control-Allow-Origin': '*'
              });

              sseClients.add(res);

              req.on('close', () => {
                sseClients.delete(res);
              });

              return;
            }


            if (url.pathname.startsWith('/_render')) {

              const path = url.searchParams.get('path');
              const engine = url.searchParams.get('engine');

              set('SHOW_CODE', !!engine);
              setEngine(false);

              engines.find(e => {
                if(e.name == engine) {
                  console.log("Setting engine to:", e.name);
                  setEngine(e);
                }
              });

              if(!path) {
                res.writeHead(400, { 'Content-Type': 'text/html' });
                return res.end('<h1>400 - Bad Request</h1><p>Missing "path" query parameter</p>');
              }

              if (extname(path) !== '.astro') {
                res.writeHead(400, { 'Content-Type': 'text/html' });
                return res.end('<h1>400 - Bad Request</h1><p>The "path" parameter must point to an .astro file</p>');
              }

              if (path.includes('..')) {
                res.writeHead(400, { 'Content-Type': 'text/html' });
                return res.end('<h1>400 - Bad Request</h1><p>Invalid "path" parameter</p>');
              }

              const templatePath = join(templatesDir, path);

              const Template = await loadAstroModule(templatePath);
              const htmlOutput = await processor(Template);
              const cleanHtmlOutput = removeAstroAttributes(htmlOutput);

              res.writeHead(200, { 'Content-Type': 'text/html' });
              return res.end(cleanHtmlOutput);
            }

            // Main view - render with EJS
            const templates = await scanTemplates(templatesDir);
            const sidebarHTML = generateTemplateHTML(templates);
            const enginesAvailable = engines.map(engine => ({
              name: engine.name,
              icon: engine.icon
            }));

            let selectedTemplate = {};
            const selectedPath = url.searchParams.get('template');
            if(selectedPath) {

              console.log('selectedTemplate', selectedTemplate)

              selectedTemplate = templates.find(t => t.relativePath === selectedPath) || null;
            }
            
            const html = await renderView({ templates, sidebarHTML, enginesAvailable, selectedTemplate });

            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(html);

          } catch (error) {
            res.writeHead(500, { 'Content-Type': 'text/html' });
            res.end(`<h1>500 - Server Error</h1><pre>${error.message}</pre>`);
          }
        });
        
        nodeServer.listen(port, () => {
          logger.info(`🚀 AstroMail dev server: http://localhost:${port}`);
          logger.info(`📧 Templates directory: ${templatesDir}`);
        });
        
        // Override Astro server
        if (server.httpServer) {
          server.httpServer.close();
        }
      }
    }
  };
}

// Render EJS view
async function renderView(data = {}) {
  const templateFilePath = join(__dirname, 'views', 'index.ejs');
  return ejs.renderFile(templateFilePath, data);
}

// Helper functions
async function scanTemplates(templatesDir) {
  try {
    const astroFiles = [];
    
    async function scanRecursive(currentDir) {
      const files = await readdir(currentDir);
      
      for (const file of files) {
        const fullPath = join(currentDir, file);
        const stats = await stat(fullPath);
        
        if (stats.isDirectory()) {
          // Recursión para subdirectorios
          await scanRecursive(fullPath);
        } else if (extname(file) === '.astro') {
          const relativePath = relative(templatesDir, fullPath).replace(/\\/g, '/');

          const fileName = file.startsWith('_') ? file.slice(1) : file;

          astroFiles.push({
            name: fileName.replace('.astro', ''),
            originalFileName: file,
            path: fullPath,
            relativePath: relativePath,
            isComponent: file.startsWith('_')
          });
        }
      }
    }
    
    await scanRecursive(templatesDir);
    return astroFiles;
  } catch (error) {
    return [];
  }
}



// Función para generar HTML del sidebar
function generateTemplateHTML(astroFiles) {
  // Construir árbol
  const tree = {};
  
  astroFiles.forEach(file => {
    const parts = file.relativePath.split('/');
    let current = tree;
    
    parts.forEach((part, index) => {
      if (index === parts.length - 1) {
        if (!current._files) current._files = [];
        current._files.push(file);
      } else {
        if (!current[part]) current[part] = {};
        current = current[part];
      }
    });
  });
  
  // Icons
  const folderIcon = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-5 flex-none"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" /></svg>`;
  
  const fileIcon = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-5 flex-none"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>`;

  const componentIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="fill-current size-5" viewBox="0 0 24 24"><path d="M19 10V7c0-1.103-.897-2-2-2h-3c0-1.654-1.346-3-3-3S8 3.346 8 5H5c-1.103 0-2 .897-2 2v3.881l.659.239C4.461 11.41 5 12.166 5 13s-.539 1.59-1.341 1.88L3 15.119V19c0 1.103.897 2 2 2h3.881l.239-.659C9.41 19.539 10.166 19 11 19s1.59.539 1.88 1.341l.239.659H17c1.103 0 2-.897 2-2v-3c1.654 0 3-1.346 3-3s-1.346-3-3-3zm0 4h-2l-.003 5h-2.545c-.711-1.22-2.022-2-3.452-2s-2.741.78-3.452 2H5v-2.548C6.22 15.741 7 14.43 7 13s-.78-2.741-2-3.452V7h5V5a1 1 0 0 1 2 0v2h5v5h2a1 1 0 0 1 0 2z"></path></svg>`;
  
  // Generar HTML recursivamente
  function renderTree(tree) {
    let html = '';
    
    Object.keys(tree).forEach(key => {
      if (key !== '_files') {
        html += `
          <li class="w-full">
            <details class="w-full">
              <summary>${folderIcon} ${key}</summary>
              <ul class="w-auto">${renderTree(tree[key])}</ul>
            </details>
          </li>`;
      }
    });
    
    if (tree._files) {
      tree._files.forEach(file => {
        const icon = file.originalFileName.startsWith('_') ? componentIcon : fileIcon;
        html += `
          <li class="w-full">
            <a
              class="w-full"
              href="#"
              data-template="${file.relativePath}"
              @click.prevent="selectTemplate(${JSON.stringify(file).replace(/"/g, '&quot;')})"
            >
              ${icon} <span class="truncate">${file.name}</span>
            </a>
          </li>`;
      });
    }
    
    return html;
  }
  
  return `
    <ul class="menu menu-lg w-full">
      ${renderTree(tree)}
    </ul>`;
}

function removeAstroAttributes(html) {
  const cleanHtml = html.replace(/\s*data-astro-[^=]*="[^"]*"/g, '');
  return cleanHtml;
}