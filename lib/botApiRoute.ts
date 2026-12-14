import { getBotApiConfigForRequest } from './platformServer';

export async function botApiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const config = await getBotApiConfigForRequest();
  const url = path.startsWith('http') ? path : `${config.url}${path}`;

  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
      'x-api-key': config.key,
    },
    cache: options.cache ?? 'no-store',
  });

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `Bot API returned non-JSON response (status ${res.status}).`,
    );
  }

  return res;
}
