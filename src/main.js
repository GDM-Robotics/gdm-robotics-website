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
  initRightHalf(video);
}

// While the canvas is shown (portrait phones), copy the right half of every video frame onto it.
function initRightHalf(video) {
  const canvas = document.getElementById("simulation-right-half");
  if (!canvas) return;

  const context = canvas.getContext("2d");
  const poster = new Image();

  const draw = (source, width, height) => {
    context.drawImage(source, width / 2, 0, width / 2, height, 0, 0, canvas.width, canvas.height);
  };

  const drawCurrent = () => {
    if (!canvas.offsetWidth) return;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      draw(video, video.videoWidth, video.videoHeight);
    } else if (poster.complete && poster.naturalWidth) {
      draw(poster, poster.naturalWidth, poster.naturalHeight);
    }
  };

  const onFrame = () => {
    drawCurrent();
    video.requestVideoFrameCallback(onFrame);
  };

  poster.addEventListener("load", drawCurrent);
  poster.src = video.poster;
  new ResizeObserver(drawCurrent).observe(canvas);
  if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(onFrame);
}

// A browser can accept a source and then fail to decode it (WebKit offering AV1 without a
// decoder); drop the failed source so the next one plays.
function initSourceFallback() {
  document.querySelectorAll("video").forEach((video) => {
    const fallBack = () => {
      const failed = [...video.querySelectorAll("source")].find((s) => s.src === video.currentSrc);
      if (!failed?.nextElementSibling) return;
      const resume = video.autoplay || !video.paused;
      failed.remove();
      video.load();
      if (resume) video.play().catch(() => {});
    };
    video.addEventListener("error", fallBack);
    if (video.error) fallBack();
  });
}

initSourceFallback();
initHeader();
initHero();
initScrollLinks();
initSimulation();
