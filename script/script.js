// Mobile menu: slides in from the right and slides back out.
// Uses the native <dialog> element (focus trap, Escape, inert background for free).
(() => {
  const sheet = document.getElementById("sheet");
  if (!sheet) return;
  const panel = sheet.querySelector(".sheet__panel");
  const openBtn = document.getElementById("menu-open");
  const root = document.documentElement;
  const desktop = window.matchMedia("(min-width: 48rem)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let closing = false;
  let fallback = null;

  function finishClose() {
    clearTimeout(fallback);
    panel.removeEventListener("transitionend", onSlideEnd);
    closing = false;
    if (sheet.open) sheet.close();
  }

  // Only the panel's own slide counts, not hover transitions of the links inside it
  function onSlideEnd(e) {
    if (e.target === panel && e.propertyName === "transform") finishClose();
  }

  function openSheet() {
    if (closing) {
      // Re-opened while sliding out: just slide back in, don't close afterwards
      clearTimeout(fallback);
      panel.removeEventListener("transitionend", onSlideEnd);
      closing = false;
      sheet.classList.add("is-open");
      openBtn.setAttribute("aria-expanded", "true");
      return;
    }
    if (sheet.open) return;

    sheet.showModal();
    sheet.scrollTo(0, 0); // focusing the off-screen close button can scroll the dialog sideways
    root.classList.add("sheet-open");
    openBtn.setAttribute("aria-expanded", "true");
    void panel.offsetWidth; // commit the off-screen start position so it really slides
    sheet.classList.add("is-open");
  }

  function closeSheet() {
    if (!sheet.open || closing) return;
    closing = true;
    sheet.classList.remove("is-open");
    openBtn.setAttribute("aria-expanded", "false");

    if (reduceMotion.matches) {
      finishClose();
      return;
    }
    panel.addEventListener("transitionend", onSlideEnd);
    fallback = setTimeout(finishClose, 450); // safety net if transitionend never fires
  }

  // Page scroll stays locked until the dialog has fully closed
  sheet.addEventListener("close", () => {
    root.classList.remove("sheet-open");
    sheet.classList.remove("is-open");
    openBtn.setAttribute("aria-expanded", "false");
  });

  openBtn.addEventListener("click", openSheet);

  // Overlay and X button
  sheet.querySelectorAll("[data-close]").forEach((el) =>
    el.addEventListener("click", closeSheet)
  );

  // Close after tapping a link
  sheet.querySelectorAll(".sheet__link").forEach((a) =>
    a.addEventListener("click", closeSheet)
  );

  // Escape: use our slide-out instead of the instant native close
  sheet.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeSheet();
  });

  // Resized up to desktop while open: close right away
  desktop.addEventListener("change", (e) => {
    if (e.matches && sheet.open) finishClose();
  });
})();

// "Read more / Read less" in the About section (replaces AboutUsText's useState)
(() => {
  const wrap = document.getElementById("about-text");
  const btn = document.getElementById("about-toggle");
  const label = document.getElementById("about-toggle-label");
  if (!wrap) return;
  const clip = wrap.querySelector(".about-text__clip");

  btn.addEventListener("click", () => {
    const open = wrap.classList.toggle("is-open");
    btn.setAttribute("aria-expanded", String(open));
    label.textContent = open ? "Прочети по-малко" : "Прочети повече";
    clip.inert = !open;
  });
})();

