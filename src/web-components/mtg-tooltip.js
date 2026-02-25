const cache = new Map();

const tooltip = document.createElement('div');
tooltip.style.cssText = `
  position: fixed;
  z-index: 9999;
  pointer-events: none;
  display: none;
  width: 220px;
  border-radius: 4.75% / 3.5%;
  box-shadow: 0 8px 32px rgba(0,0,0,0.45);
  overflow: hidden;
`;
document.body.appendChild(tooltip);

async function fetchImage(cardName) {
  if (cache.has(cardName)) return cache.get(cardName);
  try {
    const res = await fetch(`https://api.scryfall.com/cards/named?exact=${encodeURIComponent(cardName)}`);
    if (!res.ok) { cache.set(cardName, null); return null; }
    const data = await res.json();
    const url = data.image_uris?.normal ?? data.card_faces?.[0]?.image_uris?.normal ?? null;
    cache.set(cardName, url);
    return url;
  } catch {
    cache.set(cardName, null);
    return null;
  }
}

function position(anchor) {
  const rect = anchor.getBoundingClientRect();
  const W = 220, H = 308; // normal image ~488×680, scaled to 220px wide
  let left = rect.right + 10;
  let top = rect.top;
  if (left + W > window.innerWidth - 8) left = rect.left - W - 10;
  if (top + H > window.innerHeight - 8) top = window.innerHeight - H - 8;
  if (top < 8) top = 8;
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}

document.body.addEventListener('mouseover', async (e) => {
  const link = e.target.closest('a[data-card]');
  if (!link) return;
  const url = await fetchImage(link.dataset.card);
  if (!url) return;
  tooltip.innerHTML = `<img src="${url}" width="220" style="display:block;">`;
  position(link);
  tooltip.style.display = 'block';
});

document.body.addEventListener('mouseout', (e) => {
  const link = e.target.closest('a[data-card]');
  if (!link || !link.contains(e.relatedTarget)) tooltip.style.display = 'none';
});
