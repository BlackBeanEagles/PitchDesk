export async function sessionRecord(action, key, value) {
  if (!globalThis.indexedDB)
    throw new Error(
      "Persistent research storage is unavailable in this browser.",
    );
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open("signaldesk-research-v1", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("records", { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(
          "records",
          action === "get" || action === "all" ? "readonly" : "readwrite",
        ),
        store = tx.objectStore("records");
      const req =
        action === "get"
          ? store.get(key)
          : action === "all"
            ? store.getAll()
            : action === "delete"
              ? store.delete(key)
              : store.put({ key, value });
      let result;
      req.onsuccess = () => (result = req.result);
      tx.oncomplete = () =>
        resolve(
          action === "get"
            ? result?.value
            : action === "all"
              ? result.map((x) => ({ key: x.key, value: x.value }))
              : result,
        );
      tx.onerror = () => reject(tx.error);
      tx.onabort = () =>
        reject(tx.error || new Error("Research storage aborted."));
    });
  } finally {
    db.close();
  }
}
