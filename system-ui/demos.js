---
---
// The theme picker and the demos on /system-ui/. The front matter lets Jekyll add
// the build time to the import below, so don't write Liquid tags in this file.
import { icon, refresh, toast } from '/src/web-components/system-ui.js?v={{ site.time | date: '%s' }}';

const $ = (id) => document.getElementById(id);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (key in node) node[key] = value; else node.setAttribute(key, value);
    }
    node.append(...children);
    return node;
};

/* Themes: Acadia and Wotter use data-app. Pips has its own file. ------- */

$('themes').addEventListener('change', ({ target }) => {
    $('system-ui').dataset.app = target.value;
    $('pips-theme').disabled = target.value !== 'pips';
});
// A reload can bring back the last choice without a change event.
const theme = $('themes').querySelector(':checked');
if (theme.value) theme.dispatchEvent(new Event('change', { bubbles: true }));

/* Showcase ------------------------------------------------------------- */

$('show-toast').addEventListener('click', () => toast('Copied the link'));

for (const button of document.querySelectorAll('#buttons [aria-pressed]')) {
    button.addEventListener('click', () => button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true'));
}

for (const drop of document.querySelectorAll('.drop')) {
    const input = drop.querySelector('input');
    const label = drop.querySelector('b');
    for (const type of ['dragenter', 'dragover']) drop.addEventListener(type, () => drop.classList.add('over'));
    for (const type of ['dragleave', 'drop']) drop.addEventListener(type, () => drop.classList.remove('over'));
    input.addEventListener('change', () => { label.textContent = input.files[0]?.name ?? 'Choose an image'; });
}

/* Game setup ----------------------------------------------------------- */

const game = $('game');

const drawGame = () => {
    const { players, life, first, damage } = game.elements;
    const count = +players.value || 2;

    const picked = first.value;
    first.replaceChildren(el('option', { value: '' }, 'Random'));
    for (let i = 1; i <= count; i++) first.append(el('option', { value: i }, `Player ${i}`));
    first.value = picked && picked <= count ? picked : '';

    $('g-damage-note').textContent = damage.checked ? 'Lose at 21 from one commander' : 'Not tracked';
    $('g-summary').textContent = `${count} players at ${life.value} life. ${first.value ? `Player ${first.value}` : 'A random player'} goes first.`;
};

const readGame = () => [...game.elements].filter((e) => e.name).map((e) => [e, e.type === 'radio' || e.type === 'checkbox' ? 'checked' : 'value'])
    .map(([e, key]) => [e, key, e[key]]);
const writeGame = (values) => {
    for (const [e, key, value] of values) e[key] = value;
    drawGame();
    // "Goes first" needs its options back before it can have a value.
    for (const [e, key, value] of values) e[key] = value;
    drawGame();
    refresh(game);
};

game.addEventListener('input', drawGame);
game.addEventListener('submit', (event) => {
    event.preventDefault();
    toast(`Starting a game with ${game.elements.players.value} players`);
});
$('g-reset').addEventListener('click', () => {
    const before = readGame();
    game.reset();
    drawGame();
    refresh(game);
    toast('Reset the settings', { action: 'Undo', onAction: () => writeGame(before) });
});
drawGame();

/* Podcast player ------------------------------------------------------- */

const chapters = [[0, 'Introduction'], [145, 'What the numbers mean'], [610, 'Two high tides a day'], [1180, 'Planning a walk'], [1735, 'Wrapping up']];
const seek = $('pl-seek');
const length = +seek.max;
let at = 312, timer = 0, sleepAt = null;

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const chapterAt = (s) => chapters.findLastIndex(([start]) => start <= s);

const chapterRows = chapters.map(([start, name]) => {
    const button = el('button', { type: 'button', className: 'cell' },
        el('span', { className: 'label' }, name), el('span', { className: 'value' }, clock(start)));
    button.addEventListener('click', () => { moveTo(start); play(true); });
    $('pl-chapters').append(el('li', {}, button));
    return button;
});

const drawPlayer = () => {
    const now = chapterAt(at);
    seek.value = at;
    seek.setAttribute('aria-valuetext', `${clock(at)} of ${clock(length)}`);
    refresh($('player'));
    $('pl-at').textContent = clock(at);
    $('pl-left').textContent = `−${clock(length - at)}`;
    $('pl-chapter').textContent = chapters[now][1];
    chapterRows.forEach((row, i) => row.setAttribute('aria-current', i === now));
};

const moveTo = (seconds) => { at = Math.min(length, Math.max(0, seconds)); drawPlayer(); };

const play = (on) => {
    clearInterval(timer);
    timer = on ? setInterval(tick, 250) : 0;
    $('pl-play').setAttribute('aria-label', on ? 'Pause' : 'Play');
    $('pl-play').replaceChildren(icon(on ? 'pause' : 'play'));
};

const setSleep = (seconds, label) => {
    sleepAt = seconds;
    $('pl-sleep').replaceChildren(icon('timer'), ...(seconds === null ? [] : [label]));
    $('pl-sleep').setAttribute('aria-label', seconds === null ? 'Sleep timer, off' : `Sleep timer, ${label}`);
};

function tick() {
    moveTo(at + 0.25 * $('pl-speed').value);
    if (sleepAt !== null && at >= sleepAt) { play(false); setSleep(null); toast('Paused by the sleep timer'); }
    if (at >= length) play(false);
}

$('pl-play').addEventListener('click', () => {
    if (!timer && at >= length) moveTo(0);
    play(!timer);
});
seek.addEventListener('input', () => moveTo(+seek.value));
for (const button of document.querySelectorAll('[data-skip]')) {
    button.addEventListener('click', () => moveTo(at + +button.dataset.skip));
}
$('pl-sleep-menu').addEventListener('click', ({ target }) => {
    const choice = target.dataset.sleep;
    if (choice === undefined) return;
    if (choice === '') setSleep(null);
    else if (choice === 'chapter') setSleep(chapters[chapterAt(at) + 1]?.[0] ?? length, 'Chapter');
    else setSleep(at + choice * 60 * $('pl-speed').value, `${choice} min`);
});
drawPlayer();

/* Packing list --------------------------------------------------------- */

let items = [['Rain jacket', true], ['Socks', true], ['Phone charger', false], ['Trail map', false], ['Water bottle', false]]
    .map(([name, done]) => ({ name, done }));

const showing = () => document.querySelector('[name="pk-show"]:checked').value;

// When the row you used is gone, focus the one that took its place. With no rows
// left, focus the filter. Focusing the text field would open a phone's keyboard.
const focusRow = (row, selector) => {
    const all = $('pk-list').querySelectorAll(selector);
    (all[Math.min(row, all.length - 1)] ?? document.querySelector('[name="pk-show"]:checked')).focus({ preventScroll: true });
};

const drawPacking = () => {
    const show = showing();
    const visible = items.filter((item) => show === 'all' || item.done === (show === 'done'));
    $('pk-list').replaceChildren(...visible.map((item) => {
        const box = el('input', { type: 'checkbox', checked: item.done });
        box.addEventListener('change', () => {
            item.done = box.checked;
            drawPacking();
            focusRow(visible.indexOf(item), '[type="checkbox"]');
        });
        const remove = el('button', { type: 'button', className: 'icon-only small quiet', 'aria-label': `Delete ${item.name}` }, icon('close'));
        remove.addEventListener('click', () => {
            removeItems([item], `Deleted ${item.name}`);
            focusRow(visible.indexOf(item), 'button');
        });
        return el('li', { className: 'cell' }, el('label', { className: 'choice' }, box, el('span', {}, item.name)), remove);
    }));

    const done = items.filter((item) => item.done).length;
    $('pk-list').hidden = !visible.length;
    $('pk-empty').hidden = !!visible.length;
    $('pk-empty-title').textContent = !items.length ? 'Nothing on the list' : show === 'done' ? 'Nothing packed yet' : 'Everything’s packed';
    $('pk-empty-text').textContent = !items.length ? 'Type an item above to add it.' : show === 'done' ? 'Items you check off show up here.' : 'Items you haven’t packed show up here.';
    $('pk-progress').value = items.length ? done / items.length : 0;
    $('pk-count').textContent = `${done} of ${items.length} packed`;
    $('pk-all').disabled = done === items.length;
    $('pk-none').disabled = $('pk-clear').disabled = !done;
};

const removeItems = (gone, message) => {
    const before = items;
    items = items.filter((item) => !gone.includes(item));
    drawPacking();
    toast(message, { action: 'Undo', onAction: () => { items = before; drawPacking(); } });
};
const checkAll = (done) => { for (const item of items) item.done = done; drawPacking(); };

$('pk-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('pk-new').value.trim();
    if (name) {
        items = [...items, { name, done: false }];
        $('pk-new').value = '';
        if (showing() === 'done') document.querySelector('[name="pk-show"][value="all"]').checked = true;
        drawPacking();
    }
    $('pk-new').focus();
});
$('packing').addEventListener('change', ({ target }) => { if (target.name === 'pk-show') drawPacking(); });
$('pk-all').addEventListener('click', () => checkAll(true));
$('pk-none').addEventListener('click', () => checkAll(false));
$('pk-clear').addEventListener('click', () => {
    const packed = items.filter((item) => item.done);
    removeItems(packed, `Deleted ${plural(packed.length, 'item')}`);
});
drawPacking();

