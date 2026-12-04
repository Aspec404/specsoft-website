/* SPECSOFT(R) News icon library (news-icons.js)
   A small set of general-purpose line icons (24x24, drawn with currentColor so they follow the theme).
   Used by the admin icon picker and by the public news display.
   The shapes below are fixed constants in this file. A post only stores the icon NAME, and the name is
   only ever used to look one of these up, so user text never reaches innerHTML. */
(function () {
    'use strict';
    if (window.SpecNewsIcons) return;

    var SHAPES = {
        megaphone: ['Megaphone', 'announce news', '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>'],
        bell: ['Bell', 'alert notification', '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'],
        star: ['Star', 'favorite featured', '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>'],
        heart: ['Heart', 'love community', '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>'],
        rocket: ['Rocket', 'launch release', '<path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22 22 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0"/><path d="M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>'],
        gift: ['Gift', 'reward giveaway', '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>'],
        trophy: ['Trophy', 'winner contest', '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.7V17c0 .6-.5 1-1.2 1.2C7.8 18.5 7 19.8 7 21"/><path d="M14 14.7V17c0 .6.5 1 1.2 1.2 1 .3 1.8 1.6 1.8 2.8"/><path d="M18 2H6v7a6 6 0 0 0 12 0z"/>'],
        crown: ['Crown', 'king premium', '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7z"/><path d="M5 20h14"/>'],
        flame: ['Flame', 'hot trending fire', '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.4 1-3 0 1.4 1 2.5 2.5 2.5z"/>'],
        zap: ['Lightning', 'fast power update', '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>'],
        sparkles: ['Sparkles', 'new magic', '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z"/>'],
        calendar: ['Calendar', 'event date schedule', '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'],
        clock: ['Clock', 'time soon countdown', '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'],
        info: ['Info', 'information notice', '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'],
        alert: ['Warning', 'alert caution', '<path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3z"/><path d="M12 9v4M12 17h.01"/>'],
        check: ['Check', 'done success live', '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>'],
        shield: ['Shield', 'safety security', '<path d="M20 13c0 5-3.5 7.5-7.7 8.9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/>'],
        lock: ['Lock', 'private locked', '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'],
        gamepad: ['Gamepad', 'game play', '<path d="M6 12h4M8 10v4M15 13h.01M18 11h.01"/><rect x="2" y="6" width="20" height="12" rx="4"/>'],
        cube: ['Cube', 'roblox 3d build', '<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>'],
        code: ['Code', 'dev software', '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>'],
        terminal: ['Terminal', 'console command', '<path d="m4 17 6-6-6-6M12 19h8"/>'],
        gear: ['Gear', 'settings maintenance', '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'],
        wrench: ['Wrench', 'fix tools', '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>'],
        globe: ['Globe', 'world website', '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>'],
        users: ['People', 'team community clan', '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>'],
        message: ['Chat', 'message discord', '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'],
        mail: ['Mail', 'email letter', '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>'],
        music: ['Music', 'audio sound', '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'],
        video: ['Video', 'film stream', '<path d="m22 8-6 4 6 4z"/><rect x="2" y="6" width="14" height="12" rx="2"/>'],
        image: ['Image', 'picture photo', '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'],
        download: ['Download', 'get file', '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'],
        link: ['Link', 'url chain', '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'],
        tag: ['Tag', 'sale label price', '<path d="M12.6 2.6a2 2 0 0 0-1.4-.6H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>'],
        cart: ['Cart', 'store shop', '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.1 2.1h2.7l2.7 12.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H5.1"/>'],
        book: ['Book', 'read guide docs', '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>'],
        bulb: ['Idea', 'tip lightbulb', '<path d="M15 14c.2-1 .7-1.7 1.5-2.5A5 5 0 0 0 8 8c0 1.3.5 2.5 1.5 3.5.8.8 1.3 1.5 1.5 2.5"/><path d="M9 18h6M10 22h4"/>'],
        chart: ['Chart', 'stats growth', '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>'],
        pin: ['Pin', 'location place', '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>']
    };

    var NS = 'http://www.w3.org/2000/svg';
    var list = Object.keys(SHAPES).map(function (k) { return { name: k, label: SHAPES[k][0], tags: SHAPES[k][1] }; });

    window.SpecNewsIcons = {
        list: list,
        has: function (name) { return Object.prototype.hasOwnProperty.call(SHAPES, name); },
        // returns a fresh <svg> or null for an unknown name
        svg: function (name) {
            if (!Object.prototype.hasOwnProperty.call(SHAPES, name)) return null;
            var s = document.createElementNS(NS, 'svg');
            s.setAttribute('viewBox', '0 0 24 24');
            s.setAttribute('fill', 'none');
            s.setAttribute('stroke', 'currentColor');
            s.setAttribute('stroke-width', '2');
            s.setAttribute('stroke-linecap', 'round');
            s.setAttribute('stroke-linejoin', 'round');
            s.setAttribute('aria-hidden', 'true');
            s.innerHTML = SHAPES[name][2];            // constant from this file, never user text
            return s;
        }
    };
})();
