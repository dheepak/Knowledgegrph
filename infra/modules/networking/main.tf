# VPC, subnet, serverless connector, NAT — private networking for all stateful services.

resource "google_compute_network" "vpc" {
  name                    = "kg-cms-vpc"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "services" {
  name          = "services"
  ip_cidr_range = "10.0.1.0/24"
  region        = var.region
  network       = google_compute_network.vpc.id

  private_ip_google_access = true
}

# Serverless VPC connector: Cloud Run → private services (Cloud SQL, Memorystore)
resource "google_vpc_access_connector" "serverless" {
  name          = "kg-cms-connector"
  region        = var.region
  network       = google_compute_network.vpc.name
  ip_cidr_range = "10.8.0.0/28"
  min_instances = 2
  max_instances = 4
}

# Private services access for Cloud SQL / Memorystore private IPs
resource "google_compute_global_address" "private_services" {
  name          = "kg-cms-private-services"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 16
  network       = google_compute_network.vpc.id
}

resource "google_service_networking_connection" "private_vpc" {
  network                 = google_compute_network.vpc.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.private_services.name]
}

# Cloud NAT for outbound internet from Cloud Run via the connector
resource "google_compute_router" "router" {
  name    = "kg-cms-router"
  region  = var.region
  network = google_compute_network.vpc.id
}

resource "google_compute_router_nat" "nat" {
  name                               = "kg-cms-nat"
  router                             = google_compute_router.router.name
  region                             = var.region
  nat_ip_allocate_option             = "AUTO_ONLY"
  source_subnetwork_ip_ranges_to_nat = "ALL_SUBNETWORKS_ALL_IP_RANGES"
}
