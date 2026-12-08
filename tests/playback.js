// Runs inside the page (Playwright and Safari WebDriver alike). Never calls play(): it checks
// that the page itself started the video, then waits until its clock has moved.
export const playbackScript = `async (selector) => {
  const video = document.querySelector(selector);
  if (!video) return { error: "no element " + selector, advanced: false, source: "" };

  const deadline = Date.now() + 15000;
  let start = null;
  while (Date.now() < deadline) {
    if (video.error) break;
    if (video.readyState >= 3 && video.videoWidth > 0) {
      if (start === null) start = video.currentTime;
      else if (video.currentTime > start + 0.5) break;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  const advanced = start !== null && video.currentTime > start + 0.5;
  const error = video.error
    ? "media error " + video.error.code + ": " + video.error.message
    : advanced
      ? null
      : "stalled: readyState " + video.readyState + ", paused " + video.paused +
        ", currentTime " + video.currentTime + ", networkState " + video.networkState;
  return { error, advanced, source: video.currentSrc, width: video.videoWidth };
}`;
