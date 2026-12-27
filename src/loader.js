import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './config.js';
import { logger } from './utils/logger.js';

// Carga cada archivo .js de una carpeta. Una subcarpeta cuenta como un módulo si
// tiene index.js.
async function loadFolder(name) {
  const dir = path.join(ROOT, 'src', name);
  const modules = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name, entry.isDirectory() ? 'index.js' : '');
    if (!file.endsWith('.js') && !entry.isDirectory()) continue;
    if (!fs.existsSync(file)) continue;
    const { default: module } = await import(pathToFileURL(file).href);
    if (typeof module?.execute !== 'function') throw new Error(`${file} no exporta por defecto un objeto con execute()`);
    modules.push(module);
  }
  return modules;
}

// Un comando es { data, execute(interaction, ctx), autocomplete?, buttons? }.
// buttons asocia el prefijo de un customId ("prefijo:dato:dato") a su función.
export async function loadCommands() {
  const commands = new Map();
  const buttons = new Map();
  for (const command of await loadFolder('commands')) {
    commands.set(command.data.name, command);
    for (const [prefix, handler] of Object.entries(command.buttons ?? {})) buttons.set(prefix, handler);
  }
  return { commands, buttons };
}

// Un evento es { name, once?, execute(ctx, ...args) }.
export async function registerEvents(ctx) {
  for (const event of await loadFolder('events')) {
    ctx.client[event.once ? 'once' : 'on'](event.name, async (...args) => {
      if (ctx.stopping) return;
      try {
        await event.execute(ctx, ...args);
      } catch (err) {
        logger.error(`Fallo en el evento ${event.name}`, err);
      }
    });
  }
}
