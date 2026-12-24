---
name: api-security
description: Use when testing REST, GraphQL, gRPC, or WebSocket APIs for broken object authorization, injection, rate limits, and data exposure.
---

# API Security (3rd Platoon — SpecOps Unit)

## Discover
- OpenAPI/Swagger: `/swagger.json`, `/openapi.json`, `/api-docs`.
- GraphQL introspection; gRPC reflection.
- Mobile app traffic and JS bundles for endpoints/keys.

## Test
- **BOLA/IDOR**: object IDs across tenants/users.
- **BFLA**: admin endpoints with low-priv token.
- **Mass assignment**: add `role`, `isAdmin`, `tenantId`.
- **JWT**: signature not verified, weak secret, `kid` injection, algorithm confusion.
- **GraphQL**: introspection, batching/aliasing, nested depth, field-level authz.
- **Rate limits**: OTP, login, password reset, coupon.
- **Injection**: SQL/NoSQL/LDAP/command in JSON fields.
- **SSRF**: URL-fetching fields, webhooks, image import.

## Commands
```bash
curl -s -H "Authorization: Bearer $T" https://api/v1/users/1
curl -s -X POST https://api/graphql -H 'Content-Type: application/json' -d '{"query":"{__schema{types{name}}}"}'
jwt_tool $TOKEN -M at -t https://api/
```

## Evidence
Two-account differentials, exact request/response, impact statement.
