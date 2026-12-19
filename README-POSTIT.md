# Berget Museum — POST-IT Mode + Send to Museum

This is the **real Berget Museum source**, with the original exhibits/images/data intact. The addition is a small gold **POST-IT Mode** control at the bottom of the existing **More** dropdown and mobile menu.

## Family-member experience

1. Open the museum and select **More → POST-IT Mode** (or the mobile menu).
2. Click a photograph or exhibit.
3. Choose **Write a note** or **Record a story**. Recording works on HTTPS sites with microphone permission. Voice memos may also be uploaded.
4. Add a name (required when sending) and optionally an email address.
5. Choose **Send to Eric**. The UI displays an uploading state, then **Submitted for review** only after an HTTP success response from the host.
6. If sending fails, the draft and any audio recording remain in the browser to retry. **Save for later** deliberately keeps a local draft.

**Important:** Until the updated site is deployed on Netlify **and Netlify form detection is enabled**, only local drafts work. No submission is automatically delivered from a downloaded/offline HTML preview.

### Voice recording limit

- Browser recorder automatically stops after **3 minutes**.
- For uploading to the curator, the audio file must be **under 7 MB** to allow for other form fields within Netlify Forms' **8 MB total request limit**. Larger files can be saved locally but will require a shorter re-recording to be submitted online.

## Where all family contributions go

We use **Netlify Forms**, the site host's built-in form submission inbox. No login, email program, or file transfer is necessary for relatives.

In the Netlify owner dashboard:

1. Open the **Berget Museum** site.
2. Go to **Forms → Form detection** and ensure **Enable form detection** is active. Enable it **before deploying** the new site (or redeploy after enabling).
3. Deploy the revised `index.html` and `postit-mode.js` files using GitHub or a full site manual deployment.
4. In **Forms**, open the new form **`berget-contributions`**. This is the private central inbox for text and audio submissions. Voice files are linked with each received submission.
5. Go to **Forms → Submission notifications** and add an **email notification** for `berget-contributions`. Netlify may require a team-member recipient or recipient email confirmation.
6. **Test with one note and a short voice story from another device**. Confirm both appear under Forms, with their correct image and sender information, and verify you receive a notification. Also check the spam view if a test is missing.

**The public museum does not automatically publish submissions.** The Netlify dashboard is the authenticated central review inbox; the in-museum **Review drafts** dialog still manages only drafts and imported contributions on the current device. Its approval/archiving actions affect only local state and **do not** approve or publish submissions in the Netlify inbox. A shared, in-site curator dashboard would require authenticated API integration, which is **not** supplied by this static-only implementation.

## Code changed

- **`index.html`**: tiny POST-IT Mode control in desktop and mobile menus; hidden, real HTML form Netlify registers on deploy; exhibit anchors and original museum retained.
- **`postit-mode.js`**: written/audio contribution editor, 3-minute recorder, local draft backup, private Netlify Forms POST, failure/retry state and confirmation; local draft review and portable backup import/export.
- **`img/notebook-binding.webp`**, **`img/notebook-paper.webp`**, and **`img/notebook-postit.webp`**: generated visual assets used by the live modal for the brass spiral, paper grain, and folded sticky note.
- **`README-POSTIT.md`**: this deployment guide.

## Deployment

- To update GitHub: upload only the revised `index.html`, `postit-mode.js`, and optionally the README to the repository root and commit to the production branch. If Git-connected Netlify deploys automatically, it will build the new version.
- To update manually in Netlify: deploy the **full-site ZIP extracted as a directory** (including the original `img/` and `data/` folders). Uploading only the changed files through Netlify's manual uploader would remove original assets from that deploy.
- Keep a copy of the previous version for rollback.

### Privacy and delivery notes

- Submissions contain the name, optional email, written content or voice file, and the associated exhibit/page/image details. This is family information; restrict access to the Netlify site owner's team, and ask contributors before publishing publicly.
- Local backup uses browser `localStorage` and `IndexedDB`. It is not a shared database or archival backup.
- Successful HTTP submission means the site endpoint accepted the request, but the owner still needs to **verify form registration, a real test submission, and email notifications on Netlify**. Spam filtering may need review.
- Netlify limits file-upload requests to 8 MB and a 30-second upload timeout. Be conscious of usage and billing.

Reference: https://docs.netlify.com/manage/forms/setup/ , https://docs.netlify.com/manage/forms/submissions/ , https://docs.netlify.com/manage/forms/notifications/
