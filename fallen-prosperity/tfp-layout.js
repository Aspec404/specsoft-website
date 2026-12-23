// Keeps the deck and pile above your hand's text on any screen size. Load last.
const tableBox = document.querySelector('.table'), handBox = $('hand').parentElement;
function fitTable() {
  tableBox.style.top = tableBox.style.height = '';
  const line = tableBox.getBoundingClientRect().top, floor = handBox.getBoundingClientRect().top;
  const size = Math.max(64, Math.min(128, floor - line - 22)); // 22px for the "placed" label
  const top = Math.min(line, floor - size - 22);
  tableBox.style.setProperty('--cardh', size + 'px');
  tableBox.style.top = top + 'px';
  tableBox.style.height = floor - top - 16 + 'px';
}
new ResizeObserver(fitTable).observe(handBox);
addEventListener('resize', fitTable);
fitTable();
