const mastodonPostTemplate = document.createElement("template");

mastodonPostTemplate.innerHTML = `
<figure>
  <blockquote data-key="content"></blockquote>
  <figcaption>
    <cite>
      <a data-key="url"><span data-key="username"></span>@<span data-key="hostname"></span></a>
    </cite>
    <dl>
      <dt>Reposts</dt><dd data-key="reblogs_count"></dd>
      <dt>Replies</dt><dd data-key="replies_count"></dd>
      <dt>Favourites</dt><dd data-key="favourites_count"></dd>
    </dl>
  </figcaption>
</figure>
`;

mastodonPostTemplate.id = "mastodon-post-template";

if (!document.getElementById(mastodonPostTemplate.id)) {
  document.body.appendChild(mastodonPostTemplate);
}

// The instance supplies the post as HTML. Rebuild it from a short allow-list
// (paragraphs, line breaks, links, spans) so nothing else, such as event
// handlers, scripts or javascript: links, reaches the page.
function sanitizeMastodonHTML(html) {
  const source = new DOMParser().parseFromString(String(html ?? ""), "text/html");
  const out = document.createDocumentFragment();
  const copy = (from, to) => {
    for (const node of from.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        to.append(node.textContent);
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const tag = node.localName;
      if (!["p", "br", "a", "span"].includes(tag)) {
        if (!["script", "style", "template", "iframe", "object", "embed"].includes(tag)) copy(node, to);
        continue;
      }
      const el = document.createElement(tag);
      const cls = node.getAttribute("class");
      if (cls && /^[\w -]+$/.test(cls)) el.className = cls;
      if (tag === "a") {
        try {
          const url = new URL(node.getAttribute("href") ?? "");
          if (url.protocol === "https:" || url.protocol === "http:") el.href = url.href;
        } catch {}
        el.rel = "nofollow noopener noreferrer";
        el.target = "_blank";
      }
      copy(node, el);
      to.append(el);
    }
  };
  copy(source.body, out);
  return out;
}

class MastodonPost extends HTMLElement {
  static register(tagName) {
    if ("customElements" in window) {
      customElements.define(tagName || "mastodon-post", MastodonPost);
    }
  }

  async connectedCallback() {
    this.append(this.template);

    const data = { ...(await this.data), ...this.linkData };

    this.slots.forEach((slot) => {
      slot.dataset.key.split(",").forEach((keyItem) => {
        const value = this.getValue(keyItem, data);
        if (keyItem === "content") {
          slot.replaceChildren(sanitizeMastodonHTML(value));
        } else {
          this.populateSlot(slot, value);
        }
      });
    });
  }

  populateSlot(slot, value) {
    if (typeof value == "string" && value.startsWith("http")) {
      if (slot.localName === "img") slot.src = value;
      if (slot.localName === "a") slot.href = value;
    } else {
      slot.textContent = value;
    }
  }

  handleKey(object, key) {
    const parsedKeyInt = parseFloat(key);

    if (Number.isNaN(parsedKeyInt)) {
      return object[key];
    }

    return object[parsedKeyInt];
  }

  getValue(string, data) {
    let keys = string.trim().split(/\.|\[|\]/g);
    keys = keys.filter((string) => string.length);

    const value = keys.reduce(
      (object, key) => this.handleKey(object, key),
      data
    );
    return value;
  }

  get template() {
    return document
      .getElementById(
        this.getAttribute("template") || `${this.localName}-template`
      )
      .content.cloneNode(true);
  }

  get slots() {
    return this.querySelectorAll("[data-key]");
  }

  get link() {
    return this.querySelector("a").href;
  }

  get linkData() {
    const url = new URL(this.link);
    const paths = url.pathname.split("/").filter((string) => string.length);
    return {
      url: this.link,
      hostname: url.hostname,
      username: paths.find((path) => path.startsWith("@")),
      postId: paths.find((path) => !path.startsWith("@"))
    };
  }

  get endpoint() {
    return `https://${this.linkData.hostname}/api/v1/statuses/${this.linkData.postId}`;
  }

  get data() {
    return fetch(this.endpoint).then((response) => response.json());
  }
}

MastodonPost.register();
