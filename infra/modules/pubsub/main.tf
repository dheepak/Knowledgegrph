# Pub/Sub topics + subscriptions with dead-letter topics, 7-day retention.

locals {
  topics = [
    "kg-entity-events",
    "kg-sync-results",
    "kg-rebuild-triggers",
    "kg-ai-jobs",
  ]
}

resource "google_pubsub_topic" "topics" {
  for_each = toset(local.topics)
  name     = each.value

  message_retention_duration = "604800s" # 7 days
}

resource "google_pubsub_topic" "dead_letter" {
  for_each = toset(local.topics)
  name     = "${each.value}-dlq"

  message_retention_duration = "604800s"
}

resource "google_pubsub_subscription" "bridge" {
  name  = "kg-bridge-sub"
  topic = google_pubsub_topic.topics["kg-entity-events"].id

  ack_deadline_seconds       = 30
  message_retention_duration = "604800s"

  dead_letter_policy {
    dead_letter_topic     = google_pubsub_topic.dead_letter["kg-entity-events"].id
    max_delivery_attempts = 5
  }

  retry_policy {
    minimum_backoff = "2s"
    maximum_backoff = "60s"
  }
}

resource "google_pubsub_subscription" "worker" {
  name  = "kg-worker-sub"
  topic = google_pubsub_topic.topics["kg-rebuild-triggers"].id

  ack_deadline_seconds       = 30
  message_retention_duration = "604800s"

  dead_letter_policy {
    dead_letter_topic     = google_pubsub_topic.dead_letter["kg-rebuild-triggers"].id
    max_delivery_attempts = 5
  }

  retry_policy {
    minimum_backoff = "2s"
    maximum_backoff = "60s"
  }
}
