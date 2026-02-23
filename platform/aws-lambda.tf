module "lambda_simple_producer" {
  source  = "terraform-aws-modules/lambda/aws"
  version = ">= 8, < 9"

  function_name = "terraform-sqs-fifo-processing-order-simple-producer"
  handler       = "index.handler"
  runtime       = "nodejs24.x"
  publish       = true

  timeout     = 300
  memory_size = 128

  source_path = [
    "../lambdas/simple-producer/index.mjs"
  ]

  environment_variables = {
    "QUEUE_URL" = aws_sqs_queue.siple_fifo_queue.url
  }

  cloudwatch_logs_retention_in_days = 7
  cloudwatch_logs_log_group_class   = "INFREQUENT_ACCESS"
}

module "lambda_simple_consumer" {
  source  = "terraform-aws-modules/lambda/aws"
  version = ">= 8, < 9"

  function_name = "terraform-sqs-fifo-processing-order-simple-consumer"
  handler       = "index.handler"
  runtime       = "nodejs24.x"
  publish       = true

  timeout     = 300
  memory_size = 128

  source_path = [
    "../lambdas/simple-consumer/index.mjs"
  ]

  event_source_mapping = {
    sqs_queue = {
      event_source_arn                   = aws_sqs_queue.siple_fifo_queue.arn
      starting_position                  = "LATEST"
      maximum_batching_window_in_seconds = 15
    }
  }

  allowed_triggers = {
    sqs_queue = {
      principal  = "sqs.amazonaws.com"
      source_arn = aws_sqs_queue.siple_fifo_queue.arn
    }
  }

  cloudwatch_logs_retention_in_days = 7
  cloudwatch_logs_log_group_class   = "INFREQUENT_ACCESS"

  attach_policy_json = true
  policy_json        = data.aws_iam_policy_document.lambda_simple_consumer.json
}

data "aws_iam_policy_document" "lambda_simple_consumer" {
  statement {
    effect = "Allow"

    actions = [
      "dynamodb:DescribeStream",
      "dynamodb:GetRecords",
      "dynamodb:GetShardIterator",
      "dynamodb:ListStreams"
    ]

    resources = [
      aws_dynamodb_table.simple_table.stream_arn
    ]
  }

  statement {
    effect = "Allow"

    actions = [
      "sns:Publish",
    ]

    resources = [
      aws_sns_topic.simple_topic.arn
    ]
  }
}
