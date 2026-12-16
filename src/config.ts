/** Filled in during the deploy step, once the GitHub repo exists. Empty hides the link. */
export const REPO_URL = 'https://github.com/rawin-icarus/isee-odyssey-planner'
/** TODO(user): confirm the channel URL. */
export const CHANNEL_URL = 'https://www.youtube.com/@ihsr-q5r'
export const ENEMY_ICONS_URL = 'https://honkai-star-rail.fandom.com/'
export const SOURCE_URL = 'https://www.hoyolab.com/article/47788144'
/**
 * Cloudflare Turnstile site key (public). Paste the real one from the dashboard after creating the widget.
 * Empty in production hides the "Send feedback" link. Dev and tests use Cloudflare's always-pass test key.
 */
export const TURNSTILE_SITE_KEY = import.meta.env.DEV ? '1x00000000000000000000AA' : '0x4AAAAAAGyKVQ8I1-k8tVXm'
