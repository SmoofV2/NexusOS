export function getRuntimeEnv(name: string): string | undefined {
  return process.env[name];
}
