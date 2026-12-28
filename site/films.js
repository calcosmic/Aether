(() => {
  const scenes = [
    ['queen', 'The Queen'],
    ['tunnel', 'The Tunnel'],
    ['trails', 'Signal Trails'],
    ['city', 'The City'],
    ['colony', 'The Colony'],
    ['forest', 'The Forest'],
    ['developer', 'The Developer'],
  ];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function setup(section) {
    const get = selector => section.querySelector(selector);
    const video = get('video');
    const toggle = get('[data-toggle]');
    const playlist = section.dataset.film === 'playlist';
    let index = 0;
    let visible = false;
    let paused = reduced.matches;
    video.muted = true;
    video.loop = !playlist;

    function sync() {
      toggle.toggleAttribute('data-paused', paused);
      toggle.setAttribute('aria-label', (paused ? 'Play' : 'Pause') + ' background video');
      if (!visible || document.hidden || paused) {
        video.pause();
        return;
      }
      const name = playlist ? scenes[index][0] : section.dataset.film;
      if (!video.src) video.src = 'media/' + name + '.mp4';
      video.play().catch(error => {
        if (error.name !== 'AbortError') showPoster();
      });
    }

    function setPaused(value) {
      paused = value;
      sync();
    }

    function reset() {
      video.removeAttribute('data-ready');
      video.removeAttribute('src');
      video.load();
    }

    function showPoster() {
      reset();
      setPaused(true);
    }

    if (playlist) {
      const bar = get('progress');
      function change(step) {
        index = (index + step + scenes.length) % scenes.length;
        get('[data-count]').textContent = '0' + (index + 1) + ' / 07';
        get('[data-scene]').textContent = scenes[index][1];
        bar.value = 0;
        reset();
        setPaused(false);
      }
      get('[data-prev]').addEventListener('click', () => change(-1));
      get('[data-next]').addEventListener('click', () => change(1));
      video.addEventListener('ended', () => change(1));
      video.addEventListener('timeupdate', () => {
        if (video.duration) bar.value = video.currentTime / video.duration;
      });
    }

    video.addEventListener('playing', () => video.toggleAttribute('data-ready', true));
    video.addEventListener('error', showPoster);
    toggle.addEventListener('click', () => setPaused(!paused));
    reduced.addEventListener('change', () => {
      if (reduced.matches) setPaused(true);
    });
    document.addEventListener('visibilitychange', sync);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(video);
    get('[data-controls]').hidden = false;
  }

  document.querySelectorAll('[data-film]').forEach(setup);
})();
