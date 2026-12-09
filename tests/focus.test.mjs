import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
  rememberFocus,
  restoreFocus,
  focusMain,
} from "../src/accessibility.js";

test("focus restoration retains text selection and handles removed or disabled controls", () => {
  const dom = new JSDOM(
      '<div id="app"><input id="search" value="company"><main id="main-content" tabindex="-1"></main></div>',
    ),
    d = dom.window.document;
  const input = d.querySelector("input");
  input.focus();
  input.setSelectionRange(2, 4);
  const focus = rememberFocus(d);
  d.querySelector("#app").innerHTML =
    '<input id="search" value="company"><main id="main-content" tabindex="-1"></main>';
  restoreFocus(d, focus);
  assert.equal(d.activeElement.id, "search");
  assert.equal(d.activeElement.selectionStart, 2);
  assert.equal(d.activeElement.selectionEnd, 4);
  d.querySelector("input").disabled = true;
  focusMain(d);
  restoreFocus(d, focus);
  assert.equal(d.activeElement.id, "main-content");
  d.querySelector("input").remove();
  assert.doesNotThrow(() => restoreFocus(d, focus));
  restoreFocus(d, null);
  dom.window.close();
});
test("attribute-based focus identity survives rerender while outside controls are ignored", () => {
  const dom = new JSDOM(
      '<button id="outside">Outside</button><div id="app"><button data-source="source:p1">Source</button></div>',
    ),
    d = dom.window.document;
  d.querySelector("[data-source]").focus();
  const focus = rememberFocus(d);
  d.querySelector("#app").innerHTML =
    '<button data-source="source:p1">Source again</button>';
  restoreFocus(d, focus);
  assert.equal(d.activeElement.dataset.source, "source:p1");
  d.querySelector("#outside").focus();
  assert.equal(rememberFocus(d), null);
  dom.window.close();
});
