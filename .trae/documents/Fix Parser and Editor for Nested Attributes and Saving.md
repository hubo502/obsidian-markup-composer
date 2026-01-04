I will fix the 3 reported issues by refactoring the parser, editor, and save logic.

### 1. Refactor Parser (`src/utils/parser.ts`)
*   **Fix Issue 2 (Child Attributes):** Update `TagInfo` to include a `childTags` array instead of the limited `childAttributes`.
*   **Enhance Parsing:** Modify `parseTagFromString` to recursively find and parse all nested tags (like `<attribute>`) within the content, preserving all their attributes (e.g., `slot`, `id`, `collapsed`), not just `name` and `value`.
*   **Fix Issue 3 (Parsing Stop):** Review and harden the `findTagStartingAt` logic to ensure it correctly calculates the `end` index of tags, preventing the loop in `main.ts` from terminating prematurely.

### 2. Update Editor UI (`src/ui/MarkupEditor.tsx`)
*   **Support Nested Tags:** Update the `MarkupEditor` state to manage `childTags` (list of `TagInfo`) instead of simple `childAttributes`.
*   **Rich Editing:** Replace the simple "Name/Value" list for child attributes with a "Child Tags" section. This will allow adding/removing child tags (like `<attribute>`) and editing *all* their attributes (e.g., adding `slot="items"`).
*   **Fix Issue 1 (Save):** Ensure the `onSave` callback receives the fully updated state, including the new `childTags` structure.

### 3. Update Plugin Logic (`main.ts`)
*   **Update Save Logic:** Rewrite `saveChanges` to reconstruct the HTML using the new `childTags` structure. This ensures that nested `<attribute>` tags are written back correctly with all their properties.
*   **Update Processor:** Update `processCustomTag` to use the new parser logic when initializing the view.

### Verification
*   I will verify that "Save" updates the markdown.
*   I will verify that nested `<attribute>` tags appear in the modal with all their attributes (`slot`, `id`, etc.).
*   I will verify that multiple tags in a single line (like `<internalLink>...<customLink>`) are processed correctly.
