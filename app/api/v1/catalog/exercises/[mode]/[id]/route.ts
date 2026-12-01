import { apiJson, optionsHandler, publicHandler } from "@/src/lib/http";
import { exerciseDetailParamsSchema, getExerciseDetail } from "@/src/modules/catalog/exercises";
import { noQuery } from "@/src/modules/online/routes";

type DetailContext = { params: Promise<{ mode: string; id: string }> };

export const GET = async (request: Request, context: DetailContext) => publicHandler(async ({ request }) => {
  noQuery(request);
  const params = exerciseDetailParamsSchema.parse(await context.params);
  return apiJson(await getExerciseDetail(params), {
    headers: { "cache-control": "public, max-age=60, stale-while-revalidate=300" },
  });
})(request);

export const OPTIONS = optionsHandler(["GET"]);
