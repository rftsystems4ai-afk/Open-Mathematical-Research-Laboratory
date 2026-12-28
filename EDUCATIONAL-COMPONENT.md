# Educational disclosures — EDU-14

Use native HTML details/summary with the shared education stylesheet. Keep disclosures closed by default and essential warnings outside all collapsible content. No JavaScript or new engine is needed to operate the component. Content is written in the module HTML with semantic paragraphs, ordered lists, equations and links.

```html
<link rel="stylesheet" href="./shared-components/education.css">
<section class="box omrl-education" aria-labelledby="edu-title">
  <h2 id="edu-title">Explore the mathematics</h2>
  <p class="edu-intro">Open an explanation.</p>
  <details class="edu-card">
    <summary>Understanding the method</summary>
    <div class="edu-content">
      <p>Write reviewed mathematical content here.</p>
    </div>
  </details>
</section>
```

Do not render draft example text in production. Each section needs a meaningful unique summary within its page; unique heading ID for each section. Links are normal links. Never put buttons, sliders or results inside summaries. No auto-closing between cards. No storage or mathematical state changes on opening and closing. The first integration is roots.html (bisection). The other instruction depths, selection, standard content and prerequisites are separate development tasks. Update the service worker cache manifest when using new runtime assets.
