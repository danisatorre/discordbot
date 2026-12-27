import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { ROOT } from '../config.js';

const MIGRATIONS = path.join(ROOT, 'migrations');

// Aplica en orden los archivos NNN_nombre.sql que falten. La versión aplicada se
// guarda en user_version, dentro de la propia base de datos.
export function migrate(db, dir = MIGRATIONS) {
  const files = fs.readdirSync(dir).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  for (const file of files) {
    const version = Number(file.slice(0, 3));
    if (version <= db.pragma('user_version', { simple: true })) continue;
    db.transaction(() => {
      db.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
      db.pragma(`user_version = ${version}`);
    })();
  }
}

export function openDatabase(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL'); // seguro con WAL y escribe mucho menos en la microSD
  db.pragma('foreign_keys = ON');
  migrate(db);
  return db;
}
