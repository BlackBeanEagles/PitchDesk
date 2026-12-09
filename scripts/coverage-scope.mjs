// Load the whole declared critical scope, so untested modules cannot disappear
// from coverage. DOM page workflows are tested separately on the built app.
import "../src/dataset.js";
import "../src/evidence-policy.js";
import "../src/engine.js";
import "../src/api.js";
import "../src/workflows.js";
import "../src/market.js";
import "../src/market-info.js";
import "../src/client-api.js";
import "../src/session-store.js";
import "../src/workspace-backup.js";
import "../src/navigation.js";
import "../src/chart-view.js";
import "../src/research-review.js";
import "../src/accessibility.js";
import "../src/server/http.js";
import "../src/server/ollama.js";
import "../src/server/local-server.js";
import "../src/server/hosted-handler.js";
