export function createSessionStore(factory) {
  return async function record(action, key, value) {
    if (!["get", "all", "put", "delete"].includes(action))
      throw new Error("Unknown research storage action.");
    if (action !== "all" && (typeof key !== "string" || !key))
      throw new Error("Research storage key is required.");
    if (!factory)
      throw new Error(
        "Persistent research storage is unavailable in this browser.",
      );
    const db = await new Promise((resolve, reject) => {
      const request = factory.open("signaldesk-research-v1", 1);
      let blocked = false;
      request.onupgradeneeded = () =>
        request.result.createObjectStore("records", { keyPath: "key" });
      request.onblocked = () => {
        blocked = true;
        reject(
          new Error(
            "Research storage is blocked. Close other tabs using this workspace and retry.",
          ),
        );
      };
      request.onerror = () =>
        reject(
          request.error || new Error("Research storage could not be opened."),
        );
      request.onsuccess = () => {
        if (blocked) request.result.close();
        else resolve(request.result);
      };
    });
    db.onversionchange = () => db.close();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction(
            "records",
            action === "get" || action === "all" ? "readonly" : "readwrite",
          ),
          store = transaction.objectStore("records");
        const request =
          action === "get"
            ? store.get(key)
            : action === "all"
              ? store.getAll()
              : action === "delete"
                ? store.delete(key)
                : store.put({ key, value });
        let result;
        request.onsuccess = () => {
          result = request.result;
        };
        transaction.oncomplete = () =>
          resolve(
            action === "get"
              ? result?.value
              : action === "all"
                ? result.map((x) => ({ key: x.key, value: x.value }))
                : result,
          );
        transaction.onerror = () =>
          reject(
            transaction.error ||
              new Error("Research storage transaction failed."),
          );
        transaction.onabort = () =>
          reject(transaction.error || new Error("Research storage aborted."));
      });
    } finally {
      db.close();
    }
  };
}
export const sessionRecord = (...args) =>
  createSessionStore(globalThis.indexedDB)(...args);
