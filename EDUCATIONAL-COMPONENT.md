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

## EDU-15: progressive explanation-depth selection

Use one native labelled select within a hidden `[data-education-control]`, with values `all`, `foundation`, `intermediate`, `advanced`, `engineering`, `research`; include a sibling `[data-education-status]` with role=status. Mark the parent `data-education` and each native disclosure `data-level` with one of the five values. Import `initEducation` and invoke it. Controls are revealed only when all five depths are present and valid. Without JavaScript, all reviewed disclosures are accessible and the selector is hidden. Filter changes neither inputs nor results, do not write storage, and preserve the native open/closed state. Each module must use actual reviewed content before enabling the selector.
