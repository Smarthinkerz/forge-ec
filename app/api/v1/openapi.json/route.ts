import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
const spec = {
  openapi: "3.0.3",
  info: { title: "ForgeEC API", version: "1.0.0", description: "Public API for ForgeEC. Authenticate with a Bearer API key (Settings → API)." },
  servers: [{ url: "/api/v1" }],
  components: { securitySchemes: { bearerAuth: { type: "http", scheme: "bearer" } } },
  security: [{ bearerAuth: [] }],
  paths: {
    "/health": { get: { summary: "Health check", security: [], responses: { "200": { description: "OK" } } } },
    "/campaigns": { get: { summary: "List campaigns", responses: { "200": { description: "Campaigns" }, "401": { description: "Missing or invalid API key" }, "429": { description: "Rate limited" }, "503": { description: "Campaigns could not be loaded" } } } },
    "/sustainability": { post: {
      summary: "Score campaign delivery carbon",
      requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { channel: { type: "string", minLength: 1, maxLength: 40 }, impressions: { type: "number", minimum: 0, maximum: 1e12 }, conversions: { type: "number", minimum: 0, maximum: 1e12 } }, required: ["channel", "impressions", "conversions"] } } } },
      responses: { "200": { description: "Sustainability score" }, "400": { description: "Invalid JSON" }, "401": { description: "Missing or invalid API key" }, "413": { description: "Body larger than 64 KB" }, "422": { description: "Validation error" } } } },
  },
};
export async function GET() { return NextResponse.json(spec); }
