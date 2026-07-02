output "vpc_id" {
  value = google_compute_network.vpc.id
}

output "subnet_id" {
  value = google_compute_subnetwork.services.id
}

output "vpc_connector_id" {
  value = google_vpc_access_connector.serverless.id
}

output "private_vpc_connection" {
  value = google_service_networking_connection.private_vpc.id
}
