terraform {
  backend "s3" {
    bucket         = "105029661252-terraform-backend"
    key            = "olegon/terraform-dynamodb-transactional-outbox/platform.tfstate"
    dynamodb_table = "105029661252-terraform-backend"
    region         = "us-east-1"
  }
}

provider "aws" {
  region = var.aws_region
  default_tags {
    tags = {
      terraform = "true"
    }
  }
}

data "aws_caller_identity" "current" {}

data "aws_region" "current" {}
