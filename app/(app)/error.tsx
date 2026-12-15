"use client";

import { ErrorScreen } from "@/components/system/ErrorScreen";

// Renders inside the app shell, so the navigation stays usable.
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen error={error} reset={reset} />;
}
