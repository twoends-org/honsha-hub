import { error } from "@sveltejs/kit";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ params, parent }) => {
  const { followed } = await parent();
  const project = followed.projects.find(({ name }) => name === params.name);
  if (project === undefined) error(404, `You follow no project named ${params.name}.`);
  return { project };
};
