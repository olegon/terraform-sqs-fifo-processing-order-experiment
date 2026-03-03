import { DynamoDBClient, GetItemCommand, PutItemCommand } from "@aws-sdk/client-dynamodb";

const { AWS_REGION, DYNAMODB_TABLE_NAME } = process.env;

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

        throw e;
    }
};

async function internalHandler(event) {
    for (const record of event.Records) {
        const messageBody = JSON.parse(record.body);

        console.info('messageBody: %o', messageBody);

        if (messageBody.shouldFail) {
            throw new Error('Message processing failed');
        }
        
        const findEventResponse = await findEventCollection(messageBody.userId);

        console.info('findEventResponse: %o', findEventResponse);

        const saveEventResponse = await saveEventCollection({
            userId: messageBody.userId,
            rawEvents: findEventResponse
                ? [...findEventResponse.rawEvents, messageBody]
                : [messageBody],
            version: findEventResponse
                ? findEventResponse.version
                : 0
        });

        console.info('saveEventResponse: %o', saveEventResponse);
    }
    
    return null;
}

async function saveEventCollection(eventCollection) {
    const currentVersion = eventCollection.version || 0;
    const nextVersion = currentVersion + 1;

    const putItemCommand = new PutItemCommand({
        TableName: DYNAMODB_TABLE_NAME,
        Item: {
            pk: { S: `USER#${eventCollection.userId}` },
            sk: { S: `USER#${eventCollection.userId}` },
            userId: { S: eventCollection.userId },
            rawEvents: { S: JSON.stringify(eventCollection.rawEvents, null, 4) },
            version: { N: `${nextVersion}` }
        },
        ConditionExpression: 'attribute_not_exists(pk) OR version = :expectedVersion',
        ExpressionAttributeValues: {
            ':expectedVersion': { N: `${currentVersion}` }
        }
    });

    console.debug('putItemCommand: %o', putItemCommand);

    const putItemResponse = await dynamodbClient.send(putItemCommand);

    console.debug('putItemResponse: %o', putItemResponse);

    return {
        ...eventCollection,
        version: nextVersion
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