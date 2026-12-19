
# Berget Museum — Post-it Mode integration

This is the **complete original static Berget Museum site**, including all images,
family data and exhibits, with Post-it Mode added to its existing navigation.
The museum has no build step, so it can be deployed unchanged as a static site.

## What changed

- `index.html`: Adds a **small yellow Post-it Mode** toggle at the **bottom** of
  the desktop **More** dropdown and of the mobile navigation. It does not appear
  in the normal header or float over the exhibits when the mode is off.
- `index.html`: Marks major exhibit sections (and Wall cards) as note anchors.
- `postit-mode.js` (new): Sticky note creation, editing, deletion, dragging,
  Memory/Question/Detail categories, local browser saving, and JSON import/export.
- Existing museum content, navigation, style, media, and data files are retained.

## How to use

1. Open the site, choose **More ▾** (desktop) or the hamburger menu (mobile).
2. At the very bottom, choose the small yellow **Post-it Mode** button.
3. Click or tap an exhibit or photograph to write a note. **Save note**.
4. Drag the top of any note to reposition it; click the note or **Edit note** to
   update or delete it. Notes are kept per museum view (including separate stories).
5. To exit, open the menu and choose **Exit Post-it Mode**. Pressing Escape exits
   the mode, too. The site returns to its original appearance.
6. When the mode is on, the menu also shows **Export notes** and **Import notes**.
   JSON export is a backup or a way to move notes between devices manually.

## Important privacy/storage limitation

Notes are saved **locally in this browser/device** using localStorage. They are
not automatically visible to other family members, uploaded to GitHub, or
published to the museum. Clearing browser site data can erase them: export a
backup if you want to preserve the notes. Shared family collaboration would
require database/authentication and a moderation/publication workflow.

## Deploy on Netlify

- **Manual deployment:** Extract ZIP, drag the **folder contents** (the directory
  containing `index.html`) into the Netlify site's deploy interface.
- **Git-based deployment:** Commit the modified `index.html` and new
  `postit-mode.js` to the GitHub repository (and let the connected Netlify
  deployment update automatically, if configured).

This ZIP does **not** directly publish to the existing live site. The original
uploaded GitHub ZIP is unchanged. The changed files are safe to merge or revert.
