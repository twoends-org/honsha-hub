import { INVENTED } from "#lib/server/invented.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = () => ({ followed: INVENTED });
