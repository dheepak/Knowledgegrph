output "entity_events_topic" {
  value = google_pubsub_topic.topics["kg-entity-events"].id
}

output "rebuild_triggers_topic" {
  value = google_pubsub_topic.topics["kg-rebuild-triggers"].id
}

output "bridge_subscription" {
  value = google_pubsub_subscription.bridge.id
}

output "worker_subscription" {
  value = google_pubsub_subscription.worker.id
}
