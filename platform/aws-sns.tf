resource "aws_sns_topic" "simple_topic" {
  name                        = "terraform-dynamodb-transactional-outbox-simple-topic.fifo"
  fifo_topic                  = true
  content_based_deduplication = true
}
