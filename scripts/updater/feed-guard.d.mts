export function isDefaultLookupDarwinKey(key: string): boolean;
export function defaultLookupDarwinKeys(manifest: {
  version?: string;
  platforms?: Record<string, unknown>;
}): string[];
