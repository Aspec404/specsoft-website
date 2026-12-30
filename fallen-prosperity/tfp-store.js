// POV store with a Kitty encounter. Load this file last.
(() => {
  const spot = document.getElementById('shop');
  const openShop = spot.onclick; // the game's existing shop menu
  const store = document.createElement('section');
  store.id = 'store';
  store.hidden = true;
  store.setAttribute('aria-label', "Kitty's store");
  store.innerHTML = `<div class="room"></div><p aria-live="polite"></p>
    <nav><button data-do="call">Call Kitty</button><button data-do="chat">Chat freely with Kitty</button><button data-do="leave">Just... nevermind</button></nav>`;
  document.body.append(store);

  const say = text => { store.querySelector('p').textContent = text; };
  const button = name => store.querySelector(`[data-do=${name}]`);
  let timer;

  button('call').onclick = () => {
    say('Kitty: "Nyaa~ a customer! Show me the coins first."');
    button('call').disabled = true;
    timer = setTimeout(() => { button('call').disabled = false; openShop.call(spot); }, 1600);
  };
  button('chat').onclick = () => say("Kitty's free chat isn't hooked up yet.");
  button('leave').onclick = () => {
    clearTimeout(timer);
    button('call').disabled = false;
    say('');
    store.hidden = true;
  };
  spot.onclick = () => { store.hidden = false; };
})();
