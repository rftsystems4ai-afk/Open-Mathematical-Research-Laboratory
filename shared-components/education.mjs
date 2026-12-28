/* Progressive enhancement: educational depth only, never the calculator state. */
export const EDUCATION_LEVELS = Object.freeze([
  'foundation', 'intermediate', 'advanced', 'engineering', 'research'
]);

const mounted = new WeakSet();

export function mountEducation(section) {
  if (mounted.has(section)) return true;
  const control = section.querySelector('[data-education-control]');
  const select = control?.querySelector('select');
  const status = section.querySelector('[data-education-status]');
  const cards = Array.from(section.querySelectorAll('.edu-card'));
  const known = new Set(EDUCATION_LEVELS);
  // All educational content remains available if the enhancement is incomplete.
  if (!control || !select || !status || !cards.length ||
      cards.some(card => !known.has(card.dataset.level)) ||
      EDUCATION_LEVELS.some(level => !cards.some(card => card.dataset.level === level))) {
    return false;
  }
  function apply() {
    const level = known.has(select.value) ? select.value : 'all';
    for (const card of cards) card.hidden = level !== 'all' && card.dataset.level !== level;
    const count = cards.filter(card => !card.hidden).length;
    const label = level === 'all' ? 'All levels' : level[0].toUpperCase() + level.slice(1);
    status.textContent = label + ' · ' + count + (count === 1 ? ' explanation' : ' explanations') +
      '. Open an explanation to read it.';
  }
  select.value = 'all';
  apply();
  select.addEventListener('change', apply);
  control.hidden = false;
  mounted.add(section);
  return true;
}

export function initEducation(scope = document) {
  return Array.from(scope.querySelectorAll('.omrl-education[data-education]')).map(mountEducation);
}
