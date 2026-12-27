// The reporter of the tests that run in the container of `dev/tests.ts`: the one of the dots, which also fails the run
// where a test ran nowhere. One that is passed over there runs on Windows where its file is `*.windows.test.ts`, and
// nowhere where it is another.

import { dot, type TestEvent } from "node:test/reporters";

export default async function* skipped(events: AsyncIterable<TestEvent>): AsyncGenerator<string> {
  const nowhere: string[] = [];
  async function* seen(): AsyncGenerator<TestEvent> {
    for await (const event of events) {
      yield event;
      if (event.type !== "test:pass" || event.data.skip === undefined) continue;
      const { file = "", name, skip } = event.data;
      if (!file.endsWith(".windows.test.ts"))
        nowhere.push(`passed over in the container, and run nowhere: ${file}, "${name}": ${skip}\n`);
    }
  }
  yield* dot(seen());
  if (nowhere.length === 0) return;
  process.exitCode = 1;
  yield* nowhere;
}
