export function isDevUtilityEnabled(
  env: NodeJS.ProcessEnv,
  flagName: string,
): boolean {
  return (
    (env.NODE_ENV === "development" || env.NODE_ENV === "test") &&
    env[flagName] === "true"
  );
}
