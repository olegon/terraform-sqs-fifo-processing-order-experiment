resource "aws_dynamodb_table" "simple_table" {
  name = "terraform-sqs-fifo-processing-order-simple-table"

  attribute {
    name = "pk"
    type = "S"
  }

  attribute {
    name = "sk"
    type = "S"
  }

  hash_key  = "pk"
  range_key = "sk"

  billing_mode = "PAY_PER_REQUEST"
}