import test from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { createSessionStore, sessionRecord } from "../src/session-store.js";

test("IndexedDB sessions persist across store instances, clone inputs and support list/delete", async () => {
  const factory = new IDBFactory(),
    first = createSessionStore(factory),
    second = createSessionStore(factory),
    value = { dataset: { name: "Saved research" } };
  await first("put", "saved-1", value);
  value.dataset.name = "Changed outside storage";
  assert.equal((await second("get", "saved-1")).dataset.name, "Saved research");
  assert.equal((await second("all"))[0].key, "saved-1");
  await first("delete", "saved-1");
  assert.equal(await second("get", "saved-1"), undefined);
  assert.deepEqual(await second("all"), []);
});
test("failed IndexedDB writes preserve prior records and permit later successful writes", async () => {
  const store = createSessionStore(new IDBFactory());
  await store("put", "active", { value: "original" });
  await assert.rejects(store("put", "active", { invalid: () => {} }), {
    name: "DataCloneError",
  });
  assert.deepEqual(await store("get", "active"), { value: "original" });
  await store("put", "next", { value: "valid" });
  assert.equal((await store("all")).length, 2);
});
test("unsupported storage and invalid operations fail explicitly", async () => {
  await assert.rejects(
    createSessionStore(undefined)("get", "active"),
    /unavailable/,
  );
  await assert.rejects(sessionRecord("not-an-action", "active"), /Unknown/);
  await assert.rejects(
    createSessionStore(new IDBFactory())("get", ""),
    /key is required/,
  );
});
test("blocked/open-failed databases report actionable errors and close late connections", async () => {
  let closed = false;
  const factory = {
    open() {
      const request = {
        result: {
          close() {
            closed = true;
          },
        },
      };
      queueMicrotask(() => {
        request.onblocked();
        request.onsuccess();
      });
      return request;
    },
  };
  await assert.rejects(
    createSessionStore(factory)("get", "active"),
    /Close other tabs/,
  );
  assert.equal(closed, true);
  const failed = {
    open() {
      const request = { error: new Error("Storage denied") };
      queueMicrotask(() => request.onerror());
      return request;
    },
  };
  await assert.rejects(
    createSessionStore(failed)("get", "active"),
    /Storage denied/,
  );
});
