/**
 * Pixelized Gems — Main Entrypoint
 * Loads the project catalog from data/projects.json and mounts the Games / Sites toggles.
 */
(async function initSite() {
  const config = window.SITE_CONFIG;
  const grid = document.querySelector(config.gridSelector);
  const filterButtons = Array.from(document.querySelectorAll('.filter-btn[data-filter]'));
  if (!grid) return;

  let allProjects = [];
  let activeFilter = 'site';

  function updateToggleUI(filter) {
    filterButtons.forEach((btn) => {
      const isMatch = btn.dataset.filter === filter;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });
  }

  function renderFiltered(filter) {
    activeFilter = filter;
    updateToggleUI(filter);
    const filtered = allProjects.filter((item) => (item.type || 'game') === filter);
    const emptyMsg =
      filter === 'game'
        ? 'No games published yet. Switch to Sites to explore mini-websites!'
        : 'No sites published yet. Switch to Games to play!';
    window.ProjectRenderer.renderGrid(grid, filtered, emptyMsg);
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextFilter = btn.dataset.filter;
      if (nextFilter && nextFilter !== activeFilter) {
        renderFiltered(nextFilter);
      }
    });
  });

  try {
    const response = await fetch(config.dataUrl, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    allProjects = await response.json();

    const hasGames = allProjects.some((item) => (item.type || 'game') === 'game');
    const hasSites = allProjects.some((item) => item.type === 'site');
    const initialFilter = hasGames ? 'game' : hasSites ? 'site' : 'game';
    renderFiltered(initialFilter);
  } catch (err) {
    console.error('Failed to load projects catalog:', err);
    window.ProjectRenderer.renderError(
      grid,
      'Unable to load the catalog right now. Please check data/projects.json.'
    );
  }
})();
