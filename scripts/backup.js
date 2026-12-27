// Copia la base de datos sin parar el bot: npm run backup [carpeta]
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { DB_FILE, ROOT } from '../src/config.js';

const dir = path.resolve(process.argv[2] ?? path.join(ROOT, 'backups'));
const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' }).replace(' ', '_').replaceAll(':', '-');
const file = path.join(dir, `bot-${stamp}.db`);
fs.mkdirSync(dir, { recursive: true });
const db = new Database(DB_FILE, { fileMustExist: true });
await db.backup(file);
db.close();
console.log(`Copia guardada en ${file}`);
