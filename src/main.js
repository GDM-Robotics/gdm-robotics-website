const HIDE_AFTER_PX = 80;
const VIDEO_ASPECT = 16 / 9;
const VISIBLE_THRESHOLD = 0.4;

function initHeader() {
  const header = document.querySelector(".site-header");
  if (!header) return;

  const update = () => {
    header.classList.toggle("is-hidden", window.scrollY > HIDE_AFTER_PX);
  };

  update();
  window.addEventListener("scroll", update, { passive: true });
}

function initHero() {
  const hero = document.querySelector(".hero");
  if (!hero) return;

  const fit = () => {
    hero.classList.toggle("is-narrow", hero.offsetWidth / hero.offsetHeight < VIDEO_ASPECT);
  };

  fit();
  new ResizeObserver(fit).observe(hero);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => hero.classList.add("is-ready"));
  });
}

// Scroll to in-page targets without adding a #hash to the URL.
function initScrollLinks() {
  document.querySelectorAll('a[href="/"], a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href");

      if (href === "/") {
        if (window.location.pathname !== "/") return;
        event.preventDefault();
        window.scrollTo({ top: 0 });
        return;
      }

      const target = document.querySelector(href);
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView();
    });
  });
}

function initSimulation() {
  const video = document.getElementById("simulation-video");
  if (!video) return;

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    },
    { threshold: VISIBLE_THRESHOLD },
  );

  observer.observe(video);
}

initHeader();
initHero();
initScrollLinks();
initSimulation();
