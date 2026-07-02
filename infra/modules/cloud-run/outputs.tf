output "service_names" {
  value = [for s in google_cloud_run_v2_service.service : s.name]
}

output "delivery_service_name" {
  value = google_cloud_run_v2_service.service["delivery-web"].name
}

output "delivery_url" {
  value = google_cloud_run_v2_service.service["delivery-web"].uri
}

output "directus_url" {
  value = google_cloud_run_v2_service.service["directus"].uri
}
