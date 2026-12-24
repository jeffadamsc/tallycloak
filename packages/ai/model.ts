export function assistantModel(env = process.env) {
  return (env.TALLYCLOAK_MODEL ?? env.WAYFINDER_MODEL) || null;
}
