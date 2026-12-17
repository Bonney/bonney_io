// Behavior for the controls in /src/styles/system-ui.css. Documented at /system-ui/.
// Load it with <script type="module">. It listens on the document, so controls
// added later work too. Call refresh() after setting a value from a script.

// Steppers: the - and + buttons change the number between them. At a limit, a
// button is aria-disabled instead of disabled, so it keeps keyboard focus.
const lastGood = new WeakMap();
const syncStepper = (stepper) => {
    const input = stepper.querySelector('input');
    if (input.value !== '' && input.validity.valid) lastGood.set(input, input.value);
    for (const button of stepper.querySelectorAll('[data-step]')) {
        const limit = button.dataset.step < 0 ? input.min : input.max;
        button.setAttribute('aria-disabled', limit !== '' && input.value !== '' &&
            (button.dataset.step < 0 ? +input.value <= +limit : +input.value >= +limit));
    }
};

// Sliders: fill the track up to the thumb, and show the value in <output for="…">.
const syncSlider = (input) => {
    const min = +(input.min || 0), max = +(input.max || 100);
    input.style.setProperty('--p', max > min ? (input.value - min) / (max - min) : 0);
    if (!input.id) return;
    for (const out of document.querySelectorAll(`output[for="${CSS.escape(input.id)}"]`)) {
        out.value = input.value + (out.dataset.unit ?? '');
    }
};

export const refresh = (root = document) => {
    root.querySelectorAll('.stepper').forEach(syncStepper);
    root.querySelectorAll('input[type="range"]').forEach(syncSlider);
};

document.addEventListener('input', ({ target }) => {
    if (target.matches('input[type="range"]')) syncSlider(target);
    const stepper = target.closest('.stepper');
    if (stepper) syncStepper(stepper);
});

// Typing can go past a limit or leave nothing. Afterward, put the number back in
// range, or bring back the last one that was.
document.addEventListener('change', ({ target }) => {
    if (!target.matches('.stepper > input') || target.validity.valid && target.value !== '') return;
    const { min, max } = target;
    let n = Math.round(Number(target.value || lastGood.get(target))) || 0;
    if (min !== '') n = Math.max(n, +min);
    if (max !== '') n = Math.min(n, +max);
    target.value = n;
    target.dispatchEvent(new Event('input', { bubbles: true }));
});

// Hold a stepper button to keep counting. Each step sends input, and letting go
// sends change.
const stepOnce = (button) => {
    if (!button.isConnected || button.getAttribute('aria-disabled') === 'true') return false;
    const input = button.closest('.stepper').querySelector('input');
    const by = +button.dataset.step;
    if (by < 0) input.stepDown(-by); else input.stepUp(by);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
};
const stepDone = (button) => button.closest('.stepper')?.querySelector('input').dispatchEvent(new Event('change', { bubbles: true }));

let holding, held = false, holdTimer;
const stopHolding = () => {
    clearTimeout(holdTimer);
    if (holding && held) stepDone(holding);
    holding = null;
};
document.addEventListener('pointerdown', ({ target, button }) => {
    held = false;
    holding = button ? null : target.closest('.stepper [data-step]');
    if (!holding) return;
    const repeat = () => {
        held = true;
        if (stepOnce(holding)) holdTimer = setTimeout(repeat, 80);
    };
    holdTimer = setTimeout(repeat, 450);
});
for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, stopHolding);
document.addEventListener('pointerout', ({ relatedTarget }) => { if (!holding?.contains(relatedTarget)) stopHolding(); });

const selectTab = (tab) => {
    for (const other of tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]')) {
        const on = other === tab;
        other.setAttribute('aria-selected', on);
        other.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(other.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
    }
};

document.addEventListener('click', ({ target, detail }) => {
    // Letting go of a held button also clicks it. Clicks from a keyboard have no detail.
    const step = target.closest('.stepper [data-step]');
    if (step && !(held && detail) && stepOnce(step)) stepDone(step);
    held = false;

    const tab = target.closest('[role="tab"]');
    if (tab) selectTab(tab);

    // Older browsers don't have command="show-modal" and command="close".
    const button = target.closest('button[commandfor]');
    if (button && !('commandForElement' in HTMLButtonElement.prototype)) {
        const dialog = document.getElementById(button.getAttribute('commandfor'));
        const command = button.getAttribute('command');
        if (command === 'show-modal') dialog?.showModal();
        if (command === 'close') dialog?.close(button.value);
    }

    // Choosing something in a menu closes it.
    if (target.closest('.menu > :is(button, a)')) target.closest('.menu[popover]')?.hidePopover();
});

// Tabs: arrow keys move between them, and Tab moves on to the panel. The arrow
// keys click the tab, so a page only has to listen for clicks.
document.addEventListener('keydown', (event) => {
    const tab = event.target.closest?.('[role="tab"]');
    if (!tab) return;
    const tabs = [...tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]')];
    const i = tabs.indexOf(tab);
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const to = tabs[(next + tabs.length) % tabs.length];
    to.focus();
    to.click();
});

// An icon from /src/images/icons.svg, for buttons made in a script.
export const icon = (name) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', `/src/images/icons.svg#${name}`);
    svg.append(use);
    return svg;
};

// toast('Deleted Socks', { action: 'Undo', onAction: () => … })
// There's one toast, so a new message replaces the last one. It waits while the
// pointer or keyboard focus is on it.
const box = document.createElement('div');
box.className = 'toast';
box.popover = 'manual';
box.setAttribute('role', 'status');
document.body.append(box);
let timer, time;
const hideLater = () => { clearTimeout(timer); timer = setTimeout(() => box.hidePopover(), time); };
for (const type of ['pointerenter', 'focusin']) box.addEventListener(type, () => clearTimeout(timer));
for (const type of ['pointerleave', 'focusout']) box.addEventListener(type, hideLater);

export const toast = (message, { action, onAction } = {}) => {
    // Showing it again puts it above a dialog that opened since.
    if (box.matches(':popover-open')) box.hidePopover();
    box.replaceChildren();
    box.showPopover();
    const text = document.createElement('span');
    text.textContent = message;
    box.append(text);
    if (action) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = action;
        button.addEventListener('click', () => { box.hidePopover(); onAction?.(); });
        box.append(button);
    }
    time = action ? 8000 : 4000;
    hideLater();
};

refresh();
