import { Store } from "../packages/storage/store.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

// Only sheet tests need an existing character. Use the normal restore flow.
export function characterBackup(state = rangerSample()) {
  const store = new Store(":memory:");
  try {
    return JSON.stringify(store.backup(store.create(state, "").id));
  } finally {
    store.close();
  }
}
