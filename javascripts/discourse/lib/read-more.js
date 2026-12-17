// Pure DOM transform, no Discourse imports, so it can be tested on its own.
//
// Keeps the intro of a cooked post visible (banner, title, one-liner, quick
// facts), shows a short faded peek of the next section, then a "Read more"
// text link. The cut goes just before the first section heading.

const LEVELS = ["h2", "h3", "h4"];

function isTag(el, tag) {
  return el.nodeType === 1 && el.tagName.toLowerCase() === tag;
}

function blocks(cooked) {
  return [...cooked.children];
}

export function findCut(cooked, level = "auto", fallbackVisible = 4) {
  const children = blocks(cooked);
  let tag = LEVELS.includes(level) ? level : null;

  if (!tag) {
    // auto: biggest heading level used for at least two sections.
    tag = LEVELS.find(
      (t) => children.filter((el) => isTag(el, t)).length >= 2
    );
  }

  if (tag) {
    // First heading of that level that has something visible above it.
    const index = children.findIndex((el, i) => i > 0 && isTag(el, tag));
    if (index > 0) {
      return index;
    }
  }

  return children.length > fallbackVisible ? fallbackVisible : -1;
}

export function addReadMore(cooked, options = {}) {
  const {
    level = "auto",
    fallbackVisible = 4,
    minHidden = 3,
    showLess = true,
    labels = { more: "Read more", less: "Show less" },
  } = options;

  if (!cooked || cooked.dataset.fyersReadMore === "true") {
    return false;
  }

  const children = blocks(cooked);
  const cut = findCut(cooked, level, fallbackVisible);
  if (cut < 1 || children.length - cut < minHidden) {
    return false;
  }

  const doc = cooked.ownerDocument;
  const rest = doc.createElement("div");
  rest.className = "fyers-read-more__rest";
  rest.id = `fyers-read-more-${Math.random().toString(36).slice(2, 9)}`;
  children.slice(cut).forEach((el) => rest.appendChild(el));

  // Plain text links, not boxed buttons. Still <button> under the hood so
  // keyboard and screen readers treat them as actions.
  const makeLink = (cls, label) => {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = `fyers-read-more__link ${cls}`;
    b.setAttribute("aria-controls", rest.id);
    b.textContent = label;
    return b;
  };

  const more = makeLink("fyers-read-more__more", labels.more);
  const less = showLess ? makeLink("fyers-read-more__less", labels.less) : null;
  const wrap = doc.createElement("div");
  wrap.className = "fyers-read-more";

  const setOpen = (open) => {
    wrap.classList.toggle("is-collapsed", !open);
    more.hidden = open;
    more.setAttribute("aria-expanded", String(open));
    if (less) {
      less.hidden = !open;
      less.setAttribute("aria-expanded", String(open));
    }
  };

  more.addEventListener("click", () => setOpen(true));
  less?.addEventListener("click", () => {
    setOpen(false);
    more.scrollIntoView({ block: "nearest" });
    more.focus({ preventScroll: true });
  });
  // Tabbing onto a link inside the faded part opens it, so focus never
  // lands on something the reader cannot see.
  rest.addEventListener("focusin", () => {
    if (wrap.classList.contains("is-collapsed")) {
      setOpen(true);
    }
  });

  wrap.append(rest, more);
  if (less) {
    wrap.append(less);
  }
  cooked.appendChild(wrap);
  setOpen(false);

  // A link to an anchor in the hidden part opens it.
  const hash = doc.defaultView?.location?.hash?.slice(1);
  if (hash) {
    let id = hash;
    try {
      id = decodeURIComponent(hash);
    } catch {}
    const target = [...rest.querySelectorAll("[id], a[name]")].some(
      (el) => el.id === id || el.getAttribute("name") === id
    );
    if (target) {
      setOpen(true);
    }
  }

  cooked.dataset.fyersReadMore = "true";
  return true;
}

// ---- "Collapse after first read" -----------------------------------------
// First visit: the post is shown in full. When the reader reaches its end,
// the topic is remembered in this browser. Later visits show the short
// version with "Read more".

const STORAGE_PREFIX = "fyers-read-more-seen:";

function storage(doc) {
  try {
    return doc.defaultView.localStorage;
  } catch {
    return null;
  }
}

// lastReadPostNumber: Discourse's own record for logged-in users. Having read
// past the first post (on any device) also counts as a finished first read.
export function hasReadBefore(doc, topicId, lastReadPostNumber) {
  if ((lastReadPostNumber || 0) > 1) {
    return true;
  }
  return storage(doc)?.getItem(STORAGE_PREFIX + topicId) === "1";
}

export function markReadAtEnd(cooked, topicId) {
  const doc = cooked.ownerDocument;
  const win = doc.defaultView;
  if (!win?.IntersectionObserver || cooked.dataset.fyersReadWatch === "true") {
    return;
  }
  cooked.dataset.fyersReadWatch = "true";

  const end = doc.createElement("span");
  end.className = "fyers-read-more__end";
  end.setAttribute("aria-hidden", "true");
  cooked.appendChild(end);

  const observer = new win.IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      try {
        storage(doc)?.setItem(STORAGE_PREFIX + topicId, "1");
      } catch {}
      observer.disconnect();
    }
  });
  observer.observe(end);
}

export function markRead(doc, topicId) {
  try {
    storage(doc)?.setItem(STORAGE_PREFIX + topicId, "1");
  } catch {}
}
