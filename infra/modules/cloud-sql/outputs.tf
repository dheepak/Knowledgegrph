output "private_ip" {
  value = google_sql_database_instance.directus.private_ip_address
}

output "connection_name" {
  value = google_sql_database_instance.directus.connection_name
}

output "generated_password" {
  value     = random_password.db.result
  sensitive = true
}
