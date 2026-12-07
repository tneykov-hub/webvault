import { isWebOsTv } from "@/lib/tv-navigation";

const eligible = "a[href], button, input:not([type=hidden]), textarea, select, [tabindex]:not([tabindex='-1'])";

export function tvPreference() {
  const requested = new URLSearchParams(location.search).get("tv");
  if (requested === "1" || requested === "0") {
    try { sessionStorage.setItem("webvault-tv", requested); } catch { /* Optional preference. */ }
    return requested === "1";
  }
  try {
    const saved = sessionStorage.getItem("webvault-tv");
    if (saved !== null) return saved === "1";
  } catch { /* TV browser may restrict storage. */ }
  return isWebOsTv(navigator.userAgent);
}

export function moveAwayFromInput(el: HTMLElement) {
  return el.matches('input:not([type=button],[type=submit],[type=reset],[type=checkbox],[type=radio],[type=file]), textarea, [contenteditable=true]');
}

function visible(el: HTMLElement) {
  return el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible"
    && !el.closest('[hidden], [inert], [aria-hidden=true]');
}

export function alternateDialog() {
  return Array.from(document.querySelectorAll<HTMLElement>('[role=dialog], [role=alertdialog], [role=menu]'))
    .filter(visible).at(-1);
}

export function findTargets(scope: Document | HTMLElement) {
  return Array.from(scope.querySelectorAll<HTMLElement>(eligible)).filter((el) =>
    visible(el) && el.tabIndex >= 0 && !el.matches(':disabled, [aria-disabled=true]')
  );
}
