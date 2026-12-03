/**
 * Stops the page scrolling behind an open menu or drawer.
 *
 * Locks <html>, not <body>: <html> has `overflow-x: clip` (globals.scss), so `overflow: hidden`
 * on <body> would make the body its own scroll box. The sticky header then sticks to that box
 * instead of the screen, and jumps off-screen on a scrolled page.
 *
 * Counted, so two overlays at once (the cart opened from the menu) don't unlock each other.
 * Returns the unlock function: use it as a useEffect cleanup.
 */
let locks = 0;

export function lockScroll(): () => void {
  const root = document.documentElement;
  if (locks++ === 0) root.style.overflow = 'hidden';
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--locks === 0) root.style.overflow = '';
  };
}
