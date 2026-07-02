# KG-CMS Platform — GCP infrastructure (see CLAUDE.md §14)

terraform {
  required_version = ">= 1.9.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
  }

  backend "gcs" {
    # Configure via `terraform init -backend-config="bucket=<state-bucket>"`
    prefix = "kg-cms/state"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

module "networking" {
  source      = "./modules/networking"
  project_id  = var.project_id
  region      = var.region
  environment = var.environment
}

module "cloud_sql" {
  source      = "./modules/cloud-sql"
  project_id  = var.project_id
  region      = var.region
  environment = var.environment
  db_tier     = var.db_tier
  network_id  = module.networking.vpc_id

  depends_on = [module.networking]
}

module "memorystore" {
  source      = "./modules/memorystore"
  project_id  = var.project_id
  region      = var.region
  environment = var.environment
  network_id  = module.networking.vpc_id
}

module "pubsub" {
  source      = "./modules/pubsub"
  project_id  = var.project_id
  environment = var.environment
}

module "artifact_registry" {
  source      = "./modules/artifact-registry"
  project_id  = var.project_id
  region      = var.region
  environment = var.environment
}

module "secret_manager" {
  source            = "./modules/secret-manager"
  project_id        = var.project_id
  anthropic_api_key = var.anthropic_api_key
  neo4j_uri         = var.neo4j_connection_uri
  db_password       = module.cloud_sql.generated_password
  redis_auth        = module.memorystore.auth_string
}

module "storage" {
  source      = "./modules/storage"
  project_id  = var.project_id
  environment = var.environment
}

module "cloud_run" {
  source                = "./modules/cloud-run"
  project_id            = var.project_id
  region                = var.region
  environment           = var.environment
  artifact_registry_url = module.artifact_registry.repository_url
  vpc_connector_id      = module.networking.vpc_connector_id
  db_private_ip         = module.cloud_sql.private_ip
  redis_host            = module.memorystore.host
  secret_ids            = module.secret_manager.secret_ids
  entity_events_topic   = module.pubsub.entity_events_topic
}

module "cdn" {
  source                   = "./modules/cdn"
  project_id               = var.project_id
  environment              = var.environment
  domain                   = var.domain
  static_bucket_name       = module.storage.static_bucket_name
  delivery_service_name    = module.cloud_run.delivery_service_name
  delivery_service_region  = var.region
}

module "monitoring" {
  source        = "./modules/monitoring"
  project_id    = var.project_id
  alert_email   = var.alert_email
  service_names = module.cloud_run.service_names
}
