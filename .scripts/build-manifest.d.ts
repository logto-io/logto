export function signBuildManifest(options: {
  rootDir: string;
  privateKeyRaw: string;
  roots?: readonly string[];
}): Promise<{ logtoVersion: string; fileCount: number }>;
