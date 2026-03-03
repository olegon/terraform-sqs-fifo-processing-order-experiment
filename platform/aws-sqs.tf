resource "aws_sqs_queue" "siple_fifo_queue" {
  name                        = "terraform-sqs-fifo-processing-order.fifo"
  fifo_queue                  = true
  content_based_deduplication = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.siple_fifo_queue_dlq.arn
    maxReceiveCount     = 10
  })
}

resource "aws_sqs_queue" "siple_fifo_queue_dlq" {
  name                        = "terraform-sqs-fifo-processing-order-dlq.fifo"
  fifo_queue                  = true
  content_based_deduplication = true
}

resource "aws_sqs_queue_redrive_allow_policy" "siple_fifo_queue_redrive_allow_policy" {
  queue_url = aws_sqs_queue.siple_fifo_queue_dlq.id

  redrive_allow_policy = jsonencode({
    redrivePermission = "byQueue",
    sourceQueueArns   = [aws_sqs_queue.siple_fifo_queue.arn]
  })
}
