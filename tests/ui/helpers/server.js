// Servidor para las pruebas de interfaz: borra la base aislada y arranca la app, que la recrea con los datos demo.
import fs from 'node:fs';

const db = process.env.DB_PATH;
if (db !== 'data/e2e.db') throw new Error('Este arranque solo puede borrar data/e2e.db');
for (const file of [db, `${db}-wal`, `${db}-shm`]) fs.rmSync(file, { force: true });
await import('../../../src/server.js');