/* Feedback form -------------------------------------------------------- */

const feedback = $('feedback');
const problems = {
    app: () => 'Choose the app this is about.',
    email: (field) => (field.value ? 'Enter a full address, like sam@example.com.' : 'Enter your email address.'),
    text: () => 'Write a sentence or two.',
};
const questions = { bug: 'What happened?', idea: 'What would you like it to do?', question: 'What do you want to know?' };

const check = (field) => {
    const bad = !field.validity.valid || (field.name === 'text' && !field.value.trim());
    field.setAttribute('aria-invalid', bad);
    $(`${field.id}-error`).textContent = bad ? problems[field.name](field) : '';
    return !bad;
};
const drawFeedback = () => {
    $('fb-text-label').textContent = questions[feedback.elements.kind.value];
    $('fb-text-count').textContent = `${plural(300 - feedback.elements.text.value.length, 'character')} left`;
};

// Check a field when you leave it, then on each change once it has an error.
feedback.addEventListener('change', ({ target }) => { if (problems[target.name]) check(target); });
feedback.addEventListener('input', ({ target }) => {
    if (target.getAttribute('aria-invalid') === 'true') check(target);
    drawFeedback();
});
feedback.addEventListener('submit', (event) => {
    event.preventDefault();
    const send = $('fb-send');
    if (send.getAttribute('aria-busy') === 'true') return;
    const bad = Object.keys(problems).map((name) => feedback.elements[name]).filter((field) => !check(field));
    if (bad.length) return bad[0].focus();
    send.setAttribute('aria-busy', 'true');
    setTimeout(() => {
        send.removeAttribute('aria-busy');
        feedback.hidden = true;
        $('fb-done').hidden = false;
        $('fb-done').focus({ preventScroll: true });
    }, 1200);
});
$('fb-again').addEventListener('click', () => {
    feedback.reset();
    drawFeedback();
    for (const name of Object.keys(problems)) feedback.elements[name].removeAttribute('aria-invalid');
    $('fb-done').hidden = true;
    feedback.hidden = false;
    feedback.elements.app.focus({ preventScroll: true });
});
drawFeedback();

