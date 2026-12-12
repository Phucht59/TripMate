# TripMate shared API contract

The [OpenAPI 3.1 document](openapi.json) is generated from the Hono routes. The [Zod schemas](schemas.ts) provide validation and types for the TypeScript workspaces. Native clients can generate DTOs or decode the same schema.

For authenticated operations, send `Authorization: Bearer <Firebase ID token>`. Read the `code` field for application errors and pass the `requestId` to support. Protected responses use `Cache-Control: private, no-store`.

Run `npm run openapi --workspace @tripmate/api` from the repository root when the shared routes or schemas change.
