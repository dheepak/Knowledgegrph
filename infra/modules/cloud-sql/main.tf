# PostgreSQL 16 for Directus — private IP only, HA, PITR.

resource "random_password" "db" {
  length  = 32
  special = false
}

resource "google_sql_database_instance" "directus" {
  name             = "kg-cms-postgres-${var.environment}"
  database_version = "POSTGRES_16"
  region           = var.region

  settings {
    tier              = var.db_tier
    availability_type = "REGIONAL" # HA replica in same region

    ip_configuration {
      ipv4_enabled    = false # private IP only
      private_network = var.network_id
    }

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = true
      transaction_log_retention_days = 7
      backup_retention_settings {
        retained_backups = 7
      }
    }
  }

  deletion_protection = true
}

resource "google_sql_database" "directus" {
  name     = "directus"
  instance = google_sql_database_instance.directus.name
}

resource "google_sql_user" "directus" {
  name     = "directus"
  instance = google_sql_database_instance.directus.name
  password = random_password.db.result
}
