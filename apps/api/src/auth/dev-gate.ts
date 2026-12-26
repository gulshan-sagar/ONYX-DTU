export function isDevUtilityEnabled(
  env: NodeJS.ProcessEnv,
  flagName: string,
): boolean {
  return env.NODE_ENV !== "production" && env[flagName] === "true";
}
