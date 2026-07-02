output "assets_bucket_name" {
  value = google_storage_bucket.assets.name
}

output "static_bucket_name" {
  value = google_storage_bucket.static.name
}
