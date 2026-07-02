# Uptime checks, alert policies, BigQuery log sink, and platform dashboard.

resource "google_monitoring_notification_channel" "email" {
  display_name = "KG-CMS Alerts"
  type         = "email"

  labels = {
    email_address = var.alert_email
  }
}

resource "google_monitoring_uptime_check_config" "service" {
  for_each = toset(var.service_names)

  display_name = "uptime-${each.value}"
  timeout      = "10s"
  period       = "60s"

  http_check {
    path         = "/health"
    port         = 443
    use_ssl      = true
    validate_ssl = true
  }

  monitored_resource {
    type = "uptime_url"
    labels = {
      project_id = var.project_id
      host       = "${each.value}-placeholder.a.run.app"
    }
  }
}

resource "google_monitoring_alert_policy" "latency" {
  display_name = "Cloud Run P99 latency > 500ms"
  combiner     = "OR"

  conditions {
    display_name = "P99 request latency"
    condition_threshold {
      filter          = "resource.type = \"cloud_run_revision\" AND metric.type = \"run.googleapis.com/request_latencies\""
      comparison      = "COMPARISON_GT"
      threshold_value = 500
      duration        = "300s"

      aggregations {
        alignment_period   = "300s"
        per_series_aligner = "ALIGN_PERCENTILE_99"
      }
    }
  }

  notification_channels = [google_monitoring_notification_channel.email.id]
}

resource "google_monitoring_alert_policy" "error_rate" {
  display_name = "Cloud Run error rate > 1%"
  combiner     = "OR"

  conditions {
    display_name = "5xx ratio"
    condition_threshold {
      filter          = "resource.type = \"cloud_run_revision\" AND metric.type = \"run.googleapis.com/request_count\" AND metric.labels.response_code_class = \"5xx\""
      comparison      = "COMPARISON_GT"
      threshold_value = 0.01
      duration        = "300s"

      aggregations {
        alignment_period   = "300s"
        per_series_aligner = "ALIGN_RATE"
      }
    }
  }

  notification_channels = [google_monitoring_notification_channel.email.id]
}

resource "google_bigquery_dataset" "logs" {
  dataset_id                 = "kg_cms_logs"
  location                   = "US"
  delete_contents_on_destroy = false
}

resource "google_logging_project_sink" "bigquery" {
  name        = "kg-cms-logs-to-bq"
  destination = "bigquery.googleapis.com/projects/${var.project_id}/datasets/${google_bigquery_dataset.logs.dataset_id}"
  filter      = "resource.type = \"cloud_run_revision\""

  unique_writer_identity = true

  bigquery_options {
    use_partitioned_tables = true
  }
}

resource "google_monitoring_dashboard" "platform" {
  dashboard_json = jsonencode({
    displayName = "KG-CMS Platform"
    mosaicLayout = {
      columns = 12
      tiles = [
        {
          width  = 6
          height = 4
          widget = {
            title = "Graph sync lag (custom metric)"
            xyChart = {
              dataSets = [{
                timeSeriesQuery = {
                  timeSeriesFilter = {
                    filter = "metric.type = \"custom.googleapis.com/kg/sync_lag_seconds\""
                  }
                }
              }]
            }
          }
        },
        {
          xPos   = 6
          width  = 6
          height = 4
          widget = {
            title = "Cache hit rate"
            xyChart = {
              dataSets = [{
                timeSeriesQuery = {
                  timeSeriesFilter = {
                    filter = "metric.type = \"custom.googleapis.com/kg/cache_hit_rate\""
                  }
                }
              }]
            }
          }
        },
        {
          yPos   = 4
          width  = 6
          height = 4
          widget = {
            title = "Entity publish rate"
            xyChart = {
              dataSets = [{
                timeSeriesQuery = {
                  timeSeriesFilter = {
                    filter = "metric.type = \"custom.googleapis.com/kg/entity_publish_count\""
                  }
                }
              }]
            }
          }
        }
      ]
    }
  })
}
