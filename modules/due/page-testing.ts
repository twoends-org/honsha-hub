// What the tests read of the page of `due`: the words that a person sees there, as a browser would make them of it.

const SIGNS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" };

export const textOfPage = (page: string): string =>
  page
    .replace(/<style>.*?<\/style>/s, "")
    .replaceAll(/<[^>]*>/g, "")
    .replaceAll(/&([a-z]+|#39);/g, (_, name: string) => SIGNS[name] ?? assertNever(name));

function assertNever(name: string): never {
  throw new Error(`the page holds the sign ${name}, which no test knows`);
}
