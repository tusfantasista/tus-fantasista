// Search the published answers in this page only. Keep the original accordions
// and links intact, and let the browser display them directly without JS.
(() => {
  const finder = document.querySelector(".faq-find");
  if (!finder) return;
  const input = finder.querySelector("input");
  const clear = finder.querySelector("button");
  const status = finder.querySelector('[role="status"]');
  const normalize = value => value.normalize("NFKC").toLowerCase().trim();
  const groups = Array.from(document.querySelectorAll(".faq-group"), group => {
    const count = group.querySelector("summary small");
    const items = Array.from(group.querySelectorAll(".faq-list > details"), item =>
      ({ item, text: normalize(item.textContent) }));
    return { group, count, items };
  });
  function filter() {
    const query = normalize(input.value);
    const terms = query.split(/\s+/);
    clear.hidden = !query;
    let total = 0;
    for (const { group, count, items } of groups) {
      let matches = 0;
      for (const { item, text } of items) {
        item.hidden = !terms.every(term => text.includes(term));
        if (!item.hidden) matches++;
      }
      group.hidden = !matches;
      count.textContent = matches + "件の質問";
      if (matches && total === 0 && query) group.open = true;
      total += matches;
    }
    status.textContent = !query ? "" : total
      ? total + "件の質問が見つかりました。"
      : "該当する質問がありません。別の言葉でお試しください。";
  }
  function reset() {
    input.value = "";
    filter();
  }
  finder.hidden = false;
  input.addEventListener("input", filter);
  clear.addEventListener("click", () => { reset(); input.focus(); });
  document.querySelector(".faq-index").addEventListener("click", event => {
    if (event.target.closest("a")) reset();
  }, true);
  window.addEventListener("hashchange", reset);
  filter();
})();
