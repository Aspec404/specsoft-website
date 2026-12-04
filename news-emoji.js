/* SPECSOFT(R) News emoji (news-emoji.js)
   Microsoft "Fluent Emoji" (MIT license, github.com/microsoft/fluentui-emoji) for news posts.

   HOW IT WORKS
   - The editor inserts the normal Unicode emoji into the message text, so the text stays portable and searchable.
   - When a post is shown, every emoji from the list below is swapped for its Fluent image.
   - If an image cannot load, that spot falls back to the visitor's own system emoji. Nothing ever breaks.

   WHERE THE IMAGES COME FROM
   - By default from the jsDelivr CDN copy of the official repo (BASE below).
   - To host them yourself instead: copy the repo's "assets" folder to your site and set
       window.SPECSOFT_EMOJI_BASE = '/emoji-assets/';      (before this script loads)
   - To switch look, change STYLE: 'Color' (flat, Windows 11 look), '3D' (glossy PNG) or 'Flat'. */
(function () {
    'use strict';
    if (window.SpecNewsEmoji) return;

    var BASE = window.SPECSOFT_EMOJI_BASE || 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/';
    var STYLE = 'Color';

    // [emoji, Fluent folder name, search words, group, hasSkinToneFolders]
    var DATA = [
        ['😀', 'Grinning face', 'smile happy', 'Smileys'], ['😃', 'Grinning face with big eyes', 'smile happy', 'Smileys'],
        ['😄', 'Grinning face with smiling eyes', 'smile happy', 'Smileys'], ['😁', 'Beaming face with smiling eyes', 'grin happy', 'Smileys'],
        ['😆', 'Grinning squinting face', 'laugh lol', 'Smileys'], ['😅', 'Grinning face with sweat', 'phew nervous', 'Smileys'],
        ['🤣', 'Rolling on the floor laughing', 'rofl lol funny', 'Smileys'], ['😂', 'Face with tears of joy', 'laugh lol funny cry', 'Smileys'],
        ['🙂', 'Slightly smiling face', 'smile ok', 'Smileys'], ['😉', 'Winking face', 'wink', 'Smileys'],
        ['😊', 'Smiling face with smiling eyes', 'blush happy', 'Smileys'], ['😇', 'Smiling face with halo', 'angel innocent', 'Smileys'],
        ['🥰', 'Smiling face with hearts', 'love adore', 'Smileys'], ['😍', 'Smiling face with heart-eyes', 'love wow', 'Smileys'],
        ['🤩', 'Star-struck', 'wow amazing', 'Smileys'], ['😘', 'Face blowing a kiss', 'kiss love', 'Smileys'],
        ['😋', 'Face savoring food', 'yum tasty', 'Smileys'], ['😛', 'Face with tongue', 'silly', 'Smileys'],
        ['😜', 'Winking face with tongue', 'silly joke', 'Smileys'], ['🤪', 'Zany face', 'crazy wild', 'Smileys'],
        ['🤔', 'Thinking face', 'hmm think', 'Smileys'], ['😐', 'Neutral face', 'meh', 'Smileys'],
        ['😑', 'Expressionless face', 'blank', 'Smileys'], ['🙄', 'Face with rolling eyes', 'eyeroll', 'Smileys'],
        ['😏', 'Smirking face', 'smirk', 'Smileys'], ['😬', 'Grimacing face', 'awkward', 'Smileys'],
        ['😴', 'Sleeping face', 'sleep zzz tired', 'Smileys'], ['😎', 'Smiling face with sunglasses', 'cool', 'Smileys'],
        ['🤓', 'Nerd face', 'geek smart', 'Smileys'], ['🥳', 'Partying face', 'party celebrate', 'Smileys'],
        ['😭', 'Loudly crying face', 'sob cry sad', 'Smileys'], ['😢', 'Crying face', 'tear sad', 'Smileys'],
        ['😡', 'Enraged face', 'angry mad', 'Smileys'], ['😱', 'Face screaming in fear', 'scared shock', 'Smileys'],
        ['😳', 'Flushed face', 'embarrassed', 'Smileys'], ['🥺', 'Pleading face', 'please puppy', 'Smileys'],
        ['😤', 'Face with steam from nose', 'triumph', 'Smileys'], ['🤯', 'Exploding head', 'mind blown', 'Smileys'],
        ['🥶', 'Cold face', 'freezing', 'Smileys'], ['🥵', 'Hot face', 'heat sweat', 'Smileys'],
        ['😈', 'Smiling face with horns', 'devil evil', 'Smileys'], ['💀', 'Skull', 'dead rip', 'Smileys'],
        ['👻', 'Ghost', 'boo spooky', 'Smileys'], ['🤡', 'Clown face', 'clown', 'Smileys'],
        ['🤖', 'Robot', 'bot ai', 'Smileys'], ['👾', 'Alien monster', 'game invader', 'Smileys'],
        ['💩', 'Pile of poo', 'poop', 'Smileys'], ['🙈', 'See-no-evil monkey', 'monkey shy', 'Smileys'],
        ['👀', 'Eyes', 'look watch', 'Smileys'],

        ['👍', 'Thumbs up', 'like yes good', 'Hands', 1], ['👎', 'Thumbs down', 'dislike no bad', 'Hands', 1],
        ['👏', 'Clapping hands', 'applause bravo', 'Hands', 1], ['🙌', 'Raising hands', 'hooray praise', 'Hands', 1],
        ['🙏', 'Folded hands', 'pray thanks please', 'Hands', 1], ['💪', 'Flexed biceps', 'strong muscle', 'Hands', 1],
        ['👋', 'Waving hand', 'hello hi bye', 'Hands', 1], ['✌', 'Victory hand', 'peace', 'Hands', 1],
        ['👌', 'OK hand', 'okay perfect', 'Hands', 1],

        ['❤', 'Red heart', 'love', 'Hearts'], ['🧡', 'Orange heart', 'love', 'Hearts'], ['💛', 'Yellow heart', 'love', 'Hearts'],
        ['💚', 'Green heart', 'love', 'Hearts'], ['💙', 'Blue heart', 'love', 'Hearts'], ['💜', 'Purple heart', 'love', 'Hearts'],
        ['🖤', 'Black heart', 'love dark', 'Hearts'], ['🤍', 'White heart', 'love', 'Hearts'], ['💔', 'Broken heart', 'sad', 'Hearts'],
        ['💯', 'Hundred points', '100 perfect', 'Hearts'], ['✨', 'Sparkles', 'new shine magic', 'Hearts'],
        ['⭐', 'Star', 'favorite', 'Hearts'], ['🌟', 'Glowing star', 'shine', 'Hearts'], ['💫', 'Dizzy', 'stars', 'Hearts'],
        ['💥', 'Collision', 'boom bang', 'Hearts'], ['🔥', 'Fire', 'hot lit flame', 'Hearts'], ['⚡', 'High voltage', 'lightning zap fast', 'Hearts'],
        ['✅', 'Check mark button', 'done yes', 'Hearts'], ['❌', 'Cross mark', 'no wrong', 'Hearts'], ['⚠', 'Warning', 'caution alert', 'Hearts'],
        ['❗', 'Red exclamation mark', 'important', 'Hearts'], ['❓', 'Red question mark', 'question', 'Hearts'],
        ['🆕', 'NEW button', 'new', 'Hearts'], ['🔴', 'Red circle', 'live record', 'Hearts'], ['🟢', 'Green circle', 'online ok', 'Hearts'],
        ['🔵', 'Blue circle', 'dot', 'Hearts'], ['🟡', 'Yellow circle', 'dot', 'Hearts'], ['➡', 'Right arrow', 'next', 'Hearts'], ['⬆', 'Up arrow', 'up', 'Hearts'],

        ['🎉', 'Party popper', 'celebrate congrats', 'Fun'], ['🎊', 'Confetti ball', 'celebrate', 'Fun'], ['🎈', 'Balloon', 'party', 'Fun'],
        ['🎁', 'Wrapped gift', 'present giveaway', 'Fun'], ['🏆', 'Trophy', 'winner champion', 'Fun'], ['🥇', '1st place medal', 'gold first', 'Fun'],
        ['🏅', 'Sports medal', 'award', 'Fun'], ['👑', 'Crown', 'king queen', 'Fun'], ['💎', 'Gem stone', 'diamond rare', 'Fun'],
        ['🎮', 'Video game', 'controller gaming', 'Fun'], ['🕹', 'Joystick', 'arcade', 'Fun'], ['🎯', 'Bullseye', 'target goal', 'Fun'],
        ['🎲', 'Game die', 'dice luck', 'Fun'], ['🧩', 'Puzzle piece', 'puzzle', 'Fun'], ['🎵', 'Musical note', 'music', 'Fun'],
        ['🎧', 'Headphone', 'music listen', 'Fun'], ['🎬', 'Clapper board', 'movie film', 'Fun'], ['⚔', 'Crossed swords', 'battle fight', 'Fun'],
        ['🔮', 'Crystal ball', 'magic', 'Fun'], ['🪄', 'Magic wand', 'magic', 'Fun'], ['💬', 'Speech balloon', 'chat message', 'Fun'],
        ['💭', 'Thought balloon', 'think', 'Fun'],

        ['📢', 'Loudspeaker', 'announce news', 'Tech'], ['📣', 'Megaphone', 'announce', 'Tech'], ['🔔', 'Bell', 'notify alert', 'Tech'],
        ['📰', 'Newspaper', 'news', 'Tech'], ['📅', 'Calendar', 'date event', 'Tech'], ['⏰', 'Alarm clock', 'time', 'Tech'],
        ['🚀', 'Rocket', 'launch release', 'Tech'], ['🛠', 'Hammer and wrench', 'tools build fix', 'Tech'], ['🔧', 'Wrench', 'fix tool', 'Tech'],
        ['⚙', 'Gear', 'settings', 'Tech'], ['💻', 'Laptop', 'computer code', 'Tech'], ['🖥', 'Desktop computer', 'pc', 'Tech'],
        ['📱', 'Mobile phone', 'phone', 'Tech'], ['💡', 'Light bulb', 'idea tip', 'Tech'], ['🔒', 'Locked', 'lock private', 'Tech'],
        ['🔓', 'Unlocked', 'unlock open', 'Tech'], ['🔑', 'Key', 'access', 'Tech'], ['🛡', 'Shield', 'safe protect', 'Tech'],
        ['📌', 'Pushpin', 'pin', 'Tech'], ['📎', 'Paperclip', 'attach', 'Tech'], ['🔗', 'Link', 'url', 'Tech'],
        ['📝', 'Memo', 'note write', 'Tech'], ['📚', 'Books', 'read docs', 'Tech'], ['🔍', 'Magnifying glass tilted left', 'search find', 'Tech'],
        ['🧪', 'Test tube', 'lab experiment', 'Tech'], ['🧬', 'DNA', 'science', 'Tech'], ['🚨', 'Police car light', 'siren alert', 'Tech'],

        ['🌍', 'Globe showing Europe-Africa', 'world earth', 'Nature'], ['🌈', 'Rainbow', 'pride', 'Nature'], ['☀', 'Sun', 'sunny', 'Nature'],
        ['🌙', 'Crescent moon', 'night', 'Nature'], ['❄', 'Snowflake', 'winter cold', 'Nature'], ['🎄', 'Christmas tree', 'xmas holiday', 'Nature'],
        ['🎃', 'Jack-o-lantern', 'halloween pumpkin', 'Nature'], ['🌸', 'Cherry blossom', 'flower spring', 'Nature'], ['🌹', 'Rose', 'flower', 'Nature'],
        ['🍀', 'Four leaf clover', 'luck', 'Nature'], ['🌱', 'Seedling', 'grow', 'Nature'], ['🐱', 'Cat face', 'cat kitty', 'Nature'],
        ['🐶', 'Dog face', 'dog puppy', 'Nature'], ['🦊', 'Fox', 'fox', 'Nature'], ['🐼', 'Panda', 'panda', 'Nature'],
        ['🐸', 'Frog', 'frog', 'Nature'], ['🦄', 'Unicorn', 'magic', 'Nature'], ['🐉', 'Dragon', 'fantasy', 'Nature'],
        ['🍕', 'Pizza', 'food', 'Nature'], ['🍔', 'Hamburger', 'food burger', 'Nature'], ['🍟', 'French fries', 'food', 'Nature'],
        ['🍿', 'Popcorn', 'movie snack', 'Nature'], ['🍩', 'Doughnut', 'donut sweet', 'Nature'], ['🍪', 'Cookie', 'sweet', 'Nature'],
        ['☕', 'Hot beverage', 'coffee tea', 'Nature'], ['🧋', 'Bubble tea', 'boba drink', 'Nature']
    ];

    var GROUPS = ['Smileys', 'Hands', 'Hearts', 'Fun', 'Tech', 'Nature'];
    // these default to text style, so the picker adds the "emoji style" selector when inserting them
    var TEXT_DEFAULT = '❤⚠⚙🛠🕹🖥⚔🛡☀❄✌➡⬆';

    var list = DATA.map(function (r) { return { c: r[0], n: r[1], k: r[2], g: r[3], skin: !!r[4] }; });
    var byChar = {};
    list.forEach(function (e) { byChar[e.c] = e; });

    function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    var RE = new RegExp(list.map(function (e) { return esc(e.c) + '\\uFE0F?'; }).sort(function (a, b) { return b.length - a.length; }).join('|'), 'g');

    function url(e) {
        var file = e.n.toLowerCase().replace(/ /g, '_');
        var style = STYLE, tag = style === '3D' ? '3d' : style.toLowerCase(), ext = style === '3D' ? 'png' : 'svg';
        var folder = BASE + encodeURIComponent(e.n) + '/';
        return e.skin ? folder + 'Default/' + style + '/' + file + '_' + tag + '_default.' + ext
                      : folder + style + '/' + file + '_' + tag + '.' + ext;
    }

    // an <img> for one emoji; if the image fails the visitor's own emoji takes its place
    function img(e, shown) {
        var im = document.createElement('img');
        im.className = 'nw-emoji';
        im.alt = shown || e.c; im.src = url(e);
        im.draggable = false; im.loading = 'lazy'; im.decoding = 'async'; im.referrerPolicy = 'no-referrer';
        im.addEventListener('error', function () {
            if (im.parentNode) im.parentNode.replaceChild(document.createTextNode(shown || e.c), im);
        });
        return im;
    }

    window.SpecNewsEmoji = {
        list: list,
        groups: GROUPS,
        url: url,
        img: img,
        // text to put into the textarea for an emoji
        insertText: function (e) { return TEXT_DEFAULT.indexOf(e.c) >= 0 ? e.c + '\uFE0F' : e.c; },
        // quick check: does this text hold any emoji we can draw?
        has: function (text) { RE.lastIndex = 0; return RE.test(String(text || '')); },
        // appends text to parent, swapping known emoji for Fluent images
        append: function (parent, text) {
            text = String(text);
            var last = 0, m;
            RE.lastIndex = 0;
            while ((m = RE.exec(text))) {
                var e = byChar[m[0].replace(/\uFE0F/g, '')];
                if (!e) continue;
                if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
                parent.appendChild(img(e, m[0]));
                last = m.index + m[0].length;
            }
            if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
        }
    };
})();
