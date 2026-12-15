import { NextResponse } from "next/server";
import { MAX_LIMIT, MAX_OFFSET } from "@/lib/api/paging";
export const dynamic = "force-dynamic";
const pagingSchema = {
  type: "object",
  required: ["limit", "offset", "next_offset"],
  properties: {
    limit: { type: "integer" },
    offset: { type: "integer" },
    next_offset: { type: "integer", nullable: true, description: "Send this as offset to read the next page. Null on the last page." },
  },
};
const spec = {
  openapi: "3.0.3",
  info: { title: "ForgeEC API", version: "1.0.0", description: "Public API for ForgeEC. Authenticate with a Bearer API key (Settings → API)." },
  servers: [{ url: "/api/v1" }],
  components: { securitySchemes: { bearerAuth: { type: "http", scheme: "bearer" } } },
  security: [{ bearerAuth: [] }],
  paths: {
    "/health": { get: { summary: "Health check", security: [], responses: { "200": { description: "OK" } } } },
    "/campaigns": { get: {
      summary: "List campaigns, newest first",
      parameters: [
        { name: "limit", in: "query", description: "Campaigns per page", schema: { type: "integer", minimum: 1, maximum: MAX_LIMIT, default: MAX_LIMIT } },
        { name: "offset", in: "query", description: "Campaigns to skip", schema: { type: "integer", minimum: 0, maximum: MAX_OFFSET, default: 0 } },
      ],
      responses: { "200": { description: "Campaigns", content: { "application/json": { schema: { type: "object", properties: { data: { type: "array", items: { type: "object" } }, paging: pagingSchema } } } } }, "422": { description: "Invalid limit or offset" }, "401": { description: "Missing or invalid API key" }, "429": { description: "Rate limited" }, "503": { description: "Campaigns could not be loaded, or the API key could not be checked" } } } },
    "/sustainability": { post: {
      summary: "Score campaign delivery carbon",
      requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { channel: { type: "string", minLength: 1, maxLength: 40 }, impressions: { type: "number", minimum: 0, maximum: 1e12 }, conversions: { type: "number", minimum: 0, maximum: 1e12 } }, required: ["channel", "impressions", "conversions"] } } } },
      responses: { "200": { description: "Sustainability score" }, "400": { description: "Invalid JSON" }, "401": { description: "Missing or invalid API key" }, "413": { description: "Body larger than 64 KB" }, "422": { description: "Validation error" }, "503": { description: "The API key could not be checked. Try again shortly." } } } },
  },
};
export async function GET() { return NextResponse.json(spec); }
