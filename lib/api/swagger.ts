// Swagger UI assets for /api-docs. The version is pinned exactly and each file
// carries a Subresource Integrity hash, so the browser refuses a changed or
// tampered file from the CDN. Hashes were computed from the npm tarball of
// swagger-ui-dist at this version. To upgrade, change the version and
// recompute both hashes (openssl dgst -sha384 -binary FILE | openssl base64 -A).
export const SWAGGER_UI_VERSION = "5.35.0";

const base = `https://unpkg.com/swagger-ui-dist@${SWAGGER_UI_VERSION}`;

export const SWAGGER_UI_CSS = {
  href: `${base}/swagger-ui.css`,
  integrity: "sha384-WlYgdmXYOOBWL5apwjDEZwN+U3HmXSSu5R6V5aGxEcf7z+KuRNwBhoxKVN1i3D5I",
} as const;

export const SWAGGER_UI_BUNDLE = {
  src: `${base}/swagger-ui-bundle.js`,
  integrity: "sha384-gjRm0bEPMeTmMh5jT2cHccIwCUZSTd8YC+j0d0sXw0MdGEfScduGpSyF3ZSSLkX9",
} as const;

export const OPENAPI_SPEC_PATH = "/api/v1/openapi.json";
