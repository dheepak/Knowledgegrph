variable "project_id" {
  type        = string
  description = "GCP project id"
}

variable "region" {
  type    = string
  default = "us-central1"
}

variable "environment" {
  type    = string
  default = "prod"
}

variable "db_tier" {
  type    = string
  default = "db-n1-standard-2"
}

variable "neo4j_connection_uri" {
  type      = string
  sensitive = true
  description = "Neo4j AuraDB bolt+s connection URI"
}

variable "anthropic_api_key" {
  type      = string
  sensitive = true
}

variable "alert_email" {
  type        = string
  description = "Email address for monitoring alert notifications"
}

variable "domain" {
  type        = string
  description = "Base domain for the platform"
}
