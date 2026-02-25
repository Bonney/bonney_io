---
title: "The accessibility problem nobody talks about is focus management"
date: 2026-02-02
---

# The accessibility problem nobody talks about is focus management

Everyone knows they should add `alt` text to images. Most developers know they should use semantic HTML. A reasonable number of developers know about ARIA roles. Almost nobody thinks about focus management, which is unfortunate because bad focus management is one of the most frustrating things a keyboard user or screen reader user can encounter.

Focus management is the discipline of controlling where keyboard focus goes when the user interacts with dynamic content. And most sites do it terribly.

---

## What goes wrong

The most common failure is the modal dialog. A user opens a modal — clicks a button, maybe, or presses Enter on a link. The modal appears visually. But focus stays on the element that triggered the modal, behind the modal, in the document underneath.

Now the user presses Tab to navigate. They're tabbing through content that isn't visible and probably isn't interactable. The modal looks open to a sighted user; to a keyboard user, it might as well not exist.

The fix seems obvious once you see it:

```js
function openModal(modal) {
  modal.removeAttribute('hidden');
  modal.setAttribute('aria-modal', 'true');

  // Move focus into the modal
  const firstFocusable = modal.querySelector(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  firstFocusable?.focus();

  // Trap focus inside the modal
  modal.addEventListener('keydown', trapFocus);
}
```

And when the modal closes:

```js
function closeModal(modal, trigger) {
  modal.setAttribute('hidden', '');

  // Return focus to the element that opened the modal
  trigger.focus();
}
```

That last line is the one everyone forgets. If focus doesn't return to a sensible place when the modal closes, the user is lost. There's no visual indicator of where they are in the page. They have to start navigating from wherever the browser decides to put focus, which is usually nowhere helpful.

### Focus trapping is its own problem

When a modal is open, Tab should cycle through the focusable elements *inside* the modal, not escape into the document below. This is called a focus trap, and implementing it correctly is more work than it sounds.

The naive implementation — intercept Tab keypresses and redirect them — breaks in subtle ways:

1. You have to account for `Shift+Tab` (reverse navigation) as well
2. You have to handle dynamically added focusable elements inside the modal
3. You have to restore focus correctly when the modal is removed from the DOM entirely, not just hidden

Libraries like `focus-trap` exist for this reason. Use one unless you enjoy finding edge cases manually.

## Skip navigation links are important and invisible

Every sighted user with a mouse has never noticed a skip navigation link. Every keyboard user knows immediately whether a site has one.

The pattern is simple: a link at the very top of the page, usually visually hidden but visible when focused, that jumps to the main content:

```html
<a class="skip-link" href="#main">Skip to main content</a>

<!-- ... header navigation with many links ... -->

<main id="main">
  <!-- page content -->
</main>
```

```css
.skip-link {
  position: absolute;
  top: -100%;
  left: 0;
}

.skip-link:focus {
  top: 0;
}
```

Without this, a keyboard user has to Tab through every navigation link on every page load before reaching any content. On a site with a typical header navigation, that might be fifteen to twenty keystrokes just to get to the thing they came to read. On every. Single. Page.

Adding a skip link takes ten minutes. Not adding one is a choice that penalizes a subset of your users on every visit.

## The roving tabindex pattern

Some components — toolbars, tab panels, tree views, radio groups — contain multiple focusable elements that should behave as a single unit for Tab navigation. The user Tabs *to* the component and then uses arrow keys to navigate *within* it.

This is the roving tabindex pattern:

```js
function rovingTabindex(container) {
  const items = container.querySelectorAll('[role="tab"]');
  let currentIndex = 0;

  items.forEach((item, index) => {
    item.setAttribute('tabindex', index === 0 ? '0' : '-1');

    item.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        currentIndex = (currentIndex + 1) % items.length;
        items[currentIndex].setAttribute('tabindex', '0');
        items[currentIndex].focus();
        items.forEach((i, idx) => {
          if (idx !== currentIndex) i.setAttribute('tabindex', '-1');
        });
      }
      // Handle ArrowLeft, Home, End similarly
    });
  });
}
```

Every item in the group has `tabindex="-1"` except the currently active one, which has `tabindex="0"`. Tab moves to the group; arrow keys move within it; Tab exits the group. This matches the mental model of a single interactive widget with internal navigation.

### Testing this stuff

The only reliable way to know if your focus management is correct is to actually use your site with a keyboard. Put down the mouse. Navigate with Tab, Shift+Tab, Enter, and Space. Open modals. Navigate inside them. Close them. Come back to where you were.

It takes about twenty minutes to test a whole site this way, and you will find things that need fixing. You always do.

The developers who skip this step are not malicious — they just never experience the site the way keyboard users do. The fix is cheap. The impact is significant. Focus management belongs in the same mental checklist as semantic HTML and image alt text.
