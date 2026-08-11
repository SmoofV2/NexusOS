// Pure process liveness check — deliberately does not touch the database,
// so it stays fast and meaningful even if Postgres is briefly unreachable.
// Used by docker-compose.yml's `app` service healthcheck.
export async function GET() {
  return Response.json({ status: "ok" });
}
