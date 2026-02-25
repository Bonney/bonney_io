---
title: "Writing for the web is a skill and most developers don't practice it"
date: 2026-02-22
---

# Writing for the web is a skill and most developers don't practice it

The README that explains nothing. The error message that describes what went wrong but not how to fix it. The documentation that assumes context the reader doesn't have. The commit message that says "fix bug." These are not failures of technical knowledge — they're failures of writing.

Most developers write a lot. Code comments, documentation, pull request descriptions, Slack messages, error messages, API documentation, internal wikis. Writing is a significant part of the job and it receives almost no deliberate practice.

Here's a link to [[Valley Floodcaller]] on Scryfall.

---

## The mistake everyone makes first

The most common writing failure in technical contexts is describing *what* without describing *why*.

```
# Bad commit message
Fix authentication bug

# Better commit message
Fix session expiry not resetting on password change

Users who changed their password while logged in remained authenticated
with their old credentials until the original session expired naturally.
This change invalidates all existing sessions when a password is changed.
```

The second version tells you what changed, why it mattered, and what the behavior difference is. Six months from now, when someone is debugging a related issue, the second version is useful. The first is noise.

The same applies to code comments:

```js
// Bad: describes what the code does (already visible)
// Increment the counter
count++;

// Bad: says nothing
// Fix for issue #4521
count++;

// Good: explains why, which isn't visible from the code
// Increment before returning so the next caller sees the updated value.
// The counter is shared across requests; without this, concurrent requests
// can receive the same value.
count++;
```

Good comments explain the reasoning, the constraints, the non-obvious behavior. Bad comments narrate code that explains itself.

### Error messages are documentation

Users experience your error messages at their most frustrated. They've done something that didn't work, and they want to know how to fix it. An error message that doesn't help them fix it is a failure.

The formula for a useful error message:

1. What went wrong (briefly)
2. Why it went wrong (if not obvious)
3. How to fix it

```
# Bad: describes the error, not the solution
Error: Invalid configuration

# Better: gives the user something to do
Error: Invalid configuration
The 'timeout' field must be a number in milliseconds (e.g., 5000 for 5 seconds).
Found: "5s"
```

Error messages are one of the highest-leverage writing opportunities in software because they reach users at exactly the moment they need information.

## Documentation that actually helps

The most useful documentation structure I know follows the Diátaxis framework, which separates documentation into four types based on what the reader is trying to do:

- **Tutorials** — step by step, for learning
- **How-to guides** — task-oriented, for doing specific things
- **Reference** — information-dense, for looking things up
- **Explanations** — conceptual, for understanding why

Most documentation fails because it conflates these. A reference page that tries to teach a concept is worse at both than a reference page that just describes the API and a separate explanation that covers the concept.

The practical version: when you sit down to write documentation, decide first which type you're writing. Don't mix them in the same document.

### The audience problem

Technical documentation fails most commonly because the writer forgets to model the reader's knowledge.

The writer knows:
- All the context that led to the current design
- The internal terminology the team uses
- Which parts are obvious and which are tricky
- What the "right" use cases are

The reader knows:
- Whatever problem brought them to the documentation
- Their own existing mental models, which may not match the documentation's assumptions

The documentation that the writer considers "complete" is often missing the context that would make it useful to someone without the writer's background knowledge. The fix is to find someone who doesn't have that background and watch them use the documentation. Every moment of confusion reveals something that needs to be written.

## Writing code that reads well

Code is read more than it's written. The audience for your code is future developers — including future you — who need to understand, modify, or debug it.

Good code writing principles:

- **Name things for what they are, not what they do.** `userHasActiveSubscription` is better than `checkSubscription`. The first is a boolean that describes state; the second sounds like a function call.
- **Avoid abbreviations that aren't universal.** `btn`, `idx`, `usr` — most developers can decode these, but the decoding is a small, unnecessary friction. `button`, `index`, `user` are faster to read.
- **Write functions that do one thing.** A function named `validateAndSaveUser` tells you it's doing two things that should probably be separate.
- **Keep related things close together.** A variable declaration at the top of a 100-line function, used only at line 90, makes the reader hold context for no reason.

```js
// Harder to read: what is 'p'? What is 'u'? Why 86400000?
function proc(p, u) {
  if (Date.now() - u.ts > 86400000) return false;
  return p.t === 'admin';
}

// Easier to read: self-documenting
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function userIsAdminAndSessionIsValid(permissions, user) {
  const sessionAge = Date.now() - user.lastActiveAt;
  if (sessionAge > ONE_DAY_MS) return false;
  return permissions.role === 'admin';
}
```

## The practice problem

Writing improves with practice and feedback. Most developers get neither for the writing they do at work. Code reviews sometimes surface documentation issues but rarely provide substantive feedback on the quality of written explanation.

The shortest path to improvement: write things down that you'd normally leave undocumented. When you debug a confusing system behavior, write up what you found and where to look. When you make an architectural decision, write down the alternatives you considered and why you chose what you did. When you fix a non-obvious bug, write an explanation in the commit message.

None of this needs to be polished. Rough writing that exists is more useful than perfect writing that doesn't. The practice is in the habit of externalizing knowledge, not in producing literature.

Technical writing is a craft, and like every craft, it gets better if you do it deliberately. The developers I've worked with who write well are more effective teammates across every dimension of the job. That's not a coincidence.
