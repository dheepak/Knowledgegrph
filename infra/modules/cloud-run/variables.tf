variable "project_id" {
  type = string
}

variable "region" {
  type = string
}

variable "environment" {
  type = string
}

variable "artifact_registry_url" {
  type = string
}

variable "vpc_connector_id" {
  type = string
}

variable "db_private_ip" {
  type = string
}

variable "redis_host" {
  type = string
}

variable "secret_ids" {
  type        = map(string)
  description = "Map of secret short-name → Secret Manager secret id"
}

variable "entity_events_topic" {
  type = string
}
