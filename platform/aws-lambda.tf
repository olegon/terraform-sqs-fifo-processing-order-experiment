module "lambda_simple_service" {
  source  = "terraform-aws-modules/lambda/aws"
  version = ">= 8, < 9"

  function_name = "terraform-dynamodb-transactional-outbox-simple-service"
  handler       = "index.handler"
  runtime       = "nodejs24.x"
  publish       = true

  timeout     = 300
  memory_size = 128

  source_path = [
    "../lambdas/simple-service/index.mjs"
  ]

  environment_variables = {
    "DYNAMODB_TABLE_NAME" = aws_dynamodb_table.simple_table.name
  }

  # allowed_triggers = {
  #   PeriodicRule = {
  #     principal  = "events.amazonaws.com"
  #     source_arn = aws_cloudwatch_event_rule.periodic_rule.arn
  #   }
  # }

  cloudwatch_logs_retention_in_days = 7
  cloudwatch_logs_log_group_class   = "INFREQUENT_ACCESS"
}

module "lambda_simple_stream_processor" {
  source  = "terraform-aws-modules/lambda/aws"
  version = ">= 8, < 9"

  function_name = "terraform-dynamodb-transactional-outbox-simple-stream-processor"
  handler       = "index.handler"
  runtime       = "nodejs24.x"
  publish       = true

  timeout     = 300
  memory_size = 128

  source_path = [
    "../lambdas/simple-stream-processor/index.mjs"
  ]

  environment_variables = {
    "SNS_EVENTS_TOPIC_ARN" = aws_sns_topic.simple_topic.arn
  }

  event_source_mapping = {
    dynamodb_stream = {
      event_source_arn                   = aws_dynamodb_table.simple_table.stream_arn
      starting_position                  = "LATEST"
      maximum_batching_window_in_seconds = 15
      #   destination_arn_on_failure = aws_sqs_queue.failure.arn
      # filter_criteria = {
      #   pattern = jsonencode({
      #     eventName = ["MODIFY"]
      #     dynamodb = {
      #       NewImage = {
      #         "eventA" = {
      #           S = [{ exists = true}]
      #         }
      #         "eventB" = {
      #           S = [{ exists = true}]
      #         }
      #       }
      #     }
      #   })
      # }
    }
  }

  allowed_triggers = {
    dynamodb_stream = {
      principal  = "dynamodb.amazonaws.com"
      source_arn = aws_dynamodb_table.simple_table.stream_arn
    }
  }

  cloudwatch_logs_retention_in_days = 7
  # cloudwatch_logs_log_group_class   = "INFREQUENT_ACCESS"
  cloudwatch_logs_log_group_class = "STANDARD"

  attach_policy_json = true
  policy_json        = data.aws_iam_policy_document.lambda_simples_processor_additional_policies.json
}

data "aws_iam_policy_document" "lambda_simples_processor_additional_policies" {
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
