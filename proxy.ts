import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'", "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'" + (dev ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'", "connect-src 'self'" + (dev ? " ws: wss:" : ""),
    "worker-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy",policy);
  const response=NextResponse.next({ request:{headers} });
  response.headers.set("Content-Security-Policy",policy);
  if(request.nextUrl.protocol==="https:" || process.env.TRUST_PROXY_IP==="true" && request.headers.get("x-forwarded-proto")==="https") response.headers.set("Strict-Transport-Security","max-age=31536000");
  return response;
}
export const config={matcher:["/((?!_next/static|_next/image).*)"]};
