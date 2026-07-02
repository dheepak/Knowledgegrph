# Secret Manager secrets — per-service secretAccessor bindings live in the
# cloud-run module so each service account only reads its own secrets.

resource "random_password" "directus_secret" {
  length  = 48
  special = false
}

resource "random_password" "jwt_secret" {
  length  = 48
  special = false
}

locals {
  secrets = {
    "db-password"       = var.db_password
    "neo4j-password"    = var.neo4j_uri
    "redis-password"    = var.redis_auth
    "directus-secret"   = random_password.directus_secret.result
    "jwt-secret"        = random_password.jwt_secret.result
    "anthropic-api-key" = var.anthropic_api_key
  }
}

resource "google_secret_manager_secret" "secret" {
  for_each  = local.secrets
  secret_id = each.key

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "version" {
  for_each    = local.secrets
  secret      = google_secret_manager_secret.secret[each.key].id
  secret_data = each.value
}
