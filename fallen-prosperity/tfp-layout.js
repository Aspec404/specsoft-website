// Keeps the deck and pile above your hand's text on any screen size. Load last.
const tableBox = document.querySelector('.table'), handBox = $('hand').parentElement;
function fitTable() {
  // hand card size follows the screen
  document.documentElement.style.setProperty('--k', Math.max(.7, Math.min(1.4, innerHeight / 600, innerWidth / 340)).toFixed(2));
  tableBox.style.top = tableBox.style.height = '';
  const line = tableBox.getBoundingClientRect().top, floor = handBox.getBoundingClientRect().top;
  const k = +getComputedStyle(document.documentElement).getPropertyValue('--k') || 1;
  const size = Math.max(Math.round(90 * k), Math.min(150, floor - line - 22)); // 22px for the "placed" label
  const top = Math.min(line, floor - size - 22);
  tableBox.style.setProperty('--cardh', size + 'px');
  tableBox.style.top = top + 'px';
  tableBox.style.height = floor - top - 16 + 'px';
}
new ResizeObserver(fitTable).observe(handBox);
addEventListener('resize', fitTable);
fitTable();
