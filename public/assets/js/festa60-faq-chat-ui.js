import {
  needsPrivateContact, normalizeQuestion, privateAnswer, publicFaq, questionLimit,
} from "./festa60-faq-guide.js";

const dialog = document.querySelector("#festa-chat");
if (dialog && typeof dialog.showModal === "function") setupChat(dialog);

function setupChat(dialog) {
  const messages = dialog.querySelector(".festa-chat__messages");
  const scroller = dialog.querySelector(".festa-chat__main");
  const form = dialog.querySelector(".festa-chat__form");
  const input = form.elements.question;
  const send = form.querySelector(".festa-chat__send");
  const suggestions = [...dialog.querySelectorAll("[data-festa-chat-question]")];
  let opener;
  let pending = false;

  for (const button of document.querySelectorAll("[data-festa-chat-open]")) {
    button.hidden = false;
    button.addEventListener("click", () => {
      opener = button;
      if (!dialog.open) dialog.showModal();
    });
  }
  dialog.addEventListener("close", () => opener?.focus({ preventScroll: true }));
  for (const button of suggestions) {
    button.addEventListener("click", () => ask(button.dataset.festaChatQuestion));
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    ask(input.value);
  });

  function addMessage(text, type) {
    const item = document.createElement("div");
    item.className = `festa-chat__message festa-chat__message--${type}`;
    const p = document.createElement("p");
    p.textContent = text;
    item.append(p);
    messages.append(item);
    scrollToLatest(item);
    return item;
  }

  function scrollToLatest(item) {
    // Keep the start of a long response visible on small screens.
    scroller.scrollTop = item.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 12;
  }

  function attachSources(item, links) {
    if (!links.length) return;
    const sources = document.createElement("div");
    sources.className = "festa-chat__sources";
    for (const { label, href } of links) {
      if (typeof label !== "string" || typeof href !== "string") continue;
      if (!/^\/(?!\/)/.test(href) && !href.startsWith("mailto:tus.festa.office@gmail.com?")) continue;
      const link = document.createElement("a");
      link.textContent = label;
      link.href = href;
      sources.append(link);
    }
    if (sources.childElementCount) item.append(sources);
  }

  function showAnswers(answers) {
    let first;
    for (const { title, answer, links } of answers) {
      if (typeof answer !== "string" || !Array.isArray(links)) continue;
      const item = addMessage(answer, "answer");
      if (!first) first = item;
      if (typeof title === "string") {
        const heading = document.createElement("h3");
        heading.textContent = title;
        item.prepend(heading);
      }
      attachSources(item, links);
    }
    if (first) scrollToLatest(first);
  }

  async function ask(value) {
    const question = normalizeQuestion(value);
    if (pending || !question || question.length > questionLimit) return;
    input.value = "";
    if (needsPrivateContact(question)) {
      showAnswers(privateAnswer);
      return;
    }

    pending = true;
    send.disabled = true;
    for (const button of suggestions) button.disabled = true;
    addMessage(question, "question");
    const progress = addMessage("公開案内を確認しています…", "status");
    let answers = publicFaq(question);
    try {
      const response = await fetch("/api/festa60/faq-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question }),
        signal: AbortSignal.timeout(6500),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.ok && Array.isArray(data.answers) && data.answers.length) answers = data.answers;
      }
    } catch {
      // The site's FAQ still answers supported questions when the endpoint is unavailable.
    } finally {
      progress.remove();
      showAnswers(answers);
      pending = false;
      send.disabled = false;
      for (const button of suggestions) button.disabled = false;
      while (messages.childElementCount > 24) messages.firstElementChild.remove();
    }
  }
}
