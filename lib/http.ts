import { NextResponse } from 'next/server';

export async function parseJsonBody<T = unknown>(
  request: Request,
  maxBytes = 32_768,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength) > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'İstek boyutu izin verilen sınırı aşıyor.' },
        { status: 413 },
      ),
    };
  }

  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'İstek boyutu izin verilen sınırı aşıyor.' },
          { status: 413 },
        ),
      };
    }

    const data = JSON.parse(raw) as T;
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Geçersiz JSON gövdesi.' },
        { status: 400 },
      ),
    };
  }
}

export function extractApiErrorMessage(
  data: { error?: string; issues?: Record<string, string[] | undefined> } | null | undefined,
  fallback: string,
): string {
  if (!data) return fallback;
  const firstIssue = data.issues
    ? Object.values(data.issues).flat().find((msg): msg is string => Boolean(msg))
    : undefined;
  return firstIssue || data.error || fallback;
}
