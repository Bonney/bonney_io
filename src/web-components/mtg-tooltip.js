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

async function fetchImage(cardName, setCode, number) {
  const key = setCode && number
    ? `${setCode}/${number}`
    : setCode
      ? `${setCode}/${cardName}`
      : cardName;
  if (cache.has(key)) return cache.get(key);
  try {
    const endpoint = setCode && number
      ? `https://api.scryfall.com/cards/${encodeURIComponent(setCode)}/${encodeURIComponent(number)}`
      : setCode
        ? `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(cardName)}&set=${encodeURIComponent(setCode)}`
        : `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(cardName)}`;
    const res = await fetch(endpoint);
    if (!res.ok) { cache.set(key, null); return null; }
    const data = await res.json();
    const url = data.image_uris?.normal ?? data.card_faces?.[0]?.image_uris?.normal ?? null;
    cache.set(key, url);
    return url;
  } catch {
    cache.set(key, null);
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
  const link = e.target.closest('a[data-card]:not([data-card-image])');
  if (!link) return;
  const url = await fetchImage(link.dataset.card, link.dataset.set, link.dataset.number);
  if (!url) return;
  tooltip.innerHTML = `<img src="${url}" width="220" style="display:block;">`;
  position(link);
  tooltip.style.display = 'block';
});

document.body.addEventListener('mouseout', (e) => {
  const link = e.target.closest('a[data-card]:not([data-card-image])');
  if (!link || !link.contains(e.relatedTarget)) tooltip.style.display = 'none';
});

async function hydrateInlineImages() {
  const links = document.querySelectorAll('a[data-card][data-card-image]');
  await Promise.all([...links].map(async (link) => {
    const url = await fetchImage(link.dataset.card, link.dataset.set, link.dataset.number);
    if (!url) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = link.dataset.card;
    img.loading = 'lazy';
    img.style.cssText = 'display:inline-block; max-width:220px; width:100%; height:auto; border-radius:4.75% / 3.5%;';
    link.replaceChildren(img);
  }));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', hydrateInlineImages);
} else {
  hydrateInlineImages();
}
