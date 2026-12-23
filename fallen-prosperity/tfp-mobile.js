// Fit the game to the part of the screen you can really see (phone toolbars eat the bottom). Load last.
(() => {
  const view = window.visualViewport;
  const fit = () => {
    // skip while pinch-zoomed or typing, so the table does not jump around
    if (view && view.scale > 1.01 || document.activeElement?.id === 'chat-text') return;
    document.documentElement.style.setProperty('--app-h', (view ? view.height : innerHeight) + 'px');
    if (typeof fitTable === 'function') fitTable();
  };
  (view || window).addEventListener('resize', fit);
  addEventListener('load', fit);
  fit();
})();
