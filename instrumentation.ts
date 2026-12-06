import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SENTRY_DSN) {
    const { startMonitoring } = await import("./lib/error-monitor");
    startMonitoring(process.env.SENTRY_DSN);
  }
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const digest=error && typeof error==="object" && "digest" in error ? String(error.digest).slice(0,80) : undefined;
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SENTRY_DSN) {
    const { captureFailure } = await import("./lib/error-monitor");
    await captureFailure(context.routePath, request.method, digest);
  }
  console.error(JSON.stringify({ level:"error", at:new Date().toISOString(), event:"request_error", method:request.method, route:context.routePath, router:context.routerKind, digest }));
};
