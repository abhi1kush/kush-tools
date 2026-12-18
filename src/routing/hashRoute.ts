export type AppRoute =
  | { kind: 'hub' }
  | { kind: 'tool'; toolId: string }
  | { kind: 'not-found' };

function decodePath(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseHashRoute(hash: string): AppRoute {
  const withoutHash = hash.startsWith('#') ? hash.slice(1) : hash;
  const pathOnly = decodePath(withoutHash.split('?')[0] ?? '');
  const normalized = pathOnly.length > 1 && pathOnly.endsWith('/') ? pathOnly.slice(0, -1) : pathOnly;

  if (normalized === '' || normalized === '/') {
    return { kind: 'hub' };
  }

  const toolPrefix = '/tool/';
  if (normalized.startsWith(toolPrefix)) {
    const toolId = normalized.slice(toolPrefix.length);
    if (toolId.length > 0 && !toolId.includes('/')) {
      return { kind: 'tool', toolId };
    }
  }

  return { kind: 'not-found' };
}
