# FYERS Read More (theme component)

Long first posts in **Indices** and **Commodities** show the intro (banner, title, one-liner, quick facts), then a faded peek of the next section (its heading and about one line), then a plain **Read more** text link. **Show less** folds it back.

## When it collapses (`read_more_mode`)
- **collapse_after_first_read** (default): the first visit shows the full post, and every later visit shows the short version with Read more. It's remembered in the browser, so it works for anonymous readers too. A logged-in member who has already read past the first post (on any device) also counts as done. The decision is made once per visit, so the post never collapses while someone is still reading it.
- `mark_read_when`: `first_visit` (default) counts the read as soon as the topic is opened once. `reached_end` counts it only after the reader scrolls to the end of the post.
- **always_collapse:** always the short version.

## How the cut is chosen
The post is cut just before its first section heading ("Objective" in the Nifty 50 post). So every index or commodity explainer built in the same format works without editing the post.
- **auto:** the cut level is the biggest heading used for at least 2 sections.
- **No headings:** the first `fallback_visible_blocks` blocks stay visible.
- **Short posts:** if fewer than `min_hidden_blocks` blocks would be hidden, the post is left as it is.

