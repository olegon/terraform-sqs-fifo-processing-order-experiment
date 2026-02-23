import { SQSClient, SendMessageBatchCommand } from "@aws-sdk/client-sqs";

const { AWS_REGION, QUEUE_URL } = process.env;

const sqsClient = new SQSClient({ region: AWS_REGION });

export const handler = async (event) => {
    try {
        console.info('event: %o', event);

        const response = await internalHandler(event);

        console.info('response: %o', response);

        return response;
    }
    catch (e) {
        console.error(e);

        return null;
    }
};

async function internalHandler(event) {
    const messages = [
        {
            Id: 'message-1',
            MessageGroupId: 'user-123',
            MessageBody: JSON.stringify({
                userId: 'user-123',
                order: 1,
                shouldFail: false
            })
        }
    ];

    const sendMessageCommand = new SendMessageBatchCommand({
        QueueUrl: QUEUE_URL,
        Entries: messages
    });

    console.debug('sendMessageCommand: %o', sendMessageCommand);

    const sendMessageResponse = await sqsClient.send(sendMessageCommand);

    console.debug('sendMessageResponse: %o', sendMessageResponse);
}
