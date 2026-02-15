---
layout: default
---

<section class="hero">
    <p class="tagline">Developer from Maine, crafting apps with <strong>Swift</strong> and <strong>SwiftUI</strong>.</p>
</section>

<section class="featured-projects">
    <h2>Projects</h2>
    {% for project in site.data.projects %}
    {% include project-card.html project=project %}
    {% endfor %}
</section>

<section class="featured-projects">
    <h2>Open Source</h2>
    {% for project in site.data.opensource %}
    {% include project-card.html project=project %}
    {% endfor %}
</section>

<section class="about">
    <h2>About Me</h2>
    <p>
        I come from an IT and computer repair background, having spent nearly a decade as a technician specializing in Apple devices. That hands-on experience with hardware and software gave me a deep appreciation for how things work under the hood.
    </p>
    <p>
        Now I channel that curiosity into building iOS apps. I'm drawn to creating tools that are simple, focused, and respect user privacy.
    </p>
    <p>
        <a href="{{ '/resume.html' | relative_url }}">View my resume &rarr;</a>
    </p>
</section>
