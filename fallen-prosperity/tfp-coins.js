// Soul Coin bar in the lobby
(() => {
  const bar = document.createElement('div');
  bar.id = 'coinbar';
  bar.innerHTML = '<span class="amount" role="status"></span><button aria-label="Get more Soul Coins"></button>';
  document.getElementById('hall').append(bar);
  const amount = bar.firstChild;
  const paint = () => {
    const text = coins.toLocaleString() + ' Soul Coins';
    if (amount.textContent !== text) amount.textContent = text;
  };
  bar.lastChild.onclick = () => window.tfpTapFx?.toast('✦ Getting more Soul Coins is coming soon');
  paint();
  setInterval(paint, 500);
})();
