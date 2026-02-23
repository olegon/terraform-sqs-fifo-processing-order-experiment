# Terraform DynamoDB Transactional Outbox

## Overview

This repository is a **Proof of Concept (POC)** that demonstrates a transactional outbox pattern implementation using AWS services. It showcases how to reliably publish domain events from a service using DynamoDB, DynamoDB Streams, Lambda, SNS FIFO, and SQS FIFO.

## Architecture

The POC implements the following AWS service architecture:

```
┌─────────────────────────────────────────────────────────────────┐
│ Simple Service Lambda                                           │
│ - Writes user data to DynamoDB                                  │
│ - Stores domain events in the same transaction                  │
└────────────────────┬────────────────────────────────────────────┘
                     │
                     ▼
        ┌────────────────────────┐
        │   DynamoDB Table       │
        │  (Simple Table)         │
        │  - Partition Key: pk    │
        │  - Sort Key: sk         │
        │  - Streams: Enabled     │
        └────────────┬────────────┘
                     │
                     ▼
        ┌────────────────────────┐
        │  DynamoDB Streams      │
        │  (NEW_AND_OLD_IMAGES)  │
        └────────────┬────────────┘
                     │
                     ▼
    ┌────────────────────────────────┐
    │ Stream Processor Lambda        │
    │ - Reads DynamoDB Stream events │
    │ - Publishes to SNS FIFO        │
    └────────────┬───────────────────┘
                 │
                 ▼
    ┌────────────────────────────────┐
    │   SNS FIFO Topic               │
    │ (Simple Topic)                 │
    │ - Content Deduplication        │
    └────────┬───────────────┬───────┘
             │               │
      ┌──────▼─────┐   ┌─────▼──────┐
      │  SQS FIFO  │   │  SQS FIFO  │
      │ (User      │   │ (User      │
      │  Created)  │   │  Updated)  │
      └────────────┘   └────────────┘
```

## Key Components

### Lambdas

- **[simple-service](lambdas/simple-service/index.mjs)**: Creates and updates users with associated domain events in DynamoDB atomically
- **[simple-stream-processor](lambdas/simple-stream-processor/index.mjs)**: Processes DynamoDB Stream events and publishes them to SNS FIFO

### Infrastructure (Terraform)

- **[DynamoDB Table](platform/aws-dynamodb.tf)**: Stores user data with an event outbox column and enables streams
- **[SNS FIFO Topic](platform/aws-sns.tf)**: Routes domain events with deduplication and ordering guarantees
- **[SQS FIFO Queues](platform/aws-sqs.tf)**: Two separate queues for `UserCreated` and `UserUpdated` events with topic subscriptions and filter policies
- **[Lambda Functions](platform/aws-lambda.tf)**: Provisioned with appropriate IAM permissions and event source mappings

## Getting Started

### Prerequisites

- Terraform >= 1.0
- AWS CLI configured with appropriate credentials
- Node.js >= 18

### Deployment

```bash
cd platform
terraform init
terraform plan
terraform apply
```

### Local Testing

Test the simple service locally:

```bash
cd lambdas/simple-service
npm install
npm start
```

## How It Works

1. **Service writes event and data atomically**: The simple-service Lambda writes both user data and domain events to DynamoDB in a single transaction
2. **Stream detection**: DynamoDB Streams captures the write event
3. **Event processing**: The stream-processor Lambda reads the stream record and extracts domain events
4. **Event publishing**: Domain events are published to SNS FIFO with:
   - Deduplication ID: Event ID
   - Message Group ID: Event partition key
   - Message attributes: Event type for filtering
5. **Event routing**: SNS delivers messages to subscribed SQS FIFO queues based on event type filter policies
6. **Guaranteed delivery**: FIFO queues ensure exactly-once processing and ordering per partition key

## Benefits of This Pattern

- ✅ **Atomicity**: Events and data are saved in a single transaction
- ✅ **Reliability**: No events are lost even if the publisher crashes
- ✅ **Ordering**: FIFO guarantees maintain event order per aggregate
- ✅ **Deduplication**: Built-in deduplication prevents duplicate event processing
- ✅ **Scalability**: Decouples event publication from event consumption

## License

MIT