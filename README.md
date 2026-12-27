# Encrypted portfolio with human verification

The existing GitHub Pages address and page routes are retained. The published
`docs/` directory contains a Cloudflare Turnstile gate, its runtime and one encrypted site
archive. Original pages, scripts, styles and images are inside that archive.
The optional game catalogue, cover art, illustrations and video previews
use separate encryption. The entrance prepares all enabled chapters together.
The gate artwork, shared interface code, particle models, reference media
and their credits are public files.

## Visiting the portfolio

Open [Lunar Vow United](https://bernie8026.github.io/lunarvow-united/).
Turnstile may verify the browser automatically or display a checkbox. After
verification a fresh site visit opens Home, including visits via an older plain
About address with an optional language. Opening About from the site still
works normally. A section link or an automatic session recheck keeps the
intended destination. Other chapter links stay intact, including
[the STEM workshop](https://bernie8026.github.io/lunarvow-united/stem.html#flight-lab).
Use the footer verification button to close the session across tabs.

On short screens or with enlarged text, the verification box can appear
above the introduction. If the check takes longer than usual, a reload
button appears in the space reserved for its status message. Tabbing to
the button brings its full label and focus ring above the bottom edge of
the screen. Press Enter or Space to restart the check. When you tab back
to the verification frame, the page scrolls just enough to reveal it
and leaves keyboard navigation inside the frame to the browser.

| Task | Controls |
| --- | --- |
| Find a page or heading | Choose Search, press `/`, or use `Ctrl+K` or `⌘K`. Filter by pages or the current page. Use the arrow keys and Enter to open a result. |
| Browse games in About | Open a cover to turn it over. Swipe the art or use Left and Right to browse the pictures. Use Page Up and Page Down to change titles. Escape closes the card and restores focus. |
| Inspect a photo | Choose the expand icon. Swipe or use Left and Right to browse. Select the grid beside the counter to see all images in the group. Press Escape there to return to the same crop. |
| Zoom and pan | Pinch or use `+` and `-` to zoom up to 4×. The arrows pan a magnified image. Press `0` to fit it again. |
| Compare colours | Drag the split in Photography, switch between the three presets, or use the slider with the keyboard. |
| Study a short film | Use the native playback controls, move a frame at a time, change speed from 0.25× to 2× or switch repeat on and off. |
| Inspect a Skills model | Drag to turn it or use the arrow keys. In the expanded view, pinch or use `+` and `-` to zoom. Use Shift with the arrows to pan, Page Up and Page Down to change models, or `0` to reset. |
| Review a STEM route | Edit the grid instructions, step through them, scrub the timeline or change playback speed. Use Undo and Redo to revisit recent edits. |

Escape closes the active viewer or search. The search works locally with
chapter links, headings and course titles. Exact section names in any of
the seven languages rank ahead of general keyword matches. For example,
searching for `Flight lab` on a Chinese page lists the workshop before
the STEM overview. On Photography, search for a
photo title to select the image in the gallery. On STEM, choose a part by
name to focus its description and highlight its marker. You can also select
a Skills model or a Projects filter by name. Search uses the available tabs
in the current language and checks that the selection is still available
before opening it. Queries stay out of URLs and browser storage. Keyboard
shortcuts leave text fields alone.

## Local source and access configuration

`public/` is the editable local source. `source/` contains the older reference
snapshot. Both directories are ignored and removed from the current GitHub tree;
keep local backups before moving to another computer. Historical public commits
remain public and are not protected by this deployment.

The build needs the private archive configuration at
`../lunarvow-private/cloudflare-access.json`. Keep the independent archive key
and owner recovery credential backed up privately. See the
[access service guide](cloudflare/README.md) for rollout and recovery.
Do not commit keys, invitation tokens, or plaintext backups.

## Build and preview

With Node.js installed, run:

```sh
node scripts/prepare-site.cjs
node scripts/serve-preview.cjs
```

Open `http://127.0.0.1:8766/lunarvow-united/`. HTTPS or localhost, JavaScript,
Web Crypto, service workers and gzip decompression are required. Opening a
published HTML file directly from disk does not open it. The local server
previews the gate only. Use the isolated browser suite below to exercise the
whole verification process without access to the live service.

The build validates the private access configuration before changing public
output. It prepares plaintext only in the ignored `.private/plain-site/`
directory, then replaces `docs/` with the verified encrypted deployment.
GitHub Pages remains **main /docs**.

Anyone who passes the human check can view and copy the portfolio. Turnstile
can complete automatically or ask for a checkbox. Visitors need no password,
account, registered device or passkey. The Worker must verify a fresh token
before returning the key for this portfolio. The original Lunar Vow site keeps
its independent password, passkeys, archive and IP policy.

To edit the public interface while preserving the encrypted publication,
edit `protection/` and run `node scripts/sync-verification-gate.cjs`. This updates
the HTML routes, service worker, session guard and the explicitly listed scripts,
styles and binary assets without the private key or source. Use `--check` to
detect stale copies. List new runtime files in the sync script and update the
service worker's routing rules and the full build's required assets as needed.
The [verification service](cloudflare/README.md)
is deployed independently. A UI release uses the existing service.

### Preparing the site once

After Turnstile succeeds, the entrance downloads and authenticates the
encrypted portfolio archive. Its service worker unpacks the contents and prepares the additional scripts,
styles, public references, eight particle models and enabled library assets
before handing the visitor to Home or their requested deep link. A cold visit
with the library enabled currently prepares about 40 MB of files, including
the archive. The displayed amount measures file bytes after HTTP decompression.
The verification screen has its own artwork and player. External links open only
when selected.

Both build paths use `scripts/preload-site.cjs` to embed a sorted list of relative
public paths, sizes and SHA-256 digests in the published worker. The source
template has an empty list. On a locked return, the entrance checks for a
worker update before displaying the challenge. Even workers that support
the same block transfer protocol can refer to different asset lists. An
unchanged worker continues immediately. If a new one is installing, the
entrance waits for its activation and reads its state. A failed check or
a check with no response for six seconds offers a retry before requesting
a challenge. This check leaves an already unlocked session alone.

The entrance decrypts the archive and sends the compressed bytes to its
active worker in acknowledged blocks of at most 48 KiB. The browser manages
one block at a time. If a binary message or its receipt goes missing for
1.8 seconds, the same window sends that block as base64 directly to the same
worker and supplies a fresh reply port. This is local browser messaging.
The fallback makes no HTTP requests.
An upload is bound to one client and ticket. Duplicate blocks never advance
the offset. An unanswered invitation can be repeated once before sending data.
The worker validates paths, file types and size limits while unpacking.
Older workers and browsers without worker-side gzip retain the previous
window-side decoder.

Up to six files load at once. If the entire queue receives no data for six
seconds, the worker cancels the batch and asks the original entrance window to
retry only unfinished files, up to four at a time. Failed files get the same
retry. The window streams public bytes or ciphertext over individual ports.
The worker still checks the length and SHA-256 digest of each file and
authenticates encrypted media with the session key before using it.
If the retry stalls for ten seconds or fails, the entrance offers a retry for
only the missing items and holds completed files for up to three minutes.
Coming back online while paused resumes that transfer automatically.
Cancelling the preparation, locking the portfolio or replacing the worker
discards the pending session. A newer worker uses a new list.

The transfer counter shows the current block during unpacking. The file count
then shows verified additional files. The percentage covers both
the archive and the additional files. It reaches
100% only after successful preparation. Chapters still initialise their own
controls and the browser decodes the currently visible frames and images.
Those requests use the worker's in-memory copies, including range reads from
videos. The worker skips the recognised automatic startup and chapter loading
screens, retaining content animations and the explicit replay control. Unknown
versions of the archived controller are left unchanged. Browsers may check for
a worker update independently. This mechanism does not provide offline login.

An opening failure shows a fixed stage code. P01 identifies a controller
change before download, P02 the download or envelope, P03 decryption, P04
the initial handoff, P05 block transfer, P06 archive unpacking, P07 resource
preparation, P08 navigation and P09 the legacy handoff. These labels contain
no exception text or private data.

### Optional game library

The About chapter keeps its full text lists for print, older publications and
failed loads. A catalogue must match both original lists before the cover grid
replaces them. The library interface mounts only in About. A dash means there is no verified
duration for that item. Durations in the private catalogue use minutes, with
`null` for missing data. No account lookup or external image request is needed.

Keep the independent 32-byte gallery key in the **private source** at
`assets/library-access.bin` when rebuilding an enabled archive. The worker
imports this entry as a non-exportable decrypt-only handle during unpacking.
The current transfer does not require cloning a CryptoKey. The entry is excluded
from the file map and replaced or dropped with the verified session.
Only ciphertext goes under `protection/assets/library/` and its `docs/` mirror.
Each file contains a four-byte `LVG1` marker, a unique 12-byte IV, AES-256-GCM
ciphertext and a 16-byte tag. The authenticated data is the UTF-8 relative path
beginning with `assets/library/`. Use a fresh random 24-hex-digit ID for each
changed WebP or silent MP4. The encrypted `catalog.bin` lists the IDs, localised
copy and known durations. Its optional `video` field points to a silent H.264
preview. If a related edition shares footage from another title, set `previewOf`
to that title's zero-based catalogue index to label the original source.

Hover, keyboard focus, the preview arrows or a horizontal swipe select a title.
One looping inline player follows the selected card into the detail view. It
pauses off screen, in hidden tabs and when site motion is paused. Reduced motion
starts with the illustration. The visitor can choose Play. An interrupted or
unsupported preview leaves the cover, details and artwork gallery available.
The worker authenticates the catalogue and its media before opening the site.
Retain a private copy of source art and metadata. Avoid committing plaintext,
source URLs that identify the collection, or key material.

### Private source layout

The homepage is authored in `public/index.html` and `public/assets/home*`.
The personal profile is in `public/about.html` and `public/assets/about-apple*`;
both pages share `public/assets/apple-shell.css` for page colours and footer type.
The archived pages share a numbered navigation bar and a narrow-screen menu.
After the page opens, the worker supplies the portfolio layout described below.
They use large typography, subject-specific motion, seven-language copy and
responsive light/dark layouts. The complete pages remain local and ship in
the encrypted archive. The public runtime enhances recognised structures after
the browser opens the archive. Each full build
also changes the worker revision so browser update checks can discard an old
in-memory publication and require fresh verification.

The archived navigation uses `public/assets/theme.css`,
`public/assets/navigation-glass.css` and `public/assets/language-glass.js`.
These files also provide the original language picker and motion settings.
The post-unlock layout keeps the original links, language buttons and theme
control, with a separate focus outline, icons and persistent link labels.

Language dragging uses both pointer coordinates and the current button rectangles,
so every option remains reachable when the expanded rail wraps into another row
or column. Geometry is refreshed during a drag as the rail expands. Selection
still commits on release; Escape and release outside the control cancel it.
The encrypted archive contains this correction. For older local source backups,
apply `scripts/patches/language-glass-2d.patch` from the directory containing
`assets/language-glass.js` before rebuilding. The private canonical source also
receives the same correction.

Run the isolated mouse/touch regression against a private or recovered script:

```sh
node scripts/verify-language-drag.cjs /path/to/assets/language-glass.js
```

The browser suite uses synthetic labels and covers wrapped rows, columns,
single-axis layouts, all seven direct selections and cancellation without login.
It requires Playwright and Chromium; set `PLAYWRIGHT_CHROMIUM_CHANNEL=chrome`
to use installed Chrome.

### Browsing the portfolio

The worker adds `protection/assets/portfolio-layout.js` and
`protection/assets/portfolio-layout.css` to the eleven top-level portfolio
pages after verification. The layout registers with the existing page
lifecycle. It uses the original text, images, videos, interactive controls
and internal router. The verification screen and nested archive have their
own independent layouts.

- Above 1000 CSS pixels, a narrow sidebar keeps links to all eleven pages
  and the game library in reach. Move a mouse or trackpad over the links,
  focus one with the keyboard or press the sidebar button to see labels
  without moving the article. The links scroll independently in short windows.
  At 1000 CSS pixels or narrower, including tablet split views, use the
  menu button in the top bar. Search, theme and language controls stay visible.
  Selecting a link, tapping outside, pressing Escape or changing the window
  width closes the menu. Touch menus also close after eight idle seconds.
  Keyboard navigation has no time limit.
  The footer directory expands on demand. The sitemap groups page and
  section links by subject.
- Eight chapters share 32 stable fragment links. Readers can scroll through
  the main sections of each chapter. The section bar highlights the current
  section without changing the address or creating history entries. It stays
  in view when there is enough vertical space. Activating a link such as
  `education.html#courses` jumps to its section. The game library, slideshow,
  three individual projects, two equipment specifications and flight lab
  each open in a dedicated view.
  Back and Forward restore the selected destination.
  In the same document the layout remembers the reading position for up
  to 32 recent history entries. Revisiting a project can have a different
  position each time. A reload clears this in-memory list.
  Use `about.html#my-story` to share the biography. A fresh visit to a bare
  About URL still opens the home page.
- The homepage pairs an introduction with the original interactive carousel,
  followed by photography, flight and web projects, education and work,
  the directory and contact. The project index shows each project's images,
  summary, notes, tools and credits. It retains search and category filters.
  The index and slideshow both link to the same three project details.
- The profile includes a preview of the game library when covers are
  available. Education and experience each read as a continuous chapter.
  Photography combines the gallery, comparison, notes and workflow. The
  equipment tour leads into lighting. The STEM chapter includes the
  hardware, activities and flight video.
  The flight workshop switches between the route and the editor on narrow
  screens while retaining the current programme. Hiding the workshop
  pauses a running flight. Videos pause when their view is hidden.
- Skills, Contact and the sitemap each have a dedicated layout. The original
  interactive skill models and local contact draft remain available.
  The profile prints with the semester and game lists on a second sheet.
  Printing the project index respects active filters, and printing a detail
  view selects the current project.

After editing the runtime, run `node scripts/sync-verification-gate.cjs`
to regenerate the publication and its resource manifest. Run
`node scripts/verify-ui-clarity.cjs` to include the synthetic
`scripts/verify-portfolio-layout.cjs` checks for reading positions, gallery
resizing, sidebar navigation, seven languages, filters, print, focus,
magnification, library fallback and the flight editor.

### Post-unlock interface improvements

The worker adds `portfolio-finder.js` and `portfolio-tools.css` to portfolio
pages. The finder reads navigation links, section shortcuts and visible headings.
It reuses the existing links so language choices, history and section
destinations survive a search. Visitors can look up welcome topics and menu
titles in any of the seven languages. Chapter numbers also work, including
`第六章`, `Chapter 06` and pasted labels such as `06 攝影作品`. Results keep
the current display language and only point to links already on the page.
The language menu follows the visual viewport when magnified. The two digits
on each STEM diagram marker stay together with wider letter spacing.
On phones, the search panel and chapter menu follow the visible area when
you zoom in. The menu wraps long chapter names and keeps the focused link
in view as you change the zoom. Tab into the page to close the menu.
When the page is magnified, Tab and Shift+Tab also keep the next control
in view beside the desktop sidebar or below the phone header. The page
keeps your chosen zoom level.
Each new search starts with the first result in view. When a page is
magnified, choosing a local result brings its tab, heading or photograph
into the visible area and keeps the zoom level. A heading deep in a long
section stays in view after the browser follows the section link.
The browser's Back and Forward controls can restore recent reading positions
during the same visit.

In the photo gallery, Tab moves focus without selecting a thumbnail. The
arrow keys, Home and End move both selection and focus from that thumbnail.
Pressing Enter or Space then keeps the chosen photo.
On a phone, pinch to magnify the page and pan across the photo or comparison.
Return to the original page size to swipe between photos or drag the divider.
The arrow buttons, presets and slider remain available at either size.

On Photography, Equipment and STEM, each history entry also retains its
selected photograph and comparison split, hardware selection, credits and
film settings where applicable. The most recent 12 visits per chapter stay
in the current document's memory. This adds no cookies or saved browser data.
Page transitions temporarily turn off scroll anchoring so the exit animation
does not change the recorded reading position.

`chapter-tools.js` loads only on the pages it enhances. Education can expand
or collapse courses and reveal a course found by search. Projects can clear
the current filters and keep the close button reachable in a long detail
view. When a phone page is magnified, the notes fit the visible screen.
Turning the phone keeps your relative reading position. Opening a project
again starts at its heading. Experience mirrors the site's motion
control near the background film.
On the local contact composer, editing a prepared draft hides its obsolete
preview until the visitor prepares a new one. The helper tracks that change
as a boolean and adds no network request or saved draft.
Some browsers restore form fields across the reloads used for verification.
When the existing recovery marker matches the contact page, the new document
resets its local form once. A normal refresh, tab switch or chapter change
does not trigger this reset. The guard never reads or stores field values.

`portfolio-viewer.js` adds a native dialog to supported image layouts on
Home, Experience, Education, Projects, Photography, Equipment and STEM.
It skips linked images and existing interactive product controls. The viewer
uses the visible group of images, restores focus on close and clears its
contents when the session is locked. In the image overview, use the arrows,
Home or End to focus an image and Enter to select it. Going back or selecting
the current image preserves magnification and position. The overview keeps
the focused thumbnail in view when you rotate the screen or resize the
window. Scrolling manually pauses this until you navigate by keyboard again.
On a phone, you can open an image after zooming the page. The viewer fits
the visible screen as you pan or rotate the phone. Its zoom buttons adjust
the image independently, so closing the viewer keeps your page zoom.
When the window changes size, the viewer keeps the same detail centred
where the image bounds permit. Turning back restores the original crop.
If you rotate mid-gesture, lift your fingers and start a new drag or pinch.
On closing the gallery, keyboard focus follows the selected photo.

The service worker recognises a specific version of `assets/navigation.js`.
For that version, it inserts new styles in cascade order before activation,
keeps loaded styles in place on route changes, reuses the registered
session guard, and uses the router's existing fade or slide
on WebKit and during live canvas transitions. When changing the private
router, carry these behaviours into its source and recheck Back, Forward
and direct links before retiring the adapter.

Chapter 04 (Skills) keeps its Endfield interface. Its heading sits directly
on the scene, without the shared heading background or label strip. The
worker extends the recognised original `assets/skills-lore-scene.js` only after
unlock. The existing dial frames eight particle models. Each model assembles
on entry and turns 360° every 24 seconds. A horizontal drag across three
quarters of the dial gives one turn. A cached or fast switch flows from the
current points into the next shape over 640 ms, even when interrupted. The propellers,
clock hands (12× display time) and other moving parts use local pivots.
Reduced motion keeps manual rotation and skips automatic movement. The
expanded viewer reuses the original canvas and the active model. On a phone
it follows the visible screen as you zoom or turn the phone. Pinching the
model changes its size independently of the page. Closing the viewer keeps
the page magnification and returns focus to the expand button.

In the Skills categories, Tab and Shift+Tab move between the choices and
keep the focused button in view. In forced colours the expand and close
symbols use the system text colour. Selected categories and model numbers
are underlined, with a separate double outline for keyboard focus.

Back and Forward recall the model selected on each of the last 12 Skills
visits in the same document. Paused models and reduced-motion views keep
their viewing angle, even if the model takes time to load. The viewer
stays closed on return. This state lives in memory and is cleared on reload.
On an in-page return, the router restores the chapter tab and the viewer
restores that history entry before the first model request. The renderer
uses the selected model from the prepared session.

The renderer pauses behind foreground overlays and releases resources on exit. While
paused or in reduced motion, continuous drags and zoom gestures update the
model once per display frame. A theme update during a drag or pinch leaves
the gesture active. Repeated resize events reuse the current
image until the dial geometry or display resolution changes. Restoring the
canvas context always redraws the scene.
Changes to unrelated page classes leave the current frame in place. The
controls group simultaneous selection and filter updates and keep
unchanged accessible names and live text intact. Switching between pending
models reuses the neutral frame unless the camera needs to reset.

The public artwork in `assets/skills-01.bin` through `skills-08.bin` contains
geometry, intensity and component IDs. Each gzip payload starts with LVP2,
a little-endian point count, then six byte planes for delta-coded XYZ, a
brightness plane and a component plane. Decoded XYZ coordinates must fit
signed 16-bit integers. The renderer stores those three coordinates and both
bytes in eight bytes per point, with a shared brightness table. The reader
allocates the packet when the first decompressed chunk arrives. It stops
reading as soon as the output exceeds 819,208 bytes and rejects shorter
packets at the end of the stream.

Only a complete, validated LVP2 model is displayed. Initial loading and
switches taking longer than 180 ms show neutral particles with a localised
loading message. The old procedural shapes never appear during a transfer
or on error. HTTP failures, invalid data and 45 seconds without transfer
progress show a retry button in the page or expanded view. Retry keeps the
other decoded models in memory.

Where the service worker supports gzip decompression, it expands all eight
models at the entrance, checks the packet length, signature and point count,
and retains the original compressed responses for older clients. The renderer
requests the expanded packets with `X-Particle-Packet: LVP2`. It still validates
the coordinates and components. A direct preview or an older worker can supply
the gzip stream instead. Older clients can also request the renderer alongside
the Skills stylesheet and retry that script on the same tab.

The renderer selects up to 102,400 points on desktop or 51,200 on phones.
Animation buffers start at the smallest quarter, half or full capacity that
fits the dial. They grow only when the dial needs more points and keep the
existing motion through a resize. The renderer allocates a copy of the
previous pose only for an animated transition between two loaded models.
The neutral particles and the decoded models use separate projection
loops and share a depth buffer and pixel pass. Depth calculations use the
original coordinates before rounding the stored pose to float32.

When visitors move quickly between models, unfinished reads for earlier
choices stop. A quick return can reuse a read already in progress.
Once the selected cloud is ready, the renderer waits 250 ms and preloads
the two adjacent visible models at low priority. Hover
and keyboard focus can start a preload after 100 ms. At most two speculative
reads run at once. Filtering releases unfinished reads for hidden
neighbours. Background preloads stop when offline, saving data, using a 3G
or slower connection, or when the page or scene is hidden. The selected
model keeps any view adjustments made during the wait.

Keep these files and `assets/skill-particles.js` identical under
`protection/` and `docs/` using `node scripts/sync-verification-gate.cjs`.
An unrecognised renderer keeps its own geometry. When rebuilding with a new
renderer, move these settings into its source, keep the `skills-fitted`
class on the console and remove the legacy adapter in both worker copies.
Keep every new rule scoped to the relevant pages. Run
`node scripts/verify-minimal.cjs` to compare the Skills component styles before
and after the new rules in light and dark modes on narrow and wide screens.
The UI clarity suite also runs this check.

The public HTML files in `docs/`, including `skills.html`, are copies of a
single human verification screen. Edit `protection/index.html` and regenerate all copies
together. Changes to that screen do not edit the encrypted Skills chapter.

`protection/assets/protected-ui.js` is a small, generic presentation module.
The worker injects it after the session guard only into decrypted HTML; the
published mirror is `docs/assets/protected-ui.js`. Its `assets/` URL remains
compatible with the portfolio router's asset validation. This module builds
the homepage introduction from the current page content, adjusts recognised
wording in project descriptions and supports older portfolio layouts.
The chapter layout takes precedence once mounted. Carousel controls,
project credits and reference captions keep their original content.

The helper contains generic styles and language-count corrections, not a copy
of the private profile, project content or images. It makes no authentication
requests and stores no private content. Unrecognised page structures, including
the nested archive, are left alone. The encrypted publication is unchanged by
this presentation update; these bounded transformations should be folded into
the canonical private source when that complete source is next available.

Runtime and DOM fixture tests cover the loading boundary, repeated mounts,
language changes and targeted corrections without production credentials.
Fixture layout checks do not substitute for a logged-in review of the current
encrypted publication.

All eleven pages and the access gate support Hong Kong Traditional Chinese,
English, Simplified Chinese, Japanese (`ja`), Korean (`ko`), Thai (`th`) and
Russian (`ru`). The four additional full dictionaries are editable in the local
`public/assets/locales/` folder. `prepare-locales.cjs` checks all 460 keys and
placeholders, then builds a single preloaded module before encryption. Each
page reapplies its translations during soft navigation. On phones the language
button opens the seven original language choices.

The experience page is in `public/experience.html` and
`public/assets/experience-neon.*`. Its blue Golden Arches scene uses the animated
McDonald's logo in `public/assets/experience/`, with a decoded poster fallback.
The unchanged logo silhouette comes from [McDonald's Hong Kong](https://www.mcdonalds.com.hk/images/logo.svg),
recoloured cyber blue with a six-second scan, displaced slices and optical echoes.
The video body and poster are preloaded before entry; muted playback pauses
outside the viewport, on the global motion control, or with reduced motion.
Private media supports byte ranges without entering persistent browser storage.
The underlying chapter retains its original motion controls, translated text
and accessibility labels.

The encrypted archive uses AES-256-GCM with a fresh IV on every build and a
random 256-bit archive key independent of the visitor. The Worker checks the
Turnstile token with Cloudflare Siteverify, including the hostname, action and
archive generation. It releases only the corresponding portfolio key.

The entrance reports verification, archive transfer, decryption, unpacking
and site preparation on one progress screen. It shows a percentage whenever
the total is known. The entrance leaves its own scroll position behind when
the requested document opens. The existing `assets/transition-loading.css`
continues to style manual replay and compatible older publications.

The STEM chapter links to `stem.html#flight-lab`. Visitors arrange movement
and turn instructions, preview the route and run or step through it on a grid.
The program runs entirely in the browser and does not connect to a physical
drone. The worker includes the editor, simulator and workshop styles only
in the STEM document, including when the router opens it from another page.
The editor supports 24 instructions and 48 undo steps. It shows available
space at an invalid row, the end point and the distance travelled. Recent
programmes are kept in memory for Back and Forward in the same document.
Returning during a movement or turn restores the last frame, the active
instruction and the playback speed. Choose Resume to continue from there
or Previous to return to the start of that instruction. A new visit starts
with the default example.

## Verification background video

The verification gate uses the supplied anthem MP4 as a full-screen, looping H.264/AAC
background, with a poster and a dark overlay to keep the verification panel readable.
The clip and posters live in `protection/assets/anfield-anthem.*` and are mirrored
in `docs/assets/`. The gate uses a 910 × 512 WebP rendition of the original
JPEG and falls back to the JPEG if necessary. The header, loading screen and tab
share one public SVG. On a returning visit the gate checks which artwork the current
service worker supports before requesting new paths.
The original upload is not included. `gate-background.js` owns only the public
media controls and has no access to credentials, keys or browser storage.

The poster stays visible while the check is prepared. Automatic playback
waits until the check has been ready for a second, so a quick visit can
skip downloading the film. Play and sound still work during that wait.
Automatic playback starts muted when the browser permits it. Sound requires
pressing the sound button. A normal pause retains the current frame. Leaving the tab or
page, starting verification or enabling reduced motion or data saving pauses
and mutes the film. The player stops an unfinished transfer and remembers
the playback position. A fully buffered film stays available. Returning
never restarts playback or restores sound automatically.

Reduced motion, data saving, forced colours and connections reported as 3G
or slower wait for an explicit play or sound action. If a connection slows
down during autoplay, the player pauses. An estimated speed change leaves
deliberate playback alone. Failed playback keeps verification available and
offers a retry and an independent YouTube link. The seven language choices
update both media buttons and playback status.

The isolated media bootstrap loads a new controller path so an older locked
service worker cannot run the controller before it supports the public media
routes. Its existing bounded retry loads the script after the new worker claims
the page. The worker passes through only the exact public media filenames,
including normal browser byte-range requests, without opening neighbouring
private assets. Rebuilds require all background assets before replacing output.

The first keyboard stop skips to verification. Arrow keys, Home and End move
focus among the language choices. Enter or Space selects a language. Both the
compact and flexible widgets have reserved space while they load. On short
landscape screens, the video controls can move below the verification panel
to make room for enlarged text. If rotation changes the widget size, focus
stays on verification only when it was already there. The panel and
progress display follow the device's colour scheme. While locked, the worker
allows 7.5 seconds to receive the complete public entry document. This limit
applies only to the HTML request. Challenge, archive and session timings are
unchanged. Missing or incomplete replies show a seven-language retry view
that keeps the requested page and fragment. A connection change can update
its status. Only an explicit reload retries the page, and no decrypted content
is cached.

If the provider returns a widget ID but the frame stays blank or unresponsive,
the status line offers a manual restart after 20 seconds. The original check
remains usable. Showing the action leaves focus and the check in place, and
does not send a request or change the verification lifetime. Choosing it starts
a fresh check on the same page and discards callbacks from the old widget.

If the service rate-limits an attempt, the screen shows the remaining wait
reported by the service. The button stays in place, and changing language
keeps the same deadline. The timer never submits a challenge. After the wait,
the visitor can request a fresh one. An absent or invalid delay adds no wait.

The progress display counts every received byte and refreshes at most once
per animation frame during a download. After verification the browser decodes
large base64 fields in 128 KiB slices and yields between slices or files on
slower devices. It checks the entire archive before sending any files to
the same service worker that was active when verification began. A worker
replacement during this step requires a fresh check.

On a return visit, the browser can reuse public assets and encrypted library
files under the host's HTTP cache rules. Their version query is derived from
the full digest checked at the entrance. The portfolio archive and the gate
scripts still bypass the HTTP cache. Decrypted media and private documents
are served with `Cache-Control: no-store`. They live only in worker memory.

## Browser behaviour and limits

After unlock, the site is served at its existing URLs from Service Worker
memory. The site does not persist the archive key or decrypted files in browser
storage. A verified visitor can still copy files or retain the key they received.
Changing the gate cannot revoke previously released keys or protect old public
copies. Use the footer control to clear the in-memory session and verify again.

The service worker clears its file map immediately on manual lock. Open
documents cover their content before returning to the gate. A one-use
message port acknowledges each navigation so a slow connection does not
trigger another reload. If the original 100 ms fallback has already started,
a busy tab stays covered and lets the worker navigate it. It can retry if
navigation fails or the worker disappears. A fixed query flag forces a full
document load when the destination has a fragment. The gate removes this
flag before showing the widget.

A frozen window cannot reply and its browser URL may still name an earlier
chapter. The worker remembers the current public chapter filename, supported
language and recognised section for up to 64 windows in memory. It drops the
mapping on lock, archive replacement or shutdown. No custom query, arbitrary
fragment, form content or browsing history is added to this mapping.

Installing a new version of the service worker can require a fresh human
check in open tabs. The replacement worker starts with empty memory. The
old worker never transfers verified content or keys to the new one.

While an unlocked page is visible, the session guard checks the worker every
15 seconds to mitigate ordinary idle eviction during reading. It stops these
checks when the page is hidden or leaves, and verifies again when it returns.
This does not guarantee that the browser will keep the worker alive. If its
memory is lost, the visitor must verify again. The site never
restores a key or replays a token. A failed internal navigation keeps the
requested page at its gate and shows a translated session-ended notice.
Only a short-lived reason, time and path marker is placed in session storage
for that notice. No token, key, decrypted content or full URL is stored.

## Verification and recovery

The **Protection checks** workflow runs the local route/recovery regression
checks, Turnstile integration and the shared backend tests on pushes and pull requests to
`main`. It uses Node.js 24 and pnpm 11.25.0 with the committed lockfile. These
tests generate temporary credentials and need no private source, archive key or
production service. Run the same checks locally with those tool versions.

```sh
pnpm --dir cloudflare install --frozen-lockfile
node scripts/sync-verification-gate.cjs --check
node --test scripts/test/*.test.cjs cloudflare/test/*.test.mjs
```

With Playwright and Chromium available, run the isolated browser suites.

```sh
node scripts/verify-human-check.cjs
node scripts/verify-gate-cinematic.cjs
node scripts/verify-ui-clarity.cjs
node scripts/verify-reference-media.cjs
node scripts/verify-about-hero.cjs
```

The first suite generates an encrypted site and tests actual Worker code in
Miniflare, browser decryption, deep links and navigation. It stubs the widget
and Siteverify. The second covers seven languages, thirteen viewport sizes,
enlarged text, keyboard focus during rotation and video controls. The
interface suite includes search, chapter tools, the homepage
and Skills. The media suite also covers the image viewer and the STEM
workshop. The final suite checks the About hero and its fallback layouts.
Set `CHROMIUM_PATH` to a system Chromium executable if needed.
No live credentials or production challenge completions are used in CI.

Recover a current encrypted publication into a **new local directory** with
the matching private archive configuration:

```sh
node scripts/prepare-protected-site.cjs --decrypt docs/protected-site.json --output ../recovered-portfolio
```

Recovery does not publish anything. Keep the recovered files outside this
repository. Changing verification methods cannot recover an archive if
its matching archive key and plaintext backup are both lost.
Current v2 recovery does not require a website password file. Only a legacy v1
archive needs its original password, supplied with `--password-file` or
`PORTFOLIO_PASSWORD_FILE`.

## Dedicated creative topics

Pages 06–08 add `photography.html`, `equipment.html` and `stem.html` to the shared
navigation, homepage directory, grouped footer and sitemap. Photography presents
composition, costume and prop studies using credited real cosplay photography.
Equipment retains the existing official Nikon/Godox images, verified specifications
and source links, with a real studio photograph and behind-the-scenes clip.
STEM presents Aerovate as a student concept alongside real Tello, classroom and
DIY hardware references and a genuine quadcopter hover clip. Original
Projects content and anchors remain available. Each page has seven-language copy,
its own visual layout and motion, with reduced-motion and pause support.
The sidebar compacts at short desktop heights and scrolls when needed.
Private portfolio content stays encrypted; public reference media and generic runtime
files are published alongside the verification gates.

Quick preview after unlocking: [06 Photography](https://bernie8026.github.io/lunarvow-united/photography.html?lang=zh-HK),
[07 Equipment](https://bernie8026.github.io/lunarvow-united/equipment.html?lang=zh-HK) and
[08 STEM Lab](https://bernie8026.github.io/lunarvow-united/stem.html?lang=zh-HK).

The public `protected-media.js` helper runs after verification. It restores
fragment destinations when an initial reload or late media layout would miss
them. Only three top-level chapters load the media layouts. Photography and
STEM use full chapter layouts. Equipment replaces only the recognised light-studio region.
Original nodes stay connected and hidden for existing controllers and are restored
on disposal. Shared navigation and the Nikon/Godox viewer remain in place. The
worker permits only exact public asset filenames; authentication, archive ciphertext
and private asset rules are unchanged. Fold this presentation layer into the
canonical private source when the complete current source is available.

After a destination is selected, the browser can prepare that chapter's
controllers alongside its styles. The router keeps control of script execution,
and each reference layout is attached only to its active chapter. Direct visits
to Photography, Equipment and STEM also hint their two reference files.
Hovering over links does not mount another chapter or its controls.

Failed transitions keep the current page available. A seven-language notice
offers the router's original retry action and can be dismissed with Escape
while focused. If a reference module or its stylesheet fails or stalls for
12 seconds, visitors can read the original page and retry that resource
without repeating the human check. The browser ignores a late response
from the discarded attempt. WebKit
loads route controllers through the router alone to keep retries functional
after a failed preload.

Public reference files are self-hosted in `protection/assets/references/` and mirrored
in `docs/assets/references/`. Each chapter includes author, source, licence and
adaptation credits. `sources.json` records the original metadata. The source and
licence links preserve those URLs, creator names and titles across languages.
Four small WebP previews use the originals' credits and licences. To regenerate
them after a source update, run `node scripts/build-reference-previews.cjs`
with FFmpeg and libwebp installed, then sync the verification gate. Neither
tool is needed to view the site. Photography cards and the two inline STEM
photos reuse a preview where its resolution fits the display. When the
browser reports an explicit data-saving preference and the page is at most
392 CSS pixels wide, those four images use the smaller file even on a
high-density screen. Widen the window or turn off data saving to restore
normal image selection. A slower connection alone keeps the usual image
quality. If either the original or its preview fails, the inline photo
tries the other size. If both fail, viewers can still read the translated
description clear of the diagram markers and the enlarge button.
Opening the viewer or printing can still request the original. While it
loads, the gallery and viewer can display an existing preview. If the transfer fails,
the viewer offers a localised retry control in place of the zoom controls.
Leaving Photography releases the card's automatic image sizing and sources.
This avoids keeping the old chapter in memory or requesting the full photo
just as the visitor moves to another page.
The notes describe resizing, encoding and poster frames in all seven languages.
Printing Photography, STEM or the lighting section keeps the author, source
and licence links visible even when the credits are collapsed on screen.
The URLs also appear as text for paper copies and PDF tools that omit links.
The print styles keep captions close to their images, include all four
hardware descriptions and leave out playback controls. If a browser takes
its snapshot before a deferred picture loads, the page can use an available
preview or the translated description. Let the original load before printing
for the highest resolution. Returning from print restores the reading position
if the same chapter and address are still active.
Wikimedia CC BY / CC BY-SA and Pexels materials are external references.
MP4 clips use H.264 and native byte-range playback. Loading is deferred until
the clip is in view or the visitor requests it. Automatic playback is muted
and respects reduced motion, data saving, visibility and foreground dialogs.
Browsers that report reduced data use or a connection of 3G or slower
show a poster until you start the film. Turning on data saving during
playback pauses the film. After you press Play again, changes to the
speed estimate on a slow connection leave the film running.
Pausing site animations also stops a running film. You can still examine
one frame at a time, change speed or repeat, or press Play without turning
the other animations back on. If you open search while a frame is loading,
the film finishes your last step when you return. If a download fails,
Try again repeats the last action. A frame step returns to that still
without playing the clip. A failed Play request starts playback again.
Keyboard focus moves from the hidden frame controls to Try again and
returns to the video when it loads.
Returning to a manually paused clip restores the selected frame without
starting playback. If the browser reports reduced motion, data saving or a
slow connection, the frame counter remembers the position. Playing the clip
or stepping a frame then decodes the requested footage from the session.

Run `node scripts/verify-reference-media.cjs` for real media decoding, controls,
cleanup, soft navigation, source boundaries and 84 responsive language/theme cases.
The suite uses synthetic unlocked fixtures based on documented current selectors;
it explicitly reports `actualEncryptedMarkupTested: false`. It does not sign in or
substitute for reviewing the current decrypted production pages. Set
`PLAYWRIGHT_CHROMIUM_CHANNEL=chrome` to use installed Chrome for local checks.

The About hero removes terminal punctuation from its two title spans after
locale rendering. The original translated spans and motion attributes stay in
place. The requested red Liverpool Liver bird replaces the header mark, About
identity image and favicon, with the portrait caption crediting Liverpool FC.
Its official source is https://stadion-edge.liverpoolfc.com/images/lfc.svg, as
used by the Liverpool FC homepage. Editable red SVG and provenance metadata live
in `protection/assets/liverpool-liver-bird-*` and their `docs/assets/` mirrors.
The helper embeds the same public SVG in a data URI so already-unlocked browsers
can display the emblem with their existing worker's asset boundary.

The verification template shares a single SVG across the header, loading
screen and favicon. A returning browser checks whether its installed worker
supports the artwork paths. A locked legacy worker can keep showing the JPEG
poster while it updates. An already open session continues to use its own
worker until the browser replaces it.
