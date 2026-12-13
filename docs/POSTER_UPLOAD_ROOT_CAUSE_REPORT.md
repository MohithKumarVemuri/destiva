# DESTIVA — Poster Upload & Publishing Root Cause Report (Sprint 5.0.4)

**Status:** **Fixed in branch** (verified via automated unit/integration tests; ready for live Vercel Preview browser re-test)

---

## 1. Exact Reproduction on Live Production (`https://destiva.vercel.app/`)

- **Action Taken:** Signed in as `mohithkumarvemuri@gmail.com`, opened `/organiser/events/new`, uploaded a valid `1×1` PNG (`test-poster.png`) via `<input type="file">`.
- **Storage Response Observed:** `POST /api/uploads/poster` succeeded (`201 Created`), storing `6fcc2ed5-b370-43d2-9a75-7dae52b05787.png` in Supabase Storage bucket `posters` (`stored_objects` increased cleanly) and returning:  
  `https://ndzsxpmvtmpnzktajkys.supabase.co/storage/v1/object/public/posters/6fcc2ed5-b370-43d2-9a75-7dae52b05787.png`
- **Client Preview Observed:** `<img alt="Experience poster preview">` rendered the Supabase public URL cleanly.
- **Root Failure Cause on Submit:**  
  1. `master`'s `eventWriteSchema` (`src/server/modules/organiser/service.ts`) strictly required `posterUrl` to start with `/api/uploads/posters/` or `/demo-posters/`, rejecting every Supabase Storage `https://*.supabase.co/storage/v1/object/public/posters/...` URL with **`400`: `"Poster must be uploaded or chosen from valid assets."`**.
  2. Secondary UX / Race Bugs in `src/components/organiser/event-form.tsx`:
     - Save/Submit/Publish buttons checked `disabled={saving}` only — NOT `disabled={saving || uploadingPoster}`, allowing premature submission during an active upload.
     - No pre-upload client-side MIME (`image/jpeg`, `image/png`, `image/webp`) or size (`<= 4 MB`) guard before firing `POST /api/uploads/poster`.
     - File input did not clear `e.target.value = ""`, preventing re-selecting the same filename after an error or removal.

---

## 2. Fixes Applied

1. **Strict Origin-Bound Server Asset Validation (`src/server/modules/organiser/service.ts`):**
   - `eventWriteSchema.posterUrl` permits `/api/uploads/posters/`, `/demo-posters/`, OR `https:` URLs matching the project's configured `NEXT_PUBLIC_SUPABASE_URL` hostname and `/storage/v1/object/public/<SUPABASE_STORAGE_BUCKET>/` path prefix.
   - Arbitrary external URLs (e.g. `https://evil.example.com/fake-poster.jpg`) remain strictly rejected (`400`).
2. **Upload State Machine & Race Lock (`src/components/organiser/event-form.tsx`):**
   - Added client MIME (`JPEG`/`PNG`/`WebP`) and `4 MB` limit validation prior to fetch.
   - Added explicit `uploadStatus` (`idle` / `uploading` / `uploaded` / `error`), verified success badge (`"Poster uploaded and ready for publishing"`), spinner state, `e.target.value = ""` reset for replace/retry, and `disabled={saving || uploadingPoster}` on all submit buttons.
   - Preserves all entered form fields on error and enforces `mediaRightsConfirmed` before review/publish.

---

## 3. Automated Verification (`src/tests/sprint504-upload-locality.test.ts`)
- Arbitrary external URL rejected (`Poster must be uploaded or chosen from valid assets`).
- Valid Supabase Storage `posters` public URL created & published cleanly (`status: "published"`).
- Replacing poster on existing event edit persisted cleanly (`updateOrganizerEvent`).
