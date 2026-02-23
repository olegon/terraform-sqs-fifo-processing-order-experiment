import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";

const { AWS_REGION, SNS_EVENTS_TOPIC_ARN } = process.env;

const snsClient = new SNSClient({ region: AWS_REGION });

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
    for (const record of (event.Records || [])) {
        try {
            const jsonEvent = record.dynamodb?.NewImage?.events?.S;

            console.log(`jsonEvent: %s`, jsonEvent);

            if (jsonEvent == null) continue;

            for (const domainEvent of JSON.parse(jsonEvent)) {
                try {
                    console.log(`domainEvent: %o`, domainEvent);

                    if (domainEvent.id == null) throw new Error("Domain event id is missing");

                    if (domainEvent.partitionKey == null) throw new Error("Domain event partitionKey is missing");

                    if (domainEvent.type == null) throw new Error("Domain event type is missing");

                    const publishCommand = new PublishCommand({
                        TopicArn: SNS_EVENTS_TOPIC_ARN,
                        Message: JSON.stringify(domainEvent),
                        MessageDeduplicationId: domainEvent.id,
                        MessageGroupId: domainEvent.partitionKey,
                        MessageAttributes: {
                            'EventType': {
                                DataType: "String",
                                StringValue: domainEvent.type
                            }
                        }
                    })

                    console.debug('publishCommand: %o', publishCommand);

                    const publishCommandResponse = await snsClient.send(publishCommand);

                    console.debug('publishCommandResponse: %o', publishCommandResponse);
                } catch (error) {
                    console.error('Error processing domain event: %o', error);
                }

            }
        } catch (error) {
            console.error('Error processing record: %o', error);
        }

    }

    return null;
}
