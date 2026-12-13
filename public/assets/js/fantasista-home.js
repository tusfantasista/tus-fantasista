(() => {
  const cover = document.querySelector(".cover");
  const frames = [...cover.querySelectorAll(".cover-frame")];
  const controls = cover.querySelector(".scene-controls");
  const toggle = controls.querySelector(".scene-play");
  const film = cover.querySelector("#heritage-reel");
  const filmButton = controls.querySelector(".scene-reel");
  const position = controls.querySelector(".scene-position");
  const length = controls.querySelector(".scene-length");
  const status = controls.querySelector('[role="status"]');
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  const conserve = () => motion.matches || connection?.saveData;
  const canObserve = "IntersectionObserver" in window;
  const hasVideo = !!film.canPlayType("video/mp4");
  let visible = !canObserve;
  let photosPaused = !!conserve();
  let screening = !photosPaused && hasVideo;
  let filmPaused = false;
  let index = 0;
  let timer;
  let request = 0;

  const twoDigits = value => String(value).padStart(2, "0");
  const clock = value => Math.floor(value / 60) + ":" + twoDigits(Math.floor(value % 60));
  function updateTrack() {
    const duration = film.duration || 12;
    const time = film.currentTime;
    position.textContent = screening ? clock(time) : twoDigits(index + 1);
    length.textContent = screening ? clock(duration) : twoDigits(frames.length);
    const fraction = screening ? time / duration : (index + 1) / frames.length;
    controls.style.setProperty("--progress", (fraction * 100) + "%");
    // The archive runs between two shots of the same credited photograph.
    cover.classList.toggle("is-archive", screening && time >= 2 && time < 9.95);
  }

  function updatePlayback() {
    clearTimeout(timer);
    controls.classList.toggle("is-film", screening);
    toggle.hidden = screening;
    toggle.classList.toggle("is-paused", photosPaused);
    toggle.setAttribute("aria-label", photosPaused ? "写真の自動切り替えを開始" : "写真の自動切り替えを停止");
    filmButton.classList.toggle("is-paused", !screening || filmPaused);
    filmButton.setAttribute("aria-label", !screening ? "映像を最初から再生" : filmPaused ? "映像を再開" : "映像を一時停止");
    updateTrack();
    const onScreen = visible && !document.hidden;
    if (!screening || filmPaused || !onScreen) {
      film.pause();
      if (!screening && !photosPaused && onScreen) timer = setTimeout(() => changePhoto(1, false), 8500);
      return;
    }
    if (!film.src) {
      film.muted = true;
      film.src = film.dataset.src;
    }
    // On a slow connection the gallery stays usable, and visitors can retry the film.
    if (film.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) timer = setTimeout(endFilm, 8500);
    film.play().catch(error => {
      if (error.name !== "AbortError" && screening) endFilm();
    });
  }

  function endFilm() {
    screening = false;
    cover.classList.remove("is-screening", "is-archive");
    updatePlayback();
  }

  function showPhoto(next) {
    index = next;
    frames.forEach((frame, i) => {
      frame.setAttribute("aria-hidden", String(index !== i));
      frame.classList.toggle("is-current", index === i);
    });
  }

  async function changePhoto(step, manual) {
    if (manual) photosPaused = true;
    if (screening) endFilm();
    clearTimeout(timer);
    const token = ++request;
    const next = (index + step + frames.length) % frames.length;
    const photo = frames[next].querySelector("img");
    // Leave the current photo and credit in place until the next frame can be painted.
    try {
      await photo.decode();
    } catch {
      if (token !== request) return;
      photosPaused = true;
      status.textContent = "写真を読み込めませんでした。";
      updatePlayback();
      return;
    }
    if (token !== request || (!manual && (photosPaused || !visible || document.hidden))) return;
    showPhoto(next);
    if (manual) status.textContent = frames[index].querySelector("figcaption").textContent;
    updatePlayback();
  }

  controls.hidden = false;
  filmButton.hidden = !hasVideo;
  controls.querySelectorAll("[data-step]").forEach(button =>
    button.addEventListener("click", () => changePhoto(Number(button.dataset.step), true))
  );
  toggle.addEventListener("click", () => {
    photosPaused = !photosPaused;
    updatePlayback();
  });
  filmButton.addEventListener("click", () => {
    if (screening) {
      filmPaused = !filmPaused;
    } else {
      ++request;
      showPhoto(0);
      if (film.src) film.currentTime = 0;
      screening = true;
      filmPaused = false;
    }
    updatePlayback();
  });
  film.addEventListener("playing", () => {
    if (!screening) return;
    clearTimeout(timer);
    cover.classList.add("is-screening");
  });
  film.addEventListener("timeupdate", () => {
    if (screening) updateTrack();
  });
  film.addEventListener("ended", endFilm);
  film.addEventListener("error", () => {
    filmButton.hidden = true;
    endFilm();
    status.textContent = "映像を読み込めないため、写真を表示します。";
  });

  function respectPreferences() {
    if (conserve()) {
      photosPaused = true;
      endFilm();
    }
  }
  motion.addEventListener("change", respectPreferences);
  connection?.addEventListener?.("change", respectPreferences);
  document.addEventListener("visibilitychange", updatePlayback);
  if (canObserve) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    }).observe(cover);
    // One brief pass when the poster comes into view, also on touch devices.
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-lit");
      observer.disconnect();
    }, { threshold: 0.45 }).observe(document.querySelector(".anniversary-invite"));
  }
  updatePlayback();
})();
