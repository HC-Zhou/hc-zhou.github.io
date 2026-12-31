export function initHeader(updateBackground?: () => void) {
  const root = document.documentElement;
  const header = document.querySelector<HTMLElement>(".topbar")!;
  const toggle = document.querySelector<HTMLButtonElement>(".theme")!;
  initMenu(header.querySelector<HTMLDetailsElement>(".site-menu")!);

  const updateBar = () => header.classList.toggle("scrolled", window.scrollY > 8);
  updateBar();
  window.addEventListener("scroll", updateBar, { passive: true });

  toggle.hidden = false;
  toggle.setAttribute("aria-pressed", String(root.dataset.theme === "light"));
  toggle.addEventListener("click", () => {
    const light = root.dataset.theme !== "light";
    root.dataset.theme = light ? "light" : "dark";
    if (updateBackground) {
      updateBackground();
    } else {
      const color = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
      color.content = getComputedStyle(root).getPropertyValue("--paper").trim();
    }
    toggle.setAttribute("aria-pressed", String(light));
    try { localStorage.setItem("hc-theme", root.dataset.theme); } catch {}
  });
}

function initMenu(menu: HTMLDetailsElement) {
  const trigger = menu.querySelector("summary")!;
  const links = [...menu.querySelectorAll("a")];
  let timer: number;
  let preview = false;

  function close() {
    clearTimeout(timer);
    preview = false;
    menu.open = false;
  }

  menu.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer);
    if (!menu.open) timer = window.setTimeout(() => {
      preview = true;
      menu.open = true;
    }, 220);
  });
  menu.addEventListener("pointerleave", event => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer);
    if (preview) timer = window.setTimeout(() => {
      if (!menu.querySelector("a:focus")) close();
    }, 360);
  });
  trigger.addEventListener("click", event => {
    clearTimeout(timer);
    // A click after hovering keeps the preview open for selection.
    if (preview) event.preventDefault();
    preview = false;
  });
  for (const type of ["pointerdown", "focusin"]) {
    document.addEventListener(type, event => {
      if (!menu.contains(event.target as Node)) close();
    });
  }
  window.addEventListener("pagehide", close);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      close();
      trigger.focus();
    }
  });
  menu.addEventListener("keydown", event => {
    const index = links.findIndex(link => link === event.target);
    let next: number;
    switch (event.key) {
      case "ArrowDown": next = (index + 1) % links.length; break;
      case "ArrowUp": next = index <= 0 ? links.length - 1 : index - 1; break;
      case "Home": next = 0; break;
      case "End": next = links.length - 1; break;
      default: return;
    }
    event.preventDefault();
    clearTimeout(timer);
    preview = false;
    menu.open = true;
    links[next].focus();
  });
}
