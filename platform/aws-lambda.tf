module "lambda_simple_producer" {
  source  = "terraform-aws-modules/lambda/aws"
  version = ">= 8, < 9"

  function_name = "terraform-sqs-fifo-processing-order-simple-producer"
  handler       = "index.handler"
  runtime       = "nodejs24.x"
  publish       = true

  timeout     = 900
  memory_size = 128

  source_path = [
    "../lambdas/simple-producer/index.mjs"
  ]

  environment_variables = {
    "DYNAMODB_TABLE_NAME" = aws_dynamodb_table.simple_table.name
    "SQS_QUEUE_URL" = aws_sqs_queue.siple_fifo_queue.url
  }

  cloudwatch_logs_retention_in_days = 7
  cloudwatch_logs_log_group_class   = "INFREQUENT_ACCESS"

  attach_policy_json = true
  policy_json        = data.aws_iam_policy_document.lambda_simple_producer.json
}

data "aws_iam_policy_document" "lambda_simple_producer" {
  statement {
    effect = "Allow"

    actions = [
      "sqs:GetQueueAttributes",
      "sqs:SendMessage"
    ]

    resources = [
      aws_sqs_queue.siple_fifo_queue.arn
    ]
  }

  statement {
    effect = "Allow"

    actions = [
      "dynamodb:GetItem",
      "dynamodb:Query"
    ]

    resources = [
      aws_dynamodb_table.simple_table.arn
    ]
  }
}

module "lambda_simple_consumer" {
  source  = "terraform-aws-modules/lambda/aws"
  version = ">= 8, < 9"

  function_name = "terraform-sqs-fifo-processing-order-simple-consumer"
  handler       = "index.handler"
  runtime       = "nodejs24.x"
  publish       = true

  timeout     = 30
  memory_size = 128

  source_path = [
    "../lambdas/simple-consumer/index.mjs"
  ]

  environment_variables = {
    "DYNAMODB_TABLE_NAME" = aws_dynamodb_table.simple_table.name
  }

  event_source_mapping = {
    sqs_queue = {
      event_source_arn = aws_sqs_queue.siple_fifo_queue.arn
      batch_size       = 1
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
      "sqs:GetQueueAttributes",
      "sqs:ReceiveMessage",
      "sqs:DeleteMessage"
    ]

    resources = [
      aws_sqs_queue.siple_fifo_queue.arn
    ]
  }

  statement {
    effect = "Allow"

    actions = [
      "dynamodb:PutItem",
      "dynamodb:UpdateItem",
      "dynamodb:GetItem",
      "dynamodb:Query"
    ]

    resources = [
      aws_dynamodb_table.simple_table.arn
    ]
  }
}
