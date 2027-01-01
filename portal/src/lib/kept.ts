// What is kept of a choice. It is in a cookie, since the portal has another port at each start, and what a browser keeps
// otherwise it keeps by port; and so that the server writes the page as it was chosen already. Every server on this address
// is sent it, and may write it: it holds one of a few words, and any other is no choice.

/** An empty word is no choice. `Lax`, since the portal is opened from a file, for which a `Strict` one is not sent. */
export function cookieOf(name: string, word: string): string {
  const age = word === "" ? 0 : 365 * 24 * 60 * 60;
  return `${name}=${word}; Max-Age=${age}; Path=/; SameSite=Lax`;
}
