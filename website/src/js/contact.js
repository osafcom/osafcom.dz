// Contact form: posts to the form's action (the store's lead inbox, or /contact.php on a PHP
// host). If that fails it opens the visitor's email app with the message already written.
export function initContact() {
  const form = document.querySelector("form[data-contact]");
  if (!form) return;
  const chips = [...form.querySelectorAll("[data-need]")];
  const status = form.querySelector("[data-status]");
  const send = form.querySelector("[data-send]");
  const sendHTML = send.innerHTML;

  chips.forEach((ch) => ch.addEventListener("click", () => {
    ch.setAttribute("aria-pressed", String(ch.getAttribute("aria-pressed") !== "true"));
  }));

  const say = (text) => { status.textContent = text; };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const fd = new FormData(form);
    if (fd.get("website")) return; // honeypot
    const needs = chips.filter((c) => c.getAttribute("aria-pressed") === "true").map((c) => c.dataset.need);
    const payload = {
      name: String(fd.get("name") || "").trim(),
      email: String(fd.get("email") || "").trim(),
      message: String(fd.get("message") || "").trim(),
      needs,
      lang: document.documentElement.lang,
    };
    send.disabled = true;
    send.textContent = send.dataset.sending;
    say("");
    let done = false;
    try {
      const res = await fetch(form.getAttribute("action"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      done = !!(res.ok && data && data.ok === true);
    } catch {
      done = false;
    }
    send.disabled = false;
    send.innerHTML = sendHTML;
    if (done) {
      say(status.dataset.ok);
      form.reset();
      chips.forEach((c) => c.setAttribute("aria-pressed", "false"));
      return;
    }
    const subject = form.dataset.subject + (needs.length ? " : " + needs.join(", ") : "");
    const body = `${payload.message}\n\n${payload.name}\n${payload.email}`;
    say(status.dataset.mailto);
    window.location.href = `mailto:contact@osafcom.dz?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}
