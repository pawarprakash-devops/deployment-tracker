// What a request may ask GitHub for with the server's GH_TOKEN. The token can read private repos, so repo and ref
// values from a URL must never reach a GitHub path unchecked.
export const APP_REPOS: ReadonlySet<string> = new Set(['vidaisolutions/vidai-react', 'vidaisolutions/vidai-backend']);

/** A branch, tag or commit. `..` is refused: fetch() resolves `../`, so it could step into another repo's path. */
export const isGitRef = (ref: string): boolean => /^[A-Za-z0-9._/-]{1,100}$/.test(ref) && !ref.includes('..');
