const menuToggle = document.querySelector(".menu-toggle");
const primaryNav = document.querySelector(".primary-nav");
const contactForm = document.querySelector("#contact-form");
const contactStatus = document.querySelector("#contact-status");
const launcher = document.querySelector("#chat-launcher");
const chatPanel = document.querySelector("#chat-panel");
const chatMessages = document.querySelector("#chat-messages");
const chatForm = document.querySelector("#chat-form");
const chatInput = document.querySelector("#chat-input");
const chatSuggestions = document.querySelector("#chat-suggestions");

const welcomeMessage = "Hello! Welcome to our AI Construction Assistant. I can help you with construction costs, materials, project planning, renovation, and our construction services. How can I assist you today?";
const conversation = [];
const maxHistory = 12;

document.querySelector("#year").textContent = new Date().getFullYear();

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") !== "true";
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  primaryNav.classList.toggle("is-open", isOpen);
});

primaryNav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    primaryNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
  }
});

contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = contactForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  contactStatus.classList.remove("error");
  contactStatus.textContent = "Sending your note...";
  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(contactForm))),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "We couldn't send your note. Please try again.");
    contactForm.reset();
    contactStatus.textContent = "Thanks for getting in touch. Our team will be in touch within one business day.";
  } catch (error) {
    contactStatus.classList.add("error");
    contactStatus.textContent = error.message || "Something went wrong. Please try again or email us directly.";
  } finally {
    submitButton.disabled = false;
  }
});

function addMessage(role, text) {
  const message = document.createElement("div");
  message.className = `chat-message ${role}`;
  message.textContent = text;
  chatMessages.append(message);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function showWelcome() {
  chatMessages.replaceChildren();
  conversation.length = 0;
  addMessage("assistant", welcomeMessage);
  chatSuggestions.hidden = false;
}

function toggleChat(open) {
  chatPanel.hidden = !open;
  launcher.setAttribute("aria-expanded", String(open));
  if (open) chatInput.focus();
}

launcher.addEventListener("click", () => toggleChat(chatPanel.hidden));
document.querySelector(".chat-close").addEventListener("click", () => toggleChat(false));
document.querySelector(".chat-clear").addEventListener("click", showWelcome);
chatSuggestions.addEventListener("click", (event) => {
  const suggestion = event.target.closest("button");
  if (suggestion) sendMessage(suggestion.textContent);
});

chatInput.addEventListener("input", () => {
  chatInput.style.height = "auto";
  chatInput.style.height = `${Math.min(chatInput.scrollHeight, 92)}px`;
});
chatInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});
chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(chatInput.value);
});

async function sendMessage(rawMessage) {
  const message = rawMessage.trim();
  const sendButton = chatForm.querySelector("button");
  if (!message || sendButton.disabled) return;

  chatSuggestions.hidden = true;
  addMessage("user", message);
  conversation.push({ role: "user", content: message });
  if (conversation.length > maxHistory) conversation.splice(0, conversation.length - maxHistory);
  chatInput.value = "";
  chatInput.style.height = "auto";
  sendButton.disabled = true;

  const typing = document.createElement("div");
  typing.className = "chat-message assistant typing-indicator";
  typing.setAttribute("aria-label", "Assistant is typing");
  typing.innerHTML = "<span></span><span></span><span></span>";
  chatMessages.append(typing);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: conversation }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "The assistant is unavailable right now.");
    conversation.push({ role: "assistant", content: result.reply });
    addMessage("assistant", result.reply);
  } catch (error) {
    conversation.pop();
    addMessage("assistant", `${error.message || "Sorry, I couldn't connect just now."} You can also reach our team through the contact form.`);
  } finally {
    typing.remove();
    sendButton.disabled = false;
    chatInput.focus();
  }
}

showWelcome();
