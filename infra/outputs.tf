output "vpc_id" {
  value = module.networking.vpc_id
}

output "cloud_sql_private_ip" {
  value = module.cloud_sql.private_ip
}

output "redis_host" {
  value = module.memorystore.host
}

output "artifact_registry_url" {
  value = module.artifact_registry.repository_url
}

output "delivery_url" {
  value = module.cloud_run.delivery_url
}

output "directus_url" {
  value = module.cloud_run.directus_url
}

output "cdn_ip" {
  value = module.cdn.load_balancer_ip
}
