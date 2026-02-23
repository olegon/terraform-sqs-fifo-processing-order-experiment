import { DynamoDBClient, GetItemCommand, PutItemCommand } from "@aws-sdk/client-dynamodb";

const { AWS_REGION, DYNAMODB_TABLE_NAME } = process.env;

const dynamodbClient = new DynamoDBClient({ region: AWS_REGION });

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
    // const userInDatabase = await findUser('user-123');

    const userCreated = await saveUserAndPublishEvents(
        {
            username: 'user-123',
            email: 'user123@example.com'
        },
        [
            {
                id: 'b71e9587-bb33-42a7-93a0-03f9d27e9164',
                partitionKey: 'user-123',
                type: 'UserCreated',
                payload: {
                    username: 'user-123',
                    email: 'user123@example.com'
                }
            }
        ]
    );

    console.info('userCreated: %o', userCreated);

    const userUpdated = await saveUserAndPublishEvents(
        {
            ...userCreated,
            email: 'user123+example@example.com'
        },
        [
            {
                id: 'db875223-ada1-4b9a-95c9-3e74f74ba8084',
                partitionKey: 'user-123',
                type: 'UserUpdated',
                payload: {
                    username: 'user-123',
                    email: 'user123+example@example.com'
                }
            }
        ]
    );

    console.info('userUpdated: %o', userUpdated);

    return null;
}

async function saveUserAndPublishEvents(user, events = []) {
    const currentVersion = user.version || 0;
    const nextVersion = currentVersion + 1;

    const putItemCommand = new PutItemCommand({
        TableName: DYNAMODB_TABLE_NAME,
        Item: {
            pk: { S: `USER#${user.username}` },
            sk: { S: `USER#${user.username}` },
            username: { S: user.username },
            email: { S: user.email },
            version: { N: `${nextVersion}` },
            events: { S: JSON.stringify(events) }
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
        ...user,
        version: nextVersion
    }
}

async function findUser(username) {
    const getItemCommand = new GetItemCommand({
        TableName: DYNAMODB_TABLE_NAME,
        Key: {
            pk: { S: `USER#${username}` },
            sk: { S: `USER#${username}` }
        }
    });

    console.debug('getItemCommand: %o', getItemCommand);

    const getItemResponse = await dynamodbClient.send(getItemCommand);

    console.debug('getItemResponse: %o', getItemResponse);

    if (getItemResponse.Item == null) return null;

    return {
        username: getItemResponse.Item.username.S,
        name: getItemResponse.Item.name.S,
        version: parseInt(getItemResponse.Item.version.N, 10)
    };
}