"use client";
import { useEffect, useState } from "react";
import { OPENAPI_SPEC_PATH, SWAGGER_UI_BUNDLE, SWAGGER_UI_CSS } from "@/lib/api/swagger";

export default function ApiDocsPage() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = SWAGGER_UI_CSS.href;
    link.integrity = SWAGGER_UI_CSS.integrity;
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
    const script = document.createElement("script");
    script.src = SWAGGER_UI_BUNDLE.src;
    script.integrity = SWAGGER_UI_BUNDLE.integrity;
    script.crossOrigin = "anonymous";
    script.onload = () => {
      // @ts-expect-error global injected by the script
      window.SwaggerUIBundle?.({ url: OPENAPI_SPEC_PATH, dom_id: "#swagger-ui" });
    };
    script.onerror = () => setFailed(true);
    document.body.appendChild(script);
    return () => { link.remove(); script.remove(); };
  }, []);

  return (
    <div className="min-h-screen bg-white">
      {failed && (
        <p className="p-6 text-sm text-gray-700">
          The interactive viewer could not load. The OpenAPI document is available at{" "}
          <a className="underline" href={OPENAPI_SPEC_PATH}>{OPENAPI_SPEC_PATH}</a>.
        </p>
      )}
      <div id="swagger-ui" />
      <noscript>Enable JavaScript to view the API documentation, or open {OPENAPI_SPEC_PATH}.</noscript>
    </div>
  );
}
