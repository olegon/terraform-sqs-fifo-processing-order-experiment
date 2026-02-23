data "aws_iam_policy_document" "simple_sns_to_sqs_policy_document" {
  statement {
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["sns.amazonaws.com"]
    }

    actions = [
      "SQS:SendMessage",
    ]

    resources = [
      "*",
    ]

    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"

      values = [
        aws_sns_topic.simple_topic.arn
      ]
    }
  }
}

resource "aws_sqs_queue" "simple_user_created" {
  name                        = "terraform-dynamodb-transactional-outbox-simple-user-created.fifo"
  fifo_queue                  = true
  content_based_deduplication = true
  policy                      = data.aws_iam_policy_document.simple_sns_to_sqs_policy_document.json
}

resource "aws_sns_topic_subscription" "simple_user_created" {
  topic_arn            = aws_sns_topic.simple_topic.arn
  protocol             = "sqs"
  endpoint             = aws_sqs_queue.simple_user_created.arn
  raw_message_delivery = true
  filter_policy = jsonencode({
    EventType = ["UserCreated"]
  })
}

resource "aws_sqs_queue" "simple_user_updated" {
  name                        = "terraform-dynamodb-transactional-outbox-simple-user-updated.fifo"
  fifo_queue                  = true
  content_based_deduplication = true
  policy                      = data.aws_iam_policy_document.simple_sns_to_sqs_policy_document.json
}

resource "aws_sns_topic_subscription" "simple_user_updated" {
  topic_arn            = aws_sns_topic.simple_topic.arn
  protocol             = "sqs"
  endpoint             = aws_sqs_queue.simple_user_updated.arn
  raw_message_delivery = true
  filter_policy = jsonencode({
    EventType = ["UserUpdated"]
  })
}
