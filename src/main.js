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

  const video = hero.querySelector("video");
  if (video) initVideo(video, 0);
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

  initVideo(video, VISIBLE_THRESHOLD);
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

const GESTURES = ["pointerdown", "touchend", "keydown"];

// Plays the video while it is on screen. Where the browser refuses (Safari in Low Power Mode
// blocks even muted video until the visitor taps, clicks or presses a key), it adds a play/pause
// button and retries on the first gesture. The video carries no autoplay attribute: with one,
// Safari draws its own play button, which the hero's shade makes unreachable.
function initVideo(video, threshold) {
  let visible = false;
  let userPaused = false;
  let toggle = null;

  const sync = () => {
    toggle.classList.toggle("is-paused", video.paused);
    toggle.setAttribute("aria-label", video.paused ? "Play video" : "Pause video");
  };

  const addToggle = () => {
    toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "video-toggle";
    toggle.innerHTML = `
      <svg class="icon-pause" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M4 2h3v12H4zM9 2h3v12H9z" />
      </svg>
      <svg class="icon-play" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M4 2l10 6-10 6z" />
      </svg>`;
    toggle.addEventListener("click", () => {
      userPaused = !video.paused;
      if (userPaused) video.pause();
      else video.play().catch(() => {});
    });
    video.addEventListener("play", sync);
    video.addEventListener("pause", sync);
    sync();
    video.after(toggle);
  };

  const onGesture = (event) => {
    // The button handles its own click; playing here too would play then pause at once.
    if (event.target.closest?.(".video-toggle")) return;
    GESTURES.forEach((type) => document.removeEventListener(type, onGesture, true));
    play();
  };

  const play = () => {
    if (userPaused || !visible) return;
    video.play().catch((error) => {
      if (error.name !== "NotAllowedError") return;
      if (!toggle) addToggle();
      GESTURES.forEach((type) =>
        document.addEventListener(type, onGesture, { capture: true, passive: true }),
      );
    });
  };

  // A browser can accept a source and then fail to decode it (WebKit offering AV1 without a
  // decoder): drop that source and play the next one.
  const fallBack = () => {
    const failed = [...video.querySelectorAll("source")].find((s) => s.src === video.currentSrc);
    if (!failed?.nextElementSibling) return;
    failed.remove();
    video.load();
    play();
  };
  video.addEventListener("error", fallBack);
  if (video.error) fallBack();

  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= threshold;
      if (visible) play();
      else video.pause();
    },
    { threshold },
  ).observe(video);
}

initHeader();
initHero();
initScrollLinks();
initSimulation();
