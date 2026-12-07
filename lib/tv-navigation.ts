export type Direction = "left" | "right" | "up" | "down";
export type FocusRect = { left: number; right: number; top: number; bottom: number };

export function isWebOsTv(userAgent: string) {
  return /(?:Web0S|webOS).*?(?:SmartTV|LG Browser|Large Screen)|(?:SmartTV|LG Browser|Large Screen).*?(?:Web0S|webOS)/i.test(userAgent);
}

export function isTvMode() {
  return typeof document !== "undefined" && document.documentElement.dataset.webvaultTv === "true";
}

export function directionForKey(key: string, keyCode: number): Direction | undefined {
  switch (key || String(keyCode)) {
    case "ArrowLeft": case "Left": case "37": return "left";
    case "ArrowRight": case "Right": case "39": return "right";
    case "ArrowUp": case "Up": case "38": return "up";
    case "ArrowDown": case "Down": case "40": return "down";
  }
  if (key === "Unidentified") return directionForKey("", keyCode);
}

export function directionalScore(origin: FocusRect, candidate: FocusRect, direction: Direction) {
  const horizontal = direction === "left" || direction === "right";
  const forward = direction === "right" || direction === "down";
  const a = horizontal ? [origin.left, origin.right, origin.top, origin.bottom] : [origin.top, origin.bottom, origin.left, origin.right];
  const b = horizontal ? [candidate.left, candidate.right, candidate.top, candidate.bottom] : [candidate.top, candidate.bottom, candidate.left, candidate.right];
  const primary = (((b[0]+b[1]) - (a[0]+a[1])) / 2) * (forward ? 1 : -1);
  if (primary < 4) return Infinity;
  const crossGap = Math.max(a[2] - b[3], b[2] - a[3], 0);
  const crossCenter = Math.abs((b[2]+b[3]-a[2]-a[3])/2);
  return primary + crossGap * 3 + crossCenter * 0.24;
}
