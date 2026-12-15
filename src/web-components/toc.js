// Builds the post's table of contents from its h2/h3 headings,
// adds hover anchors, and highlights the section being read.
(() => {
    const body = document.getElementById('post-body');
    const list = document.getElementById('toc-list');
    if (!body || !list) return;

    const headings = [...body.querySelectorAll('h2[id], h3[id]')];
    const links = new Map();

    for (const h of headings) {
        const anchor = document.createElement('a');
        anchor.className = 'anchor';
        anchor.href = `#${h.id}`;
        anchor.textContent = '#';
        anchor.setAttribute('aria-hidden', 'true');
        h.append(anchor);

        const li = document.createElement('li');
        if (h.tagName === 'H3') li.className = 'sub';
        const a = document.createElement('a');
        a.href = `#${h.id}`;
        a.textContent = h.firstChild.textContent.trim();
        li.append(a);
        list.append(li);
        links.set(h, a);
    }

    const update = () => {
        let current = headings[0];
        for (const h of headings) {
            if (h.getBoundingClientRect().top < 120) current = h;
        }
        links.forEach((a, h) => a.classList.toggle('active', h === current));
    };
    addEventListener('scroll', update, { passive: true });
    update();
})();