/* Deck ----------------------------------------------------------------- */

const exampleDeck = () => [
    ['Counterspell', 'Instant', 2, 4], ['Island', 'Land', 0, 9], ['Lightning Bolt', 'Instant', 1, 4], ['Mountain', 'Land', 0, 7],
    ['Mulldrifter', 'Creature', 5, 2], ['Ponder', 'Sorcery', 1, 3], ['Snapcaster Mage', 'Creature', 2, 2],
].map(([name, type, mv, qty]) => ({ name, type, mv, qty, note: '' }));

let deck = exampleDeck();
let sort = { key: 'name', down: false };
let editing = null;

const compare = (a, b) => (typeof a === 'number' ? a - b : a.localeCompare(b));

const deckRow = (card, i) => {
    const id = `dk-menu-${i}`;
    const item = (name, label, act, className = '') => {
        const button = el('button', { type: 'button', className }, icon(name), label);
        button.addEventListener('click', act);
        return button;
    };
    const open = el('button', { type: 'button', className: 'icon-only small quiet', 'aria-label': `Actions for ${card.name}` }, icon('more'));
    open.setAttribute('popovertarget', id);
    const menu = el('div', { className: 'menu end', id, popover: 'auto' },
        item('edit', 'Edit…', () => editCard(card)),
        item('plus', 'Add one', () => { card.qty = Math.min(20, card.qty + 1); drawDeck(); }),
        el('hr'),
        item('trash', 'Remove', () => {
            const before = deck;
            deck = deck.filter((other) => other !== card);
            drawDeck();
            toast(`Removed ${card.name}`, { action: 'Undo', onAction: () => { deck = before; drawDeck(); } });
        }, 'danger'));
    const name = el('th', { scope: 'row' }, card.name);
    if (card.note) name.append(el('small', {}, card.note));
    return el('tr', {}, name,
        el('td', { className: 'wide-only' }, card.type),
        el('td', { className: 'num' }, card.type === 'Land' ? '–' : String(card.mv)),
        el('td', { className: 'num' }, String(card.qty)),
        el('td', {}, open, menu));
};

