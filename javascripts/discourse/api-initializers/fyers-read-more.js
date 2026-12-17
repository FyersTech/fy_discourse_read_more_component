import { apiInitializer } from "discourse/lib/api";
import { i18n } from "discourse-i18n";
import { settings } from "virtual:theme";
import {
  addReadMore,
  hasReadBefore,
  markRead,
  markReadAtEnd,
} from "../lib/read-more";

// One decision per topic visit. Discourse re-renders posts while you scroll
// (far-off posts are removed and drawn again), and every re-render runs the
// decorator again. Without this, a first-time reader who reaches the end and
// scrolls back would see the post collapse in the middle of the visit.
const visitDecision = new Map(); // topicId -> "full" | "short"

function topicIdFromUrl(url) {
  const match = /\/t\/(?:[^/]+\/)?(\d+)/.exec(url || "");
  return match ? Number(match[1]) : null;
}

function parseIds(value) {
  return (value || "")
    .split("|")
    .map((id) => parseInt(id, 10))
    .filter(Boolean);
}

function categoryMatches(topic) {
  const category = topic?.category;
  const ids = parseIds(settings.categories);

  if (ids.length) {
    // Include subcategories: match the category or its parent.
    return [topic?.category_id, category?.parent_category_id].some((id) =>
      ids.includes(id)
    );
  }

  const names = (settings.fallback_category_names || "")
    .split("|")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
  const own = (category?.name || "").trim().toLowerCase();
  const parent = (category?.parentCategory?.name || "").trim().toLowerCase();
  return names.includes(own) || (parent && names.includes(parent));
}

export default apiInitializer((api) => {
  // Leaving the topic ends the visit: the next visit decides again.
  api.onPageChange((url) => {
    const current = topicIdFromUrl(url);
    for (const id of visitDecision.keys()) {
      if (id !== current) {
        visitDecision.delete(id);
      }
    }
  });

  api.decorateCookedElement(
    (cooked, helper) => {
      const post = helper?.getModel?.();
      if (!post) {
        return;
      }
      if (settings.first_post_only && post.post_number !== 1) {
        return;
      }
      if (!categoryMatches(post.topic)) {
        return;
      }

      const topic = post.topic;
      if (settings.read_more_mode === "collapse_after_first_read" && topic?.id) {
        let decision = visitDecision.get(topic.id);
        if (!decision) {
          decision = hasReadBefore(document, topic.id, topic.last_read_post_number)
            ? "short"
            : "full";
          visitDecision.set(topic.id, decision);
        }

        if (decision === "full") {
          // First read: show everything and remember it for next time.
          if (settings.mark_read_when === "reached_end") {
            markReadAtEnd(cooked, topic.id);
          } else {
            markRead(document, topic.id);
          }
          return;
        }
      }

      const applied = addReadMore(cooked, {
        level: settings.cut_before_heading,
        fallbackVisible: settings.fallback_visible_blocks,
        minHidden: settings.min_hidden_blocks,
        showLess: settings.show_less_button,
        labels: {
          more: i18n(themePrefix("fyers_read_more.read_more")),
          less: i18n(themePrefix("fyers_read_more.show_less")),
        },
      });

      if (applied && /^\d+(\.\d+)?(em|rem|px)$/.test(settings.peek_height || "")) {
        cooked.style.setProperty("--fyers-read-more-peek", settings.peek_height);
      }
    },
    // Live posts only: the composer preview keeps the full text for editing.
    { id: "fyers-read-more", onlyStream: true }
  );
});
