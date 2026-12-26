/** Editor drafts, kept in this browser so a refresh, crash or expired session never loses code. */

const LANGUAGE_KEY = 'coderev_editor_language';
const draftKey = (problemId: string, language: string) => `coderev_draft_${problemId}_${language}`;
const bruteKey = (problemId: string, language: string) => `coderev_brute_${problemId}_${language}`;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses, for example in private mode or when storage is full. */
function write(key: string, value: string | null): boolean {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export const readDraft = (problemId: string, language: string) => read(draftKey(problemId, language));
export const saveDraft = (problemId: string, language: string, code: string) => write(draftKey(problemId, language), code);
export const clearDraft = (problemId: string, language: string) => write(draftKey(problemId, language), null);

export const readBruteForce = (problemId: string, language: string) => read(bruteKey(problemId, language));
export const saveBruteForce = (problemId: string, language: string, code: string) => write(bruteKey(problemId, language), code);

export const readEditorLanguage = () => read(LANGUAGE_KEY);
export const saveEditorLanguage = (language: string) => write(LANGUAGE_KEY, language);
