(() => {
  const cover = document.querySelector(".cover");
  const frames = [...cover.querySelectorAll(".cover-frame")];
  const controls = cover.querySelector(".scene-controls");
  const toggle = controls.querySelector(".scene-play");
  const position = controls.querySelector(".scene-position");
  const status = controls.querySelector('[role="status"]');
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = motion.matches;
  let visible = true;
  let index = 0;
  let timer;
  let request = 0;

  function updatePlayback() {
    clearTimeout(timer);
    toggle.classList.toggle("is-paused", paused);
    toggle.setAttribute("aria-label", paused ? "写真の自動切り替えを開始" : "写真の自動切り替えを停止");
    if (paused || document.hidden || !visible) return;
    timer = setTimeout(() => changePhoto(1, false), 8500);
  }

  async function changePhoto(step, manual) {
    if (manual) paused = true;
    clearTimeout(timer);
    const token = ++request;
    const next = (index + step + frames.length) % frames.length;
    const photo = frames[next].querySelector("img");
    // Leave the current photo and credit in place until the next frame can be painted.
    try {
      await photo.decode();
    } catch {
      if (token !== request) return;
      paused = true;
      status.textContent = "写真を読み込めませんでした。";
      updatePlayback();
      return;
    }
    if (token !== request || (!manual && (paused || !visible || document.hidden))) return;
    index = next;
    frames.forEach((frame, i) => {
      frame.setAttribute("aria-hidden", String(index !== i));
      frame.classList.toggle("is-current", index === i);
    });
    position.textContent = String(index + 1).padStart(2, "0");
    controls.style.setProperty("--progress", ((index + 1) * 100 / frames.length) + "%");
    if (manual) status.textContent = frames[index].querySelector("figcaption").textContent;
    updatePlayback();
  }

  controls.hidden = false;
  controls.querySelector(".scene-length").textContent = String(frames.length).padStart(2, "0");
  controls.querySelectorAll("[data-step]").forEach(button =>
    button.addEventListener("click", () => changePhoto(Number(button.dataset.step), true))
  );
  toggle.addEventListener("click", () => {
    paused = !paused;
    updatePlayback();
  });
  motion.addEventListener("change", () => {
    if (motion.matches) paused = true;
    updatePlayback();
  });
  document.addEventListener("visibilitychange", updatePlayback);
  if ("IntersectionObserver" in window) {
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
