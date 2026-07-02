variable "project_id" {
  type = string
}

variable "anthropic_api_key" {
  type      = string
  sensitive = true
}

variable "neo4j_uri" {
  type      = string
  sensitive = true
}

variable "db_password" {
  type      = string
  sensitive = true
}

variable "redis_auth" {
  type      = string
  sensitive = true
}
