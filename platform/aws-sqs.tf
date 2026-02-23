resource "aws_sqs_queue" "siple_fifo_queue" {
  name                        = "terraform-sqs-fifo-processing-order.fifo"
  fifo_queue                  = true
  content_based_deduplication = true
}
