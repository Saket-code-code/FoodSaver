import { copyFile, mkdir } from 'node:fs/promises';

await mkdir('server/dist/db', { recursive: true });
await copyFile('server/src/db/schema.sql', 'server/dist/db/schema.sql');
