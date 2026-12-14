/* Play once, then light the exact official poster's two film strips. */
(() => {
  "use strict";

  const stage = document.querySelector("[data-keyvisual-opening]");
  if (!stage) return;

  const artwork = stage.querySelector(".keyvisual-artwork");
  const video = stage.querySelector(".keyvisual-opening-video");
  const toggle = stage.querySelector("[data-keyvisual-toggle]");
  const skip = stage.querySelector("[data-keyvisual-skip]");
  const light = stage.querySelector(".keyvisual-film-light");
  const lightToggle = stage.querySelector("[data-keyvisual-light-toggle]");
  if (!artwork || !video || !toggle || !video.canPlayType('video/mp4; codecs="avc1.64001f"')) {
    stage.dataset.openingView = "poster";
    return;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  const supportsLight = light && lightToggle && window.CSS?.supports("mask-image", "linear-gradient(black, black)");
  const initialBounds = artwork.getBoundingClientRect();
  let inView = !("IntersectionObserver" in window) || (initialBounds.top < window.innerHeight && initialBounds.bottom > 0);
  let lightInView = !("IntersectionObserver" in window);
  let wantsPlayback = true;
  let preview = true;
  let ended = false;
  let unavailable = false;
  let restarting = false;
  let lightPaused = false;

  video.muted = true;

  // Once the final image is still, hand its colour to the original WebP already beneath it.
  function blendToArtwork(mediaTime) {
    if (!Number.isFinite(video.duration)) return;
    const elapsed = mediaTime - (video.duration - 1.125);
    if (elapsed < 0) {
      if (stage.hasAttribute("data-film-handoff")) {
        stage.removeAttribute("data-film-handoff");
        stage.style.removeProperty("--opening-video-opacity");
      }
      return;
    }
    const t = Math.min(1, elapsed / 0.8);
    stage.setAttribute("data-film-handoff", "");
    stage.style.setProperty("--opening-video-opacity", String(1 - t * t * (3 - 2 * t)));
  }

  if ("requestVideoFrameCallback" in video) {
    let frameId = 0;
    function trackFilmFrame() {
      if (frameId) return;
      frameId = video.requestVideoFrameCallback((_, frame) => {
        frameId = 0;
        blendToArtwork(frame.mediaTime);
        if (!video.paused && !video.ended) trackFilmFrame();
      });
    }
    video.addEventListener("playing", trackFilmFrame);
  } else {
    video.addEventListener("timeupdate", () => blendToArtwork(video.currentTime));
  }
  video.addEventListener("seeked", () => blendToArtwork(video.currentTime));

  function syncPlayback() {
    const blocked = reducedMotion.matches || connection?.saveData || unavailable;
    stage.dataset.openingView = !blocked && preview ? "intro" : "poster";
    toggle.hidden = Boolean(blocked);
    if (skip) skip.hidden = blocked || !preview;
    toggle.textContent = ended ? "もう一度再生" : wantsPlayback ? "映像を一時停止" : "映像を再生";

    const showLight = Boolean(ended && !blocked && supportsLight);
    const lightActive = showLight && !lightPaused && lightInView && !document.hidden;
    stage.dataset.motionState = lightActive ? "running" : "paused";
    if (light) light.hidden = !showLight;
    if (lightToggle) {
      lightToggle.hidden = !showLight;
      lightToggle.textContent = lightPaused ? "フィルムの光を再生" : "フィルムの光を一時停止";
    }

    if (blocked || !preview || restarting || !wantsPlayback || !inView || document.hidden) {
      video.pause();
      return;
    }

    if (!video.hasAttribute("src")) video.src = video.dataset.src;
    if (!video.paused) return;

    video.play().catch((error) => {
      if (error.name === "AbortError") return;
      wantsPlayback = false;
      preview = false;
      syncPlayback();
    });
  }

  toggle.addEventListener("click", () => {
    wantsPlayback = !wantsPlayback;
    if (wantsPlayback) {
      if (ended && video.readyState > 0 && video.currentTime > 0) {
        // Keep the poster in place until the first replay frame has decoded.
        restarting = true;
        preview = false;
        video.currentTime = 0;
      } else if (!restarting) {
        preview = true;
      }
      ended = false;
    }
    syncPlayback();
  });
  video.addEventListener("seeked", () => {
    if (!restarting) return;
    restarting = false;
    preview = true;
    syncPlayback();
  });
  lightToggle?.addEventListener("click", () => {
    lightPaused = !lightPaused;
    syncPlayback();
  });
  function finish() {
    restarting = false;
    ended = true;
    preview = false;
    wantsPlayback = false;
    syncPlayback();
  }
  video.addEventListener("ended", finish);
  skip?.addEventListener("click", () => {
    finish();
    toggle.focus({preventScroll: true});
  });
  video.addEventListener("error", () => {
    unavailable = true;
    syncPlayback();
  });

  document.addEventListener("visibilitychange", syncPlayback);
  reducedMotion.addEventListener("change", syncPlayback);
  connection?.addEventListener?.("change", syncPlayback);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      lightInView = entry.isIntersecting && entry.intersectionRatio >= 0.16;
      syncPlayback();
    }, { threshold: [0, 0.16] });
    observer.observe(artwork);
  }

  syncPlayback();
})();

// The independent 3D loop should only cost bandwidth when it comes into view.
(() => {
  const video = document.getElementById("sculpture-reel");
  const control = document.querySelector('[aria-controls="sculpture-reel"]');
  if (!video || !control || !video.canPlayType("video/mp4")) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const network = navigator.connection;
  let visible = !("IntersectionObserver" in window);
  let play = !reduced.matches && !network?.saveData;

  function update() {
    control.textContent = video.ended && !play ? "もう一度見る" : play ? "一時停止" : "映像を再生";
    if (!play || !visible || document.hidden) {
      video.pause();
      return;
    }
    video.muted = true;
    if (!video.hasAttribute("src")) video.src = video.dataset.src;
    if (!video.paused) return;
    video.play().catch(error => {
      if (error.name === "AbortError") return;
      play = false;
      update();
    });
  }

  function preferencesChanged() {
    if (reduced.matches || network?.saveData) play = false;
    update();
  }
  video.addEventListener("ended", () => {
    play = false;
    update();
  });
  control.hidden = false;
  control.addEventListener("click", () => {
    if (video.ended) video.currentTime = 0;
    play = !play;
    update();
  });
  video.addEventListener("error", () => {
    play = false;
    control.hidden = true;
  });
  if (!visible) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(video);
  }
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", preferencesChanged);
  network?.addEventListener?.("change", preferencesChanged);
  update();
})();
