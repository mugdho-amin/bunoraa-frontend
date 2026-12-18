import { NextRequest, NextResponse } from "next/server";

const API_PREFIX = "/api/v1";

function getBackendApiBaseUrl() {
  const configuredBase =
    (process.env.NEXT_INTERNAL_API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "")
      .trim()
      .replace(/\/$/, "");

  if (!configuredBase) {
    throw new Error("Missing NEXT_INTERNAL_API_BASE_URL or NEXT_PUBLIC_API_BASE_URL");
  }

  if (!/^https?:\/\//i.test(configuredBase)) {
    throw new Error(
      "The API proxy requires NEXT_INTERNAL_API_BASE_URL or NEXT_PUBLIC_API_BASE_URL to be an absolute URL."
    );
  }

  return configuredBase;
}

function buildTargetUrl(request: NextRequest) {
  const apiBaseUrl = getBackendApiBaseUrl();
  const suffix = request.nextUrl.pathname.startsWith(API_PREFIX)
    ? request.nextUrl.pathname.slice(API_PREFIX.length) || "/"
    : request.nextUrl.pathname;

  return `${apiBaseUrl}${suffix}${request.nextUrl.search}`;
}

const ALLOWED_FORWARD_HEADERS = [
  "content-type",
  "accept",
  "accept-language",
  "authorization",
  "cookie",
  "origin",
  "referer",
  "user-agent",
  "x-csrftoken",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-language-code",
  "x-real-ip",
  "x-request-id",
  "x-requested-with",
];

// Vercel overwrites x-forwarded-for / x-real-ip with the connecting client's
// address, so the first entry here is the real visitor, not a spoofed value.
function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const first = forwarded.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip")?.trim() || "";
}

function buildProxyHeaders(request: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const key of ALLOWED_FORWARD_HEADERS) {
    const value = request.headers.get(key);
    if (value) headers[key] = value;
  }
  const internalKey = (process.env.BUNORAA_INTERNAL_API_KEY || "").trim();
  if (internalKey) {
    headers["x-bunoraa-internal-key"] = internalKey;
    const clientIp = getClientIp(request);
    if (clientIp) headers["x-bunoraa-client-ip"] = clientIp;
  }
  return headers;
}

function validateProxyPath(pathname: string): void {
  const decoded = decodeURIComponent(pathname);
  if (decoded.includes("..") || decoded.includes("//")) {
    throw new Error("Invalid path: path traversal detected");
  }

  if (!pathname.startsWith("/api/v1/")) {
    throw new Error("Invalid path: prefix not allowed");
  }
}

function sanitizeResponseHeaders(headers: Headers) {
  const nextHeaders = new Headers(headers);
  nextHeaders.delete("content-encoding");
  nextHeaders.delete("content-length");
  nextHeaders.delete("transfer-encoding");
  nextHeaders.delete("connection");
  nextHeaders.delete("keep-alive");

  return nextHeaders;
}

async function proxyRequest(request: NextRequest) {
  let backendResponse: Response;

  try {
    validateProxyPath(request.nextUrl.pathname);
    backendResponse = await fetch(buildTargetUrl(request), {
      method: request.method,
      headers: buildProxyHeaders(request),
      body:
        request.method === "GET" || request.method === "HEAD"
          ? undefined
          : await request.arrayBuffer(),
      cache: "no-store",
      redirect: "manual",
    });
  } catch (error) {
    console.error("API proxy request failed:", error);
    return NextResponse.json(
      {
        success: false,
        message: "The upstream service is temporarily unavailable. Please try again later.",
      },
      { status: 502 }
    );
  }

  if (backendResponse.redirected) {
    return NextResponse.json(
      { error: "Unexpected redirect", message: "The upstream service returned a redirect." },
      { status: 502 }
    );
  }

  const responseHeaders = sanitizeResponseHeaders(backendResponse.headers);
  responseHeaders.set("x-bunoraa-api-proxy", "next-route-handler");

  return new NextResponse(backendResponse.body, {
    status: backendResponse.status,
    statusText: backendResponse.statusText,
    headers: responseHeaders,
  });
}

export async function GET(request: NextRequest) {
  return proxyRequest(request);
}

export async function POST(request: NextRequest) {
  return proxyRequest(request);
}

export async function PUT(request: NextRequest) {
  return proxyRequest(request);
}

export async function PATCH(request: NextRequest) {
  return proxyRequest(request);
}

export async function DELETE(request: NextRequest) {
  return proxyRequest(request);
}

export async function HEAD(request: NextRequest) {
  return proxyRequest(request);
}

export async function OPTIONS(request: NextRequest) {
  return proxyRequest(request);
}
