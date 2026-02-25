---
title: "Form design is still broken in 2026 and it's making me tired"
date: 2026-02-08
---

# Form design is still broken in 2026 and it's making me tired

I filled out a form last week that asked for my phone number in three separate fields — area code, exchange, and number — like it was 1997 and we were worried about long-distance charges. Another form on the same day had a password field with a 12-character maximum. A third one asked me to re-enter my email address as confirmation, which is a pattern that has never once caught a typo and has annoyed approximately everyone who has encountered it.

Forms are the part of the web where users accomplish things. They're where money changes hands, where accounts get created, where important information gets submitted. They're also one of the most consistently poorly executed parts of almost every web application.

---

## The input attributes that most developers don't use

HTML has input types and attributes that dramatically improve the mobile experience and the native browser behavior around forms. Most forms don't use them.

```html
<!-- This is what I see on most forms -->
<input type="text" name="phone" placeholder="Phone number" />

<!-- This is what you should be using -->
<input
  type="tel"
  name="phone"
  autocomplete="tel"
  inputmode="numeric"
  placeholder="+1 (555) 000-0000"
/>
```

The difference:

- `type="tel"` shows the numeric keyboard on iOS and Android
- `autocomplete="tel"` enables autofill from the device's contacts
- `inputmode="numeric"` on text fields that need numeric input without `type="number"` (which has its own problems)

The `autocomplete` attribute in particular is one of the most underused things in HTML. Fill in a shipping address form with `autocomplete` attributes and the browser can populate the whole thing in one tap. Leave them off and the user types their address for the thousandth time.

```html
<input type="text" name="first-name" autocomplete="given-name" />
<input type="text" name="last-name" autocomplete="family-name" />
<input type="email" name="email" autocomplete="email" />
<input type="tel" name="phone" autocomplete="tel" />
<input type="text" name="address" autocomplete="street-address" />
<input type="text" name="city" autocomplete="address-level2" />
<input type="text" name="zip" autocomplete="postal-code" />
```

Every field here fills automatically from the browser's autofill data. This is table stakes for any form that asks for information a user has entered somewhere before.

### Error messages deserve a lot more thought

The modal error dialog that appears after submission is not a usable error experience. You fill out the form, hit submit, and a popup appears listing every field that was wrong. Then the popup goes away and you have to find each problem field manually.

Inline validation — showing errors next to the field where the error occurred — is better in almost every case. But inline validation also gets misimplemented constantly:

- **Validating on every keystroke** is annoying. Nobody wants to be told their half-typed email address is invalid.
- **Only validating on submit** misses the benefit of inline feedback entirely.
- **Validating on blur** (when a field loses focus) is usually right.

```js
input.addEventListener('blur', () => {
  if (!input.value) {
    showError(input, 'This field is required.');
  } else if (!isValid(input.value)) {
    showError(input, getErrorMessage(input));
  } else {
    clearError(input);
  }
});
```

The error message also matters. "Invalid input" is not helpful. "Enter a valid email address, like name@example.com" is helpful. The error should tell the user what the problem is and how to fix it, not just that a problem exists.

## The password field situation

The combination of behaviors that make password fields terrible:

1. Hiding what you're typing by default (reasonable for security, terrible for usability)
2. Not showing a "reveal" toggle (makes mobile entry miserable)
3. Enforcing a maximum length (makes strong passwords impossible)
4. Blocking paste (antagonizes password manager users)
5. Requiring specific character types with undisclosed rules (guessing game)

Every one of these failures is a deliberate choice. Browsers provide the mechanism to do all of this correctly:

```html
<div class="password-field">
  <input
    type="password"
    id="password"
    name="password"
    autocomplete="new-password"
    aria-describedby="password-requirements"
  />
  <button
    type="button"
    aria-controls="password"
    onclick="togglePasswordVisibility()"
  >
    Show password
  </button>
</div>
<p id="password-requirements">
  At least 8 characters. No maximum length.
</p>
```

Show the requirements upfront. Add a toggle. Remove the maximum length. Allow paste. That's the whole list.

## Multi-step forms done wrong

Multi-step forms make sense when a form is genuinely long and splitting it up reduces cognitive load. They don't make sense as a pattern applied to all forms regardless of length.

Signs a multi-step form is hurting you:

- Each step has one or two fields
- There's no progress indicator
- The back button either doesn't work or loses data
- Errors from a previous step aren't surfaced until you try to advance

If you're going to use a multi-step form, at minimum:

1. Show the user how many steps there are and which one they're on
2. Let them go backwards without losing data
3. Validate each step before advancing, not at the end
4. Save progress so a browser refresh doesn't start them over

The goal of a form is to get the user through it successfully. Every unnecessary step, every unclear error, every broken pattern is friction between the user and that goal. Forms are where users trust you enough to give you their information. Treat that accordingly.
