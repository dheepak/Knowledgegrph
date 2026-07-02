# Cloud Run services — one per platform service, minimal-IAM service accounts,
# secrets injected from Secret Manager, attached to the Serverless VPC Connector.
# Only delivery-web and directus receive public ingress.

locals {
  services = {
    directus = {
      port          = 8055
      min_instances = 1
      public        = true
      secrets       = ["db-password", "directus-secret"]
    }
    graph-api-bridge = {
      port          = 3000
      min_instances = 1
      public        = false
      secrets       = ["neo4j-password", "redis-password", "jwt-secret"]
    }
    ai-service = {
      port          = 3001
      min_instances = 0
      public        = false
      secrets       = ["anthropic-api-key"]
    }
    delivery-web = {
      port          = 3002
      min_instances = 1
      public        = true
      secrets       = []
    }
    webhook-worker = {
      port          = 8080
      min_instances = 1
      public        = false
      secrets       = ["jwt-secret"]
    }
  }
}

resource "google_service_account" "service" {
  for_each     = local.services
  account_id   = "run-${each.key}"
  display_name = "Cloud Run SA for ${each.key}"
}

resource "google_secret_manager_secret_iam_member" "access" {
  for_each = merge([
    for name, svc in local.services : {
      for secret in svc.secrets : "${name}/${secret}" => {
        service = name
        secret  = secret
      }
    }
  ]...)

  secret_id = "projects/${var.project_id}/secrets/${each.value.secret}"
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.service[each.value.service].email}"
}

resource "google_cloud_run_v2_service" "service" {
  for_each = local.services

  name     = each.key
  location = var.region
  ingress  = each.value.public ? "INGRESS_TRAFFIC_ALL" : "INGRESS_TRAFFIC_INTERNAL_ONLY"

  template {
    service_account = google_service_account.service[each.key].email

    scaling {
      min_instance_count = each.value.min_instances
      max_instance_count = 10
    }

    vpc_access {
      connector = var.vpc_connector_id
      egress    = "ALL_TRAFFIC"
    }

    containers {
      image = "${var.artifact_registry_url}/${each.key}:latest"

      ports {
        container_port = each.value.port
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "DB_HOST"
        value = var.db_private_ip
      }
      env {
        name  = "REDIS_URL"
        value = "redis://${var.redis_host}:6379"
      }
      env {
        name  = "PUBSUB_TOPIC_ENTITY_EVENTS"
        value = var.entity_events_topic
      }

      dynamic "env" {
        for_each = toset(each.value.secrets)
        content {
          name = upper(replace(env.value, "-", "_"))
          value_source {
            secret_key_ref {
              secret  = var.secret_ids[env.value]
              version = "latest"
            }
          }
        }
      }
    }
  }
}

resource "google_cloud_run_v2_service_iam_member" "public_invoker" {
  for_each = { for name, svc in local.services : name => svc if svc.public }

  name     = google_cloud_run_v2_service.service[each.key].name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}
