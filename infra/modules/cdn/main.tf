# Cloud CDN: static bucket backend + delivery-web Cloud Run backend behind a
# global HTTPS load balancer with managed SSL and Cloud Armor.

resource "google_compute_global_address" "lb" {
  name = "kg-cms-lb-ip"
}

resource "google_compute_backend_bucket" "static" {
  name        = "kg-cms-static-backend"
  bucket_name = var.static_bucket_name
  enable_cdn  = true

  cdn_policy {
    cache_mode  = "CACHE_ALL_STATIC"
    default_ttl = 3600
    max_ttl     = 86400
  }
}

resource "google_compute_region_network_endpoint_group" "delivery" {
  name                  = "kg-cms-delivery-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.delivery_service_region

  cloud_run {
    service = var.delivery_service_name
  }
}

resource "google_compute_security_policy" "armor" {
  name = "kg-cms-armor"

  # OWASP CRS preconfigured rules
  rule {
    action   = "deny(403)"
    priority = 1000
    match {
      expr {
        expression = "evaluatePreconfiguredWaf('sqli-v33-stable') || evaluatePreconfiguredWaf('xss-v33-stable')"
      }
    }
    description = "OWASP CRS: SQLi + XSS"
  }

  # Rate limit 100 req/s per IP
  rule {
    action   = "rate_based_ban"
    priority = 2000
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["*"]
      }
    }
    rate_limit_options {
      conform_action = "allow"
      exceed_action  = "deny(429)"
      enforce_on_key = "IP"
      rate_limit_threshold {
        count        = 100
        interval_sec = 1
      }
      ban_duration_sec = 300
    }
    description = "Rate limit 100 req/s per IP"
  }

  rule {
    action   = "allow"
    priority = 2147483647
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["*"]
      }
    }
    description = "default allow"
  }
}

resource "google_compute_backend_service" "delivery" {
  name        = "kg-cms-delivery-backend"
  protocol    = "HTTPS"
  enable_cdn  = true
  timeout_sec = 30

  backend {
    group = google_compute_region_network_endpoint_group.delivery.id
  }

  cdn_policy {
    cache_mode                   = "USE_ORIGIN_HEADERS"
    signed_url_cache_max_age_sec = 0
  }

  security_policy = google_compute_security_policy.armor.id
}

resource "google_compute_url_map" "main" {
  name            = "kg-cms-url-map"
  default_service = google_compute_backend_service.delivery.id

  host_rule {
    hosts        = ["static.${var.domain}"]
    path_matcher = "static"
  }

  path_matcher {
    name            = "static"
    default_service = google_compute_backend_bucket.static.id
  }
}

resource "google_compute_managed_ssl_certificate" "main" {
  name = "kg-cms-cert"

  managed {
    domains = [var.domain, "static.${var.domain}"]
  }
}

resource "google_compute_target_https_proxy" "main" {
  name             = "kg-cms-https-proxy"
  url_map          = google_compute_url_map.main.id
  ssl_certificates = [google_compute_managed_ssl_certificate.main.id]
}

resource "google_compute_global_forwarding_rule" "https" {
  name       = "kg-cms-https"
  target     = google_compute_target_https_proxy.main.id
  ip_address = google_compute_global_address.lb.address
  port_range = "443"
}
