require('dotenv').config({ path: '../.env' });
const { DynamoDBClient, UpdateTableCommand, DescribeTableCommand } = require('@aws-sdk/client-dynamodb');

const client = new DynamoDBClient({
    region: process.env.AWS_REGION || 'us-east-1',
});

const TABLES_TO_INDEX = [
    'CPIS_Notes',
    'CPIS_Chats',
    'CPIS_Flashcards',
    'CPIS_KnowledgeBase',
    'CPIS_Feedback',
    'CPIS_Quizzes'
];

async function hasUserIdIndex(tableName) {
    try {
        const data = await client.send(new DescribeTableCommand({ TableName: tableName }));
        const indexes = data.Table.GlobalSecondaryIndexes || [];
        return indexes.some(idx => idx.IndexName === 'UserIdIndex');
    } catch (e) {
        console.error(`Error describing table ${tableName}:`, e.message);
        return false;
    }
}

async function addIndexToTable(tableName) {
    try {
        console.log(`Checking table: ${tableName}`);
        const exists = await hasUserIdIndex(tableName);

        if (exists) {
            console.log(`✅ Table ${tableName} already has UserIdIndex.`);
            return;
        }

        console.log(`⏳ Adding UserIdIndex to ${tableName}...`);

        const command = new UpdateTableCommand({
            TableName: tableName,
            AttributeDefinitions: [
                { AttributeName: 'userId', AttributeType: 'S' }
            ],
            GlobalSecondaryIndexUpdates: [
                {
                    Create: {
                        IndexName: 'UserIdIndex',
                        KeySchema: [
                            { AttributeName: 'userId', KeyType: 'HASH' }
                        ],
                        Projection: {
                            ProjectionType: 'ALL'
                        }
                    }
                }
            ]
        });

        await client.send(command);
        console.log(`✅ successfully started adding UserIdIndex to ${tableName}`);
    } catch (error) {
        console.error(`❌ Failed to update ${tableName}:`, error.message);
    }
}

async function runMigration() {
    console.log('🚀 Starting DynamoDB GSI Migration...');
    for (const table of TABLES_TO_INDEX) {
        await addIndexToTable(table);
        // Wait briefly to avoid throttling
        await new Promise(resolve => setTimeout(resolve, 1000));
    }
    console.log('🎉 Migration scripts finished executing. Note that AWS takes a few minutes to build indexes in the background.');
}

runMigration();
