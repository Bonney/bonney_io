import { marked } from 'https://cdn.jsdelivr.net/npm/marked@15/lib/marked.esm.js';

export class BlogPostList extends HTMLElement {
    static get observedAttributes() {
        return ['src'];
    }
    
    get src() {
        return this.getAttribute('src');
    }
    
    set src(value) {
        this.setAttribute('src', value);
    }
    
    async connectedCallback() {
        if (this.src) {
            await this.load(this.src);
        }
    }
    
    async attributeChangedCallback(name, oldValue, newValue) {
        if (name === 'src' && newValue) {
            await this.load(newValue);
        }
    }
    
    async load(url) {
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Fetch failed: ${response.statusText}`);
            const posts = await response.json();
            posts.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
            const articles = await Promise.all(posts.map(post => this.renderPost(post)));
            this.innerHTML = articles.join('');
        } catch (e) {
            console.error('blog-post-list:', e);
            this.innerHTML = '<p>Unable to load posts.</p>';
        }
    }
    
    async renderPost(post) {
        try {
            const response = await fetch(`${post.slug}.md`);
            if (!response.ok) throw new Error(`Fetch failed: ${response.statusText}`);
            let text = await response.text();
            
            // Strip YAML frontmatter if present
            text = text.replace(/^---\n[\s\S]*?\n---\n/, '');
            
            const html = marked.parse(text);
            const date = post.date
            ? `<time datetime="${post.date}">${new Date(post.date + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</time>`
            : '';
            
            return `<article>
        <header>
          <h2><a href="${post.slug}.html">${post.title}</a></h2>
          ${date}
        </header>
        ${html}
      </article>`;
        } catch (e) {
            console.error(`blog-post-list: failed to load ${post.slug}`, e);
            return `<article><p>Unable to load post: ${post.title}</p></article>`;
        }
    }
}

customElements.define('blog-post-list', BlogPostList);
