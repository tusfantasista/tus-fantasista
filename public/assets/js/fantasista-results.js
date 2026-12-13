/* The table carries all ranks, qualifications, gaps and references. */
(() => {
  const table = document.querySelector(".regular-table-scroll table");
  const scroll = document.querySelector(".regular-chart-scroll");
  const svg = scroll.querySelector("svg");
  const controls = document.querySelector(".season");
  const select = controls.querySelector("select");
  const [prev, next] = controls.querySelectorAll("button");
  const output = controls.querySelector("dl");
  const labels = [...table.tHead.rows[0].cells].slice(1);
  const rows = [...table.tBodies[0].rows];
  const grid = svg.querySelector("line");
  const left = grid.x1.baseVal.value;
  const right = grid.x2.baseVal.value;
  const marker = document.createElementNS(svg.namespaceURI, "rect");
  marker.setAttribute("width", "24");
  marker.setAttribute("y", "28");
  marker.setAttribute("height", "240");
  marker.setAttribute("fill", "#b6823129");
  marker.setAttribute("aria-hidden", "true");
  svg.insertBefore(marker, grid);

  // Keep the ranking scale in view when a phone shows only part of the chart.
  const axis = document.createElementNS(svg.namespaceURI, "g");
  const paper = document.createElementNS(svg.namespaceURI, "rect");
  paper.setAttribute("width", String(left - 6));
  paper.setAttribute("height", "268");
  paper.setAttribute("fill", "white");
  axis.append(paper, ...svg.querySelectorAll('text[text-anchor="end"]'));
  axis.style.pointerEvents = "none";
  svg.append(axis);
  function pinAxis() {
    const offset = scroll.scrollLeft * svg.viewBox.baseVal.width / svg.clientWidth;
    axis.setAttribute("transform", `translate(${offset} 0)`);
  }
  scroll.addEventListener("scroll", pinAxis, { passive: true });

  function centerYear(index, animate) {
    const x = left + index * (right - left) / (rows.length - 1);
    marker.setAttribute("x", String(x - 12));
    const position = x * svg.clientWidth / svg.viewBox.baseVal.width;
    scroll.scrollTo({
      left: position - scroll.clientWidth / 2,
      behavior: animate && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant"
    });
    pinAxis();
  }

  rows.forEach((row, i) => select.add(new Option(row.cells[0].textContent + "年", String(i))));
  function show(index, animate = true) {
    index = Math.max(0, Math.min(rows.length - 1, index));
    select.selectedIndex = index;
    prev.disabled = index === 0;
    next.disabled = index === rows.length - 1;
    const cells = rows[index].cells;
    output.replaceChildren();
    labels.forEach((label, i) => {
      const cell = cells[i + 1];
      if (cell.textContent.trim() === "—") return;
      const pair = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label.textContent;
      dd.append(...Array.from(cell.childNodes, node => node.cloneNode(true)));
      pair.append(dt, dd);
      output.append(pair);
    });
    centerYear(index, animate);
  }
  controls.hidden = false;
  show(rows.length - 1, false);
  prev.addEventListener("click", () => show(select.selectedIndex - 1));
  next.addEventListener("click", () => show(select.selectedIndex + 1));
  select.addEventListener("change", () => show(select.selectedIndex));
  svg.addEventListener("click", event => {
    const box = svg.getBoundingClientRect();
    const x = (event.clientX - box.left) * svg.viewBox.baseVal.width / box.width;
    show(Math.round((x - left) * (rows.length - 1) / (right - left)));
  });
  // A mobile browser's toolbar can change viewport height mid-scroll.
  let width = scroll.clientWidth;
  window.addEventListener("resize", () => {
    if (scroll.clientWidth === width) return;
    width = scroll.clientWidth;
    centerYear(select.selectedIndex, false);
  });
})();
