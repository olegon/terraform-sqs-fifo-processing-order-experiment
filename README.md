# Terraform SQS FIFO Processing Order Experiment

## Overview

This repository is an **experiment** that demonstrates how AWS SQS FIFO (First-In-First-Out) queues guarantee message ordering within message groups. It showcases the behavior of SQS FIFO with Lambda producers and consumers, particularly focusing on partition order semantics and the behavior when messages fail to be consumed.

## Architecture

The experiment implements the following AWS service architecture:

```
┌─────────────────────────────────────────┐
│   Lambda Producer                       │
│   - Sends messages to SQS FIFO          │
│   - Each message has a MessageGroupId   │
└────────────────┬──────────────────────┘
                 │
                 ▼
    ┌────────────────────────┐
    │   SQS FIFO Queue       │
    │ - MessageGroupId (PK)  │
    │ - DeduplicationId      │
    └────────────┬───────────┘
                 │
                 ▼
    ┌────────────────────────┐
    │   Lambda Consumer      │
    │ - Processes messages   │
    │   in partition order   │
    └────────────┬───────────┘
                 │
        ┌────────┴──────────┐
        │                   │
        ▼                   ▼
    ┌────────┐          ┌─────────┐
    │ Success│          │   DLQ   │
    │        │          │(if error)
    └────────┘          └─────────┘
```

## Key Concepts

### Message Group ID (Partition)
- Each message in SQS FIFO must have a `MessageGroupId`
- Messages with the **same MessageGroupId** are processed in **strict order**
- Messages with **different MessageGroupIds** can be processed in parallel
- There is **partition order**, not global order across all messages

### Processing Semantics
- ✅ Messages within a partition are delivered in order (FIFO)
- ❌ If message N fails to be processed, message N+1 **will NOT be consumed** until:
  - Message N is successfully processed, OR
  - Message N is moved to a Dead Letter Queue (DLQ)
- This is the blocking behavior of SQS FIFO

## Components

### Lambdas

- **[simple-producer](lambdas/simple-producer/index.mjs)**: Sends messages to SQS FIFO with specific MessageGroupIds
- **[simple-consumer](lambdas/simple-consumer/index.mjs)**: Consumes messages from SQS FIFO and processes them in order

### Infrastructure (Terraform)

- **[SQS FIFO Queue](platform/aws-sqs.tf)**: Configured with MessageGroupId deduplication
- **[Dead Letter Queue (DLQ)](platform/aws-sqs.tf)**: Receives messages after max receive attempts
- **[Lambda Functions](platform/aws-lambda.tf)**: Event source mappings and IAM permissions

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

### Running the Experiment

1. **Start the consumer** (waits for messages):

```bash
cd lambdas/simple-consumer
npm install
npm start
```

2. **In another terminal, run the producer** (sends messages):

```bash
cd lambdas/simple-producer
npm install
npm start
```

## Experiment Behavior

The experiment demonstrates:

1. **Ordered Processing**: Messages from the same MessageGroupId are processed in the order they were sent
2. **Partition Isolation**: Different MessageGroupIds can be processed independently and in parallel
3. **Blocking on Failure**: If a message fails to process, subsequent messages in the same partition are blocked
4. **DLQ Recovery**: Moving a failed message to DLQ unblocks the partition for subsequent messages

## Example Scenario

```
Producer sends:
- Message 1 (GroupId: "user-123") → Success ✓
- Message 2 (GroupId: "user-123") → Error ✗
- Message 3 (GroupId: "user-123") → Blocked (waiting for Message 2)

Result:
- Message 2 is retried and eventually goes to DLQ
- Message 3 is then consumed and processed
```

## License

MIT