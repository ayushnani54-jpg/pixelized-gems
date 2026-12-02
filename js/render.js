/**
 * Pixelized Gems — Card Renderer
 * Each card intentionally stays clean: thumbnail image, one headline, one View button.
 */
window.ProjectRenderer = (function () {
  function createCard(project) {
    const card = document.createElement('article');
    card.className = 'project-card';
    card.dataset.id = project.id || '';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'card-thumb-wrap';

    const img = document.createElement('img');
    img.className = 'card-thumb';
    img.src = project.thumbnail;
    img.alt = project.title;
    img.loading = 'lazy';
    thumbWrap.appendChild(img);

    const body = document.createElement('div');
    body.className = 'card-body';

    const headerCopy = document.createElement('div');
    headerCopy.className = 'card-header-copy';

    const title = document.createElement('h2');
    title.className = 'card-title';
    title.textContent = project.title;
    headerCopy.appendChild(title);

    if (project.description) {
      const desc = document.createElement('p');
      desc.className = 'card-desc';
      desc.textContent = project.description;
      headerCopy.appendChild(desc);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card-btn';
    btn.textContent = 'View';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.addEventListener('click', () => {
      if (typeof window.onProjectView === 'function') {
        window.onProjectView(project, btn);
      } else if (project.url) {
        window.location.href = project.url;
      }
    });

    body.appendChild(headerCopy);
    body.appendChild(btn);

    card.appendChild(thumbWrap);
    card.appendChild(body);
    return card;
  }

  function renderGrid(container, projects, emptyMessage) {
    container.innerHTML = '';

    if (!Array.isArray(projects) || projects.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'grid-status';
      empty.textContent = emptyMessage || 'No games or sites published yet.';
      container.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    projects.forEach((project) => {
      fragment.appendChild(createCard(project));
    });
    container.appendChild(fragment);
  }

  function renderError(container, message) {
    container.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'grid-status';
    box.textContent = message;
    container.appendChild(box);
  }

  return { renderGrid, renderError };
})();
