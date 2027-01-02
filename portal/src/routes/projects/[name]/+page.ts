import { error } from "@sveltejs/kit";
import type { PageLoad, PageLoadEvent } from "./$types";

export const load = (async ({ params, parent }: Pick<PageLoadEvent, "params" | "parent">) => {
  const { followed } = await parent();
  const project = followed.projects.find(({ name }) => name === params.name);
  if (project === undefined) error(404, `You follow no project named ${params.name}.`);
  return { project };
}) satisfies PageLoad;
