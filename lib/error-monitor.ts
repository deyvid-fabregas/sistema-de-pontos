import * as Sentry from "@sentry/nextjs";

export function startMonitoring(dsn: string) {
  Sentry.init({
    dsn, defaultIntegrations: false, tracesSampleRate: 0,
    beforeSend(event) {
      delete event.user;
      delete event.request;
      delete event.breadcrumbs;
      return event;
    },
  });
}

export async function captureFailure(route: string, method: string, digest?: string) {
  Sentry.captureMessage("Falha na requisição", { level: "error", tags: { route, method, digest } });
  await Sentry.flush(2000);
}
