import * as nodefs from 'node:fs/promises';
import pg from 'pg';

/**
 * Camada de documentos com a mesma API usada pelo FileStore (node:fs/promises).
 * Sem DATABASE_URL: usa o disco (comportamento original).
 * Com DATABASE_URL: grava cada "arquivo" numa linha da tabela banco_docs no Postgres.
 */
const databaseUrl = (process.env.DATABASE_URL || '').trim();
const pool = databaseUrl ? new pg.Pool({ connectionString: databaseUrl, max: 3, idleTimeoutMillis: 30000 }) : null;
let ready: Promise<void> | null = null;

export const usingPostgres = Boolean(pool);

function db(): pg.Pool {
  if (!pool) throw new Error('DATABASE_URL ausente');
  return pool;
}

async function init(): Promise<void> {
  if (!ready) {
    ready = db().query(
      'CREATE TABLE IF NOT EXISTS banco_docs (path text PRIMARY KEY, content text, is_dir boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now())'
    ).then(() => undefined);
    ready.catch(() => { ready = null; });
  }
  return ready;
}

function norm(path: string): string {
  const p = String(path).replace(/\/+$/, '');
  return p === '' ? '/' : p;
}

function enoent(path: string): NodeJS.ErrnoException {
  const error = new Error("ENOENT: no such file or directory, '" + path + "'") as NodeJS.ErrnoException;
  error.code = 'ENOENT';
  return error;
}

function parents(path: string): string[] {
  const out: string[] = [];
  let current = path;
  while (current.lastIndexOf('/') > 0) {
    current = current.slice(0, current.lastIndexOf('/'));
    out.push(current);
  }
  return out;
}

async function pgMkdir(path: string, options?: { recursive?: boolean }): Promise<undefined> {
  await init();
  const p = norm(path);
  const paths = options?.recursive ? [p, ...parents(p)] : [p];
  for (const item of paths) {
    await db().query('INSERT INTO banco_docs(path, is_dir) VALUES ($1, true) ON CONFLICT (path) DO NOTHING', [item]);
  }
  return undefined;
}

async function pgReadFile(path: string, options?: unknown): Promise<string | Buffer> {
  await init();
  const p = norm(path);
  const result = await db().query('SELECT content FROM banco_docs WHERE path = $1 AND NOT is_dir', [p]);
  if (result.rowCount === 0) throw enoent(p);
  const content = String(result.rows[0].content ?? '');
  const encoding = typeof options === 'string' ? options : (options as { encoding?: string } | undefined)?.encoding;
  return encoding ? content : Buffer.from(content, 'utf8');
}

async function pgWriteFile(path: string, data: string | Uint8Array): Promise<void> {
  await init();
  const p = norm(path);
  const content = typeof data === 'string' ? data : Buffer.from(data).toString('utf8');
  await db().query(
    'INSERT INTO banco_docs(path, content, is_dir, updated_at) VALUES ($1, $2, false, now()) ON CONFLICT (path) DO UPDATE SET content = EXCLUDED.content, is_dir = false, updated_at = now()',
    [p, content]
  );
}

async function pgRename(from: string, to: string): Promise<void> {
  await init();
  const a = norm(from);
  const b = norm(to);
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    const found = await client.query('SELECT 1 FROM banco_docs WHERE path = $1', [a]);
    if (found.rowCount === 0) throw enoent(a);
    await client.query('DELETE FROM banco_docs WHERE path = $1 OR left(path, length($1) + 1) = $1 || \'/\'', [b]);
    await client.query(
      'UPDATE banco_docs SET path = $2 || substr(path, length($1) + 1), updated_at = now() WHERE path = $1 OR left(path, length($1) + 1) = $1 || \'/\'',
      [a, b]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function pgRm(path: string, options?: { recursive?: boolean; force?: boolean }): Promise<void> {
  await init();
  const p = norm(path);
  const sql = options?.recursive
    ? 'DELETE FROM banco_docs WHERE path = $1 OR left(path, length($1) + 1) = $1 || \'/\''
    : 'DELETE FROM banco_docs WHERE path = $1';
  const result = await db().query(sql, [p]);
  if (result.rowCount === 0 && !options?.force) throw enoent(p);
}

function entry(name: string, isDir: boolean) {
  return { name, isDirectory: () => isDir, isFile: () => !isDir, isSymbolicLink: () => false };
}

async function pgStat(path: string) {
  await init();
  const p = norm(path);
  const result = await db().query('SELECT is_dir, length(coalesce(content, \'\')) AS size, updated_at FROM banco_docs WHERE path = $1', [p]);
  if (result.rowCount === 0) throw enoent(p);
  const row = result.rows[0];
  return { ...entry(p, Boolean(row.is_dir)), size: Number(row.size), mtime: new Date(row.updated_at) };
}

async function pgReaddir(path: string, options?: { withFileTypes?: boolean }) {
  await init();
  const p = norm(path);
  const exists = await db().query('SELECT is_dir FROM banco_docs WHERE path = $1', [p]);
  if (exists.rowCount === 0 || !exists.rows[0].is_dir) throw enoent(p);
  const prefix = p === '/' ? '/' : p + '/';
  const result = await db().query(
    "SELECT substr(path, length($1) + 1) AS name, is_dir FROM banco_docs WHERE left(path, length($1)) = $1 AND path <> $2 AND position('/' in substr(path, length($1) + 1)) = 0 ORDER BY 1",
    [prefix, p]
  );
  const rows = result.rows as { name: string; is_dir: boolean }[];
  return options?.withFileTypes ? rows.map((row) => entry(row.name, row.is_dir)) : rows.map((row) => row.name);
}

export const mkdir = (pool ? pgMkdir : nodefs.mkdir) as unknown as typeof nodefs.mkdir;
export const readFile = (pool ? pgReadFile : nodefs.readFile) as unknown as typeof nodefs.readFile;
export const writeFile = (pool ? pgWriteFile : nodefs.writeFile) as unknown as typeof nodefs.writeFile;
export const rename = (pool ? pgRename : nodefs.rename) as unknown as typeof nodefs.rename;
export const rm = (pool ? pgRm : nodefs.rm) as unknown as typeof nodefs.rm;
export const stat = (pool ? pgStat : nodefs.stat) as unknown as typeof nodefs.stat;
export const readdir = (pool ? pgReaddir : nodefs.readdir) as unknown as typeof nodefs.readdir;
