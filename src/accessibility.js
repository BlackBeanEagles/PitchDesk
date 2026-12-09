const focusAttributes = [
  "data-action",
  "data-agent",
  "data-feature",
  "data-source",
  "data-company",
  "data-watch",
  "data-range",
  "data-tab",
];
export function rememberFocus(document) {
  const element = document.activeElement;
  if (!element?.closest?.("#app")) return null;
  let identity = element.id ? { id: element.id } : null;
  if (!identity)
    for (const attribute of focusAttributes) {
      if (element.hasAttribute(attribute)) {
        identity = { attribute, value: element.getAttribute(attribute) };
        break;
      }
    }
  if (!identity) return null;
  return {
    ...identity,
    ...(typeof element.selectionStart === "number"
      ? { start: element.selectionStart, end: element.selectionEnd }
      : {}),
  };
}
export function restoreFocus(document, identity) {
  if (!identity) return;
  const target = identity.id
    ? document.getElementById(identity.id)
    : [...document.querySelectorAll(`[${identity.attribute}]`)].find(
        (el) => el.getAttribute(identity.attribute) === identity.value,
      );
  if (!target || target.disabled) return;
  target.focus({ preventScroll: true });
  if (identity.start !== undefined && target.setSelectionRange) {
    try {
      target.setSelectionRange(identity.start, identity.end);
    } catch {
      /* Number inputs do not support text selection. */
    }
  }
}
export function focusMain(document) {
  document.getElementById("main-content")?.focus({ preventScroll: true });
}