const drawDeck = () => {
    const find = $('dk-search').value.trim().toLowerCase();
    const type = $('dk-type').value;
    const rows = deck.filter((card) => card.name.toLowerCase().includes(find) && (!type || card.type === type))
        .sort((a, b) => (compare(a[sort.key], b[sort.key]) || compare(a.name, b.name)) * (sort.down ? -1 : 1));
    $('dk-rows').replaceChildren(...rows.map(deckRow));
    for (const button of document.querySelectorAll('[data-sort]')) {
        const th = button.closest('th');
        if (button.dataset.sort === sort.key) th.setAttribute('aria-sort', sort.down ? 'descending' : 'ascending');
        else th.removeAttribute('aria-sort');
    }

    $('dk-table-box').hidden = !rows.length;
    $('dk-empty').hidden = !!rows.length;
    $('dk-empty-title').textContent = deck.length ? 'No matching cards' : 'This deck is empty';
    $('dk-empty-text').textContent = deck.length ? 'Try a different name or type.' : 'Start again with the example cards.';
    $('dk-empty-action').textContent = deck.length ? 'Show all cards' : 'Load example';
    $('dk-delete').disabled = !deck.length;
    const total = (cards) => cards.reduce((sum, card) => sum + card.qty, 0);
    $('dk-summary').textContent = rows.length === deck.length ? plural(total(deck), 'card') : `Showing ${total(rows)} of ${plural(total(deck), 'card')}`;
};

const editCard = (card) => {
    editing = card;
    $('dk-edit-title').textContent = card.name;
    $('dk-qty').value = card.qty;
    $('dk-note').value = card.note;
    $('dk-edit').returnValue = '';
    refresh($('dk-edit'));
    $('dk-edit').showModal();
};
$('dk-edit').addEventListener('close', () => {
    if ($('dk-edit').returnValue !== 'save') return;
    editing.qty = +$('dk-qty').value;
    editing.note = $('dk-note').value.trim();
    drawDeck();
    toast(`Saved ${editing.name}`);
});

$('dk-search').addEventListener('input', drawDeck);
$('dk-type').addEventListener('change', drawDeck);
$('dk-table').addEventListener('click', ({ target }) => {
    const key = target.closest('[data-sort]')?.dataset.sort;
    if (!key) return;
    sort = { key, down: sort.key === key && !sort.down };
    drawDeck();
});
$('dk-delete').addEventListener('click', () => $('dk-confirm').showModal());
$('dk-confirm-go').addEventListener('click', () => {
    deck = [];
    $('dk-search').value = $('dk-type').value = '';
    $('dk-confirm').close();
    drawDeck();
    toast('Deleted the deck');
});
$('dk-empty-action').addEventListener('click', () => {
    if (!deck.length) deck = exampleDeck();
    $('dk-search').value = $('dk-type').value = '';
    drawDeck();
    $('dk-type').focus({ preventScroll: true });
});
drawDeck();
