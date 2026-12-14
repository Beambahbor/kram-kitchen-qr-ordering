import { drizzleDriver } from './drivers/drizzleDriver';
import { StoreError } from './storeHelpers';

export { StoreError };

export function getStorageBackend() {
  return 'supabase-drizzle';
}

export function getStore() {
  return drizzleDriver;
}
