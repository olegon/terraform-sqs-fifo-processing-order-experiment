import { DynamoDBClient, GetItemCommand } from "@aws-sdk/client-dynamodb";
import { SQSClient, SendMessageBatchCommand } from "@aws-sdk/client-sqs";

const { AWS_REGION, SQS_QUEUE_URL, DYNAMODB_TABLE_NAME } = process.env;

const sqsClient = new SQSClient({ region: AWS_REGION });
const dynamodbClient = new DynamoDBClient({ region: AWS_REGION });

// For better readability of logs
console.debug = () => {};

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
    const mySqsMessageGenerator = sqsMessageGenerator();
    const messages = mySqsMessageGenerator.generate(
        ...generateMessages()
    );

    while (messages.length > 0) {
        const batch = messages.splice(0, 10);

        const sendMessageCommand = new SendMessageBatchCommand({
            QueueUrl: SQS_QUEUE_URL,
            Entries: batch
        });

        console.debug('sendMessageCommand: %o', sendMessageCommand);

        const sendMessageResponse = await sqsClient.send(sendMessageCommand);

        console.debug('sendMessageResponse: %o', sendMessageResponse);
    }

    let verifyCounter = 0;
    const orderByMessage = mySqsMessageGenerator.getOrderByMessage();

    while (true) {
        const orderMyMessageEntries = Object.entries(orderByMessage);

        console.log();
        console.log('orderByMessage has %d items', orderMyMessageEntries.length);

        for (const [userId, count] of orderMyMessageEntries) {
            console.log('UserId %s = %d', userId, count);

            const eventCollection = await findEventCollection(userId);

            if (eventCollection == null)    {
                console.debug('User %s has no event collection', userId);
                continue;
            }


            let outOfOrder = false;

            for (let index = 0; index < eventCollection.rawEvents.length; index++) {
                const currentOrder = eventCollection.rawEvents[index].order;
                const expectedOrder = index + 1;

                if (currentOrder !== expectedOrder) {
                    outOfOrder = true;
                    console.error('User %s has wrong order of messages. Expected %d, but got %d', userId, expectedOrder, currentOrder);
                }
            }

            if (outOfOrder) continue;

            const lastOrder = eventCollection.rawEvents.at(-1)?.order;
            
            if (lastOrder == count) {
                console.info('User %s is verified', userId);

                delete orderByMessage[userId];
            }
        }

        if (++verifyCounter === 3) break;

        if (orderMyMessageEntries.length === 0) break;

        await new Promise(resolve => setTimeout(resolve, 15_000));
    }
}

function generateMessages(messageCount = 10_000) {
    const messages = [];

    for (let i = 0; i < messageCount; i++) {
        const userId = `user-${~~(Math.random() * 500)}`;

        messages.push({
            userId: userId,
            shouldFail: ['user-1', 'user-2'].includes(userId)
                ? Math.random() <= 0.2
                : false
        });
    }

    return messages;
}

function sqsMessageGenerator() {
    let totalOrder = 0;
    const orderByMesage = {};

    return {
        getOrderByMessage() {
            return { ...orderByMesage };
        },

        generate(...messages) {
            return messages.map(message => ({
                Id: `message-${totalOrder++}`,
                MessageGroupId: message.userId,
                MessageBody: JSON.stringify({
                    ...message,
                    order: orderByMesage[message.userId] = (orderByMesage[message.userId] || 0) + 1
                }, null, 4)
            }));
        }
    }
}

async function findEventCollection(userId) {
    const getItemCommand = new GetItemCommand({
        TableName: DYNAMODB_TABLE_NAME,
        Key: {
            pk: { S: `USER#${userId}` },
            sk: { S: `USER#${userId}` }
        }
    });

    console.debug('getItemCommand: %o', getItemCommand);

    const getItemResponse = await dynamodbClient.send(getItemCommand);

    console.debug('getItemResponse: %o', getItemResponse);

    if (getItemResponse.Item == null) return null;

    return {
        userId: getItemResponse.Item.userId.S,
        rawEvents: JSON.parse(getItemResponse.Item.rawEvents.S),
        version: parseInt(getItemResponse.Item.version.N, 10)
    };
}
