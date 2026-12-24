// Keeps the deck and pile above your hand's text on any screen size. Load last.
const tableBox = document.querySelector('.table'), handBox = $('hand').parentElement;
function fitTable() {
  const root = document.documentElement.style;
  // hand card size follows the screen
  root.setProperty('--k', Math.max(.7, Math.min(1.4, innerHeight / 600, innerWidth / 340)).toFixed(2));
  root.removeProperty('--line');
  tableBox.style.height = '';
  const usual = tableBox.getBoundingClientRect().top, floor = handBox.getBoundingClientRect().top;
  const size = Math.round(Math.max(72, Math.min(132, innerHeight * .17)));
  // cards lie tilted, so they only look about 60% as tall; that much counter must show above your hand
  const line = Math.min(usual, floor - size * .66 - 30);
  tableBox.style.setProperty('--cardh', size + 'px');
  // moving the line moves the counter art, Akira and the cards together
  if (line < usual) root.setProperty('--line', line + 'px');
  tableBox.style.height = floor - line - 24 + 'px';
}
new ResizeObserver(fitTable).observe(handBox);
addEventListener('resize', fitTable);
fitTable();