// Gallery lightbox: replaces GallerySection's useState/useEffect + shadcn <Dialog>.
// Photos are read from the grid, so adding a <button class="gallery__item"> is all it takes.
(() => {
  const items = [...document.querySelectorAll(".gallery__item")];
  const dialog = document.getElementById("lightbox");
  const stage = document.getElementById("lightbox-stage");
  const img = document.getElementById("lightbox-img");
  const count = document.getElementById("lightbox-count");
  const title = document.getElementById("lightbox-title");
  if (!dialog) return;
  const root = document.documentElement;
  const total = items.length;
  let active = null;

  const photos = items.map((el) => {
    const i = el.querySelector("img");
    return { src: i.getAttribute("src"), alt: i.alt };
  });

  function show(i) {
    active = (i + total) % total;
    const p = photos[active];
    img.src = p.src;
    img.alt = p.alt;
    title.textContent = p.alt;
    count.textContent = `${active + 1} / ${total}`;
  }

  function open(i) {
    show(i);
    dialog.showModal();
    root.classList.add("sheet-open"); // locks page scroll
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener("close", () => {
    active = null;
    root.classList.remove("sheet-open");
  });

  items.forEach((el, i) => el.addEventListener("click", () => open(i)));

  document.getElementById("lightbox-prev").addEventListener("click", () => show(active - 1));
  document.getElementById("lightbox-next").addEventListener("click", () => show(active + 1));
  document.getElementById("lightbox-close").addEventListener("click", close);

  // Click on the dark area (not the photo, not a button) closes it
  stage.addEventListener("click", (e) => {
    if (!e.target.closest(".lightbox__frame, button")) close();
  });

  // Arrow keys (Escape is handled natively by <dialog>)
  window.addEventListener("keydown", (e) => {
    if (!dialog.open) return;
    if (e.key === "ArrowLeft") show(active - 1);
    if (e.key === "ArrowRight") show(active + 1);
  });
})();

// Contact form: replaces ContactForm's useState status.
// Set ENDPOINT to wherever the email is actually sent (e.g. a serverless function using Resend).
(() => {
  const ENDPOINT = "/api/contact";

  const form = document.getElementById("contact-form");
  if (!form) return;
  const submit = form.querySelector(".contact-form__submit");
  const errorBox = form.querySelector(".contact-form__alert--error");
  const successBox = form.querySelector(".contact-form__alert--success");

  function setStatus(status) {
    form.dataset.status = status; // idle | loading | success | error
    submit.disabled = status === "loading";
    errorBox.hidden = status !== "error";
    successBox.hidden = status !== "success";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (form.dataset.status === "loading") return;
    setStatus("loading");

    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      form.reset();
      setStatus("success");
    } catch (err) {
      console.error(err);
      setStatus("error");
    }
  });
})();

// Footer: current year + mobile call bar that slides in after scrolling 300px
// (replaces useScrolledPast and the useState year).
(() => {
  const OFFSET = 300;
  const bar = document.getElementById("call-bar");
  if (!bar) return;

  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  function update() {
    const past = window.scrollY > OFFSET;
    bar.classList.toggle("is-visible", past);
    bar.setAttribute("aria-hidden", String(!past));
    bar.inert = !past;
  }

  update();
  window.addEventListener("scroll", update, { passive: true });
})();

// FAQ accordion: one item open at a time (replaces FaqSection's openIndex state).
(() => {
  const items = [...document.querySelectorAll(".faq__item")];

  function setOpen(item, open) {
    item.dataset.state = open ? "open" : "closed";
    item.querySelector(".faq__trigger").setAttribute("aria-expanded", String(open));
    item.querySelector(".faq__clip").inert = !open; // closed answers can't be tabbed into
  }

  items.forEach((item) => {
    // Whole card is clickable, like the original (cursor-pointer on the wrapper)
    item.addEventListener("click", (e) => {
      if (e.target.closest(".faq__panel")) return; // clicks inside the answer do nothing
      const willOpen = item.dataset.state !== "open";
      items.forEach((other) => setOpen(other, other === item && willOpen));
    });
  });
})();

// Service pages: FAQ accordion (items open and close independently)
(() => {
  document.querySelectorAll(".sfaq__item").forEach((item) => {
    const trigger = item.querySelector(".sfaq__trigger");
    const clip = item.querySelector(".sfaq__clip");

    trigger.addEventListener("click", () => {
      const open = item.dataset.state !== "open";
      item.dataset.state = open ? "open" : "closed";
      trigger.setAttribute("aria-expanded", String(open));
      clip.inert = !open; // closed answers can't be tabbed into
    });
  });
})();