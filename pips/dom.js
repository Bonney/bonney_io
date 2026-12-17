// Small helpers for building elements, shared by /pips/ and /pips/app/.

export function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
        else if (v === true) node.setAttribute(k, '');
        else if (v !== false && v != null) node.setAttribute(k, v);
    }
    for (const c of children.flat()) if (c != null) node.append(c);
    return node;
}

export function symbol(cls, label) {
    return el('i', { class: `ms ms-cost ms-${cls}`, ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }) });
}

export function symbols(parsed) {
    return parsed.symbols.map(s => symbol(s.cls));
}
