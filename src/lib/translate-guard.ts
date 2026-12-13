// Browser page translators (e.g. Chrome's built-in Google Translate) replace React's
// text nodes with their own <font> elements. When React later removes or moves one of
// those nodes it throws NotFoundError and the whole page falls back to the error screen.
// This guard lets those DOM calls succeed quietly when the node was already moved.
export function installTranslateGuard() {
  if (typeof Node === "undefined" || (window as unknown as { __nexoraDomGuard?: boolean }).__nexoraDomGuard) return;
  (window as unknown as { __nexoraDomGuard?: boolean }).__nexoraDomGuard = true;
  const originalRemove = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) {
      if (child.parentNode) child.parentNode.removeChild(child);
      return child;
    }
    return originalRemove.call(this, child) as T;
  };
  const originalInsert = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, reference: Node | null): T {
    if (reference && reference.parentNode !== this) return originalInsert.call(this, node, null) as T;
    return originalInsert.call(this, node, reference) as T;
  };
}

if (typeof window !== "undefined") installTranslateGuard();
