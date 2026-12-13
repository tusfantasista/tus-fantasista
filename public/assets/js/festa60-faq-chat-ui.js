import {
  contextLimit, followupsFor, needsPrivateContact, normalizeQuestion, privateAnswer, publicFacts, publicFaq, questionLimit,
} from "./festa60-faq-guide.js?v=20261212-2";

const dialog = document.querySelector("#festa-chat");
if (dialog && typeof dialog.showModal === "function") setupChat(dialog);

function setupChat(dialog) {
  const messages = dialog.querySelector(".festa-chat__messages");
  const scroller = dialog.querySelector(".festa-chat__main");
  const form = dialog.querySelector(".festa-chat__form");
  const input = form.elements.question;
  const send = form.querySelector(".festa-chat__send");
  const suggestions = [...dialog.querySelectorAll("[data-festa-chat-question]")];
  let previousContext = [];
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

  function publicContext(context) {
    if (!Array.isArray(context)) return [];
    return [...new Set(context.filter(id => publicFacts.has(id)))].slice(0, contextLimit);
  }

  function attachFollowups(item, values, context, question) {
    const candidates = Array.isArray(values) && values.length ? values : context.length ? followupsFor(context) : [];
    const questions = new Map();
    for (const value of candidates) {
      if (typeof value !== "string") continue;
      const normalized = normalizeQuestion(value);
      if (!normalized || normalized === question || normalized.length > questionLimit || questions.has(normalized)) continue;
      questions.set(normalized, value.trim());
      if (questions.size === 3) break;
    }
    if (!questions.size) return;

    const group = document.createElement("div");
    group.className = "festa-chat__followups";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "次の質問");
    const label = document.createElement("p");
    label.className = "festa-chat__followups-label";
    label.textContent = "次の質問";
    group.append(label);
    for (const [normalized, visible] of questions) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = visible;
      button.dataset.festaChatFollowup = "";
      button.addEventListener("click", () => ask(normalized));
      group.append(button);
    }
    item.append(group);
  }

  function setPending(busy) {
    pending = busy;
    send.disabled = busy;
    for (const button of suggestions) button.disabled = busy;
    for (const button of messages.querySelectorAll("[data-festa-chat-followup]")) {
      if (busy) button.setAttribute("aria-disabled", "true");
      else button.removeAttribute("aria-disabled");
    }
  }

  function showAnswers(answers, question = "") {
    const nextContext = [];
    let first;
    for (const entry of answers) {
      if (!entry || typeof entry !== "object") continue;
      const { title, answer, links, context, followups } = entry;
      if (typeof answer !== "string" || !Array.isArray(links)) continue;
      const item = addMessage(answer, "answer");
      if (!first) first = item;
      if (typeof title === "string") {
        const heading = document.createElement("h3");
        heading.textContent = title;
        item.prepend(heading);
      }
      attachSources(item, links);
      const answerContext = publicContext(context);
      nextContext.push(...answerContext);
      attachFollowups(item, followups, answerContext, question);
    }
    previousContext = publicContext(nextContext);
    while (messages.childElementCount > 24) messages.firstElementChild.remove();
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

    const context = previousContext;
    setPending(true);
    addMessage(question, "question");
    const progress = addMessage("公開案内を確認しています…", "status");
    let answers = publicFaq(question, context);
    try {
      const response = await fetch("/api/festa60/faq-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(context.length ? { question, context } : { question }),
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
      showAnswers(answers, question);
      setPending(false);
    }
  }
}
