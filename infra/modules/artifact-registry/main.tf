# Docker repository with vulnerability scanning.

resource "google_project_service" "container_scanning" {
  service            = "containerscanning.googleapis.com"
  disable_on_destroy = false
}

resource "google_artifact_registry_repository" "services" {
  repository_id = "kg-cms-services"
  location      = var.region
  format        = "DOCKER"
  description   = "KG-CMS platform service images"

  docker_config {
    immutable_tags = false
  }

  depends_on = [google_project_service.container_scanning]
}
