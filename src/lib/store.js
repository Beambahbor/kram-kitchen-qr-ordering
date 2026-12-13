import { blobDriver } from './drivers/blobDriver';
import { postgresDriver } from './drivers/postgresDriver';
import { sqliteDriver } from './drivers/sqliteDriver';
import { StoreError } from './storeHelpers';

export { StoreError };

export function getStorageBackend() {
  if (process.env.DATABASE_URL || process.env.POSTGRES_URL) {
    return 'postgres';
  }
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) {
    return 'vercel-blob';
  }
  return 'sqlite';
}

export function getStore() {
  const backend = getStorageBackend();
  if (backend === 'postgres') return postgresDriver;
  if (backend === 'vercel-blob') return blobDriver;
  return sqliteDriver;
}
