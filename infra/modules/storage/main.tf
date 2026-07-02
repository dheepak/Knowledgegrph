# GCS buckets — Directus media uploads + static HTML output.

resource "google_kms_key_ring" "storage" {
  name     = "kg-cms-storage-${var.environment}"
  location = "us"
}

resource "google_kms_crypto_key" "storage" {
  name            = "bucket-key"
  key_ring        = google_kms_key_ring.storage.id
  rotation_period = "7776000s" # 90 days
}

resource "google_storage_bucket" "assets" {
  name          = "kg-cms-assets-${var.environment}"
  location      = "US" # multi-region
  force_destroy = false

  uniform_bucket_level_access = true

  encryption {
    default_kms_key_name = google_kms_crypto_key.storage.id
  }

  lifecycle_rule {
    condition {
      num_newer_versions = 5
    }
    action {
      type = "Delete"
    }
  }

  versioning {
    enabled = true
  }
}

resource "google_storage_bucket" "static" {
  name          = "kg-cms-static-${var.environment}"
  location      = "US"
  force_destroy = false

  uniform_bucket_level_access = true

  encryption {
    default_kms_key_name = google_kms_crypto_key.storage.id
  }

  lifecycle_rule {
    condition {
      age = 30
    }
    action {
      type          = "SetStorageClass"
      storage_class = "NEARLINE"
    }
  }

  website {
    main_page_suffix = "index.html"
    not_found_page   = "404.html"
  }
}
