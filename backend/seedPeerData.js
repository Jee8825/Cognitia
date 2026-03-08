/**
 * Synthetic Data Generator for CPIS Peer Insights Scalability Testing
 * Generates 60+ users, chats, peer posts, ratings, and comments
 * 
 * Run: node seedPeerData.js
 */
require('dotenv').config();
const { DynamoDBClient, PutItemCommand, ScanCommand } = require('@aws-sdk/client-dynamodb');

const client = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });

// ── Config ─────────────────────────────────────────────────────────
const NUM_USERS = 65;
const CHATS_PER_USER = { min: 2, max: 12 };
const MSGS_PER_CHAT = { min: 3, max: 20 };
const PEER_POSTS_TOTAL = 80;
const RATINGS_PER_POST = { min: 0, max: 15 };
const COMMENTS_PER_POST = { min: 0, max: 8 };

// ── Data pools ─────────────────────────────────────────────────────
const firstNames = ['Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Ayaan', 'Krishna', 'Ishaan',
    'Ananya', 'Diya', 'Saanvi', 'Aanya', 'Aadhya', 'Priya', 'Isha', 'Kavya', 'Mira', 'Riya',
    'Rohan', 'Karan', 'Vikram', 'Nikhil', 'Rahul', 'Amit', 'Suresh', 'Deepak', 'Manish', 'Rajesh',
    'Sneha', 'Neha', 'Pooja', 'Meera', 'Tanvi', 'Simran', 'Shruti', 'Nisha', 'Lata', 'Geeta',
    'Dev', 'Harsh', 'Kunal', 'Akash', 'Pranav', 'Varun', 'Tarun', 'Mohit', 'Sameer', 'Tushar',
    'Rina', 'Swati', 'Pallavi', 'Ankita', 'Rashmi', 'Jaya', 'Sunita', 'Rekha', 'Bhavna', 'Divya',
    'Gaurav', 'Siddharth', 'Ashwin', 'Naveen', 'Vishal'];

const topics = [
    'Python Basics', 'React Hooks', 'Data Structures', 'Machine Learning', 'Node.js API',
    'CSS Grid Layout', 'MongoDB Queries', 'Docker Containers', 'AWS Lambda', 'Git Branching',
    'SQL Joins', 'TypeScript Types', 'REST API Design', 'GraphQL Queries', 'WebSocket Chat',
    'Binary Search', 'Linked Lists', 'Dynamic Programming', 'System Design', 'Microservices',
    'Redux State', 'Testing React', 'CI/CD Pipeline', 'Kubernetes Pods', 'Redis Caching',
    'OAuth Flow', 'JWT Auth', 'Regex Patterns', 'Recursion Basics', 'OOP Principles',
    'Neural Networks', 'TensorFlow Basics', 'Pandas DataFrame', 'NumPy Arrays', 'Sorting Algorithms',
    'Hash Tables', 'Graph Algorithms', 'Tree Traversal', 'Stack Queue', 'Heap Priority'
];

const postTitles = [
    'How I Finally Understood Recursion', 'Quick Guide to React useEffect', 'My Notes on Binary Search Trees',
    'Understanding Async/Await in JavaScript', 'Docker vs Kubernetes Explained', 'Top 10 VS Code Extensions',
    'Why TypeScript Changed My Life', 'Getting Started with AWS Lambda', 'MongoDB vs PostgreSQL Comparison',
    'Clean Code Principles I Follow', 'My Machine Learning Study Plan', 'Understanding Big O Notation',
    'How to Debug Node.js Apps', 'CSS Flexbox vs Grid - When to Use', 'Mastering Git Rebase',
    'State Management in React 2025', 'Python List Comprehensions Tips', 'API Design Best Practices',
    'My Experience with GraphQL', 'Understanding WebSockets', 'JWT Authentication Explained',
    'How I Passed My Coding Interview', 'Dynamic Programming Made Easy', 'System Design Interview Tips',
    'Testing Strategies for Frontend', 'Building REST APIs with Express', 'Understanding Closures in JS',
    'Python Decorators Tutorial', 'React Performance Optimization', 'Database Indexing Explained',
    'Intro to Neural Networks', 'Redis Caching Strategies', 'OAuth 2.0 Flow Explained',
    'CI/CD Pipeline Setup Guide', 'Microservices Architecture Tips', 'Understanding Event Loop in Node',
    'CSS Animation Techniques', 'React Custom Hooks Guide', 'SQL Query Optimization Tips',
    'Building a Chat App with WebSockets', 'Understanding Promises in JS', 'Docker Compose Tutorial',
    'Kubernetes for Beginners', 'Cloud Computing Fundamentals', 'Data Structures Cheat Sheet',
    'Responsive Design Patterns', 'GraphQL vs REST Comparison', 'How I Learn New Technologies',
    'Frontend Testing with Cypress', 'Backend Architecture Patterns', 'NoSQL Database Design',
    'Understanding Prototypal Inheritance', 'Functional Programming in JS', 'React Server Components',
    'Building Scalable APIs', 'Understanding TCP/IP Basics', 'Web Security Best Practices',
    'Agile Development Practices', 'Code Review Best Practices', 'DevOps Culture Explained',
    'Containerization Benefits', 'Serverless Architecture Guide', 'Understanding Design Patterns',
    'Data Modeling Best Practices', 'API Gateway Patterns', 'Event-Driven Architecture',
    'Understanding Load Balancing', 'Caching Strategies Deep Dive', 'Monitoring and Observability',
    'Infrastructure as Code Tips', 'Continuous Deployment Strategies', 'Understanding Service Mesh',
    'Building Resilient Systems', 'Database Migration Strategies', 'Performance Testing Guide',
    'Security in Microservices', 'Understanding CAP Theorem', 'Distributed Systems Basics'
];

const postContents = [
    "So I've been struggling with recursion for months, and it finally clicked when I started thinking about it as a stack of function calls. The key insight is that every recursive function needs a base case and a recursive step. Start with simple examples like factorial and fibonacci before moving to tree traversals.",
    "React's useEffect hook can be tricky. Remember: no dependency array = runs every render, empty array = runs once, array with values = runs when those values change. Always clean up subscriptions and timers in the return function!",
    "Binary search is O(log n) because we halve the search space each time. The prerequisite is that the array must be sorted. Common pitfall: calculating mid as (left + right) / 2 can overflow - use left + (right - left) / 2 instead.",
    "Async/await is syntactic sugar over promises. The key thing to remember is that await pauses the async function execution, not the entire thread. Error handling with try/catch makes the code much cleaner than .then().catch() chains.",
    "Docker containers are like lightweight VMs but share the host OS kernel. Kubernetes orchestrates multiple containers across nodes. Use Docker for development consistency, Kubernetes for production scaling.",
    "The SOLID principles have transformed how I write code. Single Responsibility and Dependency Inversion are the most impactful in my experience. Start applying them one at a time to existing code.",
    "TypeScript catches so many bugs at compile time that would only surface at runtime in JavaScript. The learning curve is worth it. Start with strict mode from day one - trust me.",
    "Big O notation measures algorithm efficiency as input grows. O(1) < O(log n) < O(n) < O(n log n) < O(n²). Space complexity matters too - sometimes you trade memory for speed.",
    "When designing REST APIs, use nouns for endpoints, HTTP methods for actions. GET /users (list), POST /users (create), GET /users/:id (read), PUT /users/:id (update), DELETE /users/:id (delete).",
    "Machine Learning starts with understanding your data. Spend 80% of time on data preprocessing and feature engineering. Model selection is important but clean data matters more.",
    "CSS Grid is for 2D layouts, Flexbox is for 1D. Use Grid for page layouts and Flexbox for component-level alignment. They work great together!",
    "Git rebase creates a cleaner history than merge but never rebase shared branches. Interactive rebase (git rebase -i) is amazing for cleaning up commits before pushing.",
    "Dynamic programming breaks down complex problems into overlapping subproblems. Start by identifying the recurrence relation, then decide between top-down (memoization) or bottom-up (tabulation).",
    "System design interviews test breadth of knowledge. Structure your answer: requirements → high-level design → detailed components → bottlenecks → scaling. Practice with real systems like Twitter, Netflix, Uber.",
    "Testing front-end apps: unit tests for functions, integration tests for component interactions, E2E tests for critical user flows. The testing pyramid suggests more unit tests, fewer E2E tests."
];

const commentTexts = [
    "Great explanation! This really helped me understand the concept.",
    "I had the same struggle, thanks for sharing your insights!",
    "Would you recommend any specific resources to learn more about this?",
    "This is really well written. Bookmarked for future reference!",
    "I disagree with one point - I think the approach could be simplified.",
    "Thanks! I was just studying this topic yesterday.",
    "Can you elaborate on the second point? I'm a bit confused.",
    "Excellent tutorial! Would love to see a follow-up post.",
    "I've been using this approach and it works great in production.",
    "Very helpful! Saved me hours of debugging.",
    "This should be pinned as essential reading for beginners.",
    "The code examples really made the concepts click for me.",
    "Would this approach work for larger applications too?",
    "Nice summary! Very concise and to the point.",
    "I learned something new today. Thanks for posting!",
    "Could you compare this with alternative approaches?",
    "Brilliant write-up! Sharing with my study group.",
    "This confirmed what I suspected about the performance implications.",
    "Super clear explanation. Better than most tutorials online!",
    "How long did it take you to master this topic?"
];

// ── Helpers ────────────────────────────────────────────────────────
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[rand(0, arr.length - 1)];
const pickN = (arr, n) => {
    const shuffled = [...arr].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, n);
};

function randomDateInLast(days) {
    const d = new Date();
    d.setDate(d.getDate() - rand(0, days));
    d.setHours(rand(6, 22), rand(0, 59), rand(0, 59));
    return d.toISOString();
}

// ── Seed Functions ─────────────────────────────────────────────────

async function seedUsers() {
    console.log(`\n🧑 Creating ${NUM_USERS} users...`);
    const users = [];
    for (let i = 0; i < NUM_USERS; i++) {
        const name = firstNames[i] || `User${i}`;
        const email = `${name.toLowerCase()}${rand(1, 99)}@cpis.edu`;
        const user = { id: email, email, name, password: '$2b$10$dummyhashforseeding' };

        await client.send(new PutItemCommand({
            TableName: 'CPIS_Users',
            Item: {
                id: { S: email },
                email: { S: email },
                name: { S: name },
                password: { S: user.password },
                createdAt: { S: randomDateInLast(90) }
            }
        }));
        users.push(user);
        process.stdout.write(`\r  Created user ${i + 1}/${NUM_USERS}: ${name}`);
    }
    console.log('\n  ✅ Users created');
    return users;
}

async function seedChats(users) {
    console.log(`\n💬 Creating chats for ${users.length} users...`);
    let totalChats = 0;

    for (let ui = 0; ui < users.length; ui++) {
        const user = users[ui];
        const numChats = rand(CHATS_PER_USER.min, CHATS_PER_USER.max);

        for (let ci = 0; ci < numChats; ci++) {
            const topic = pick(topics);
            const numMsgs = rand(MSGS_PER_CHAT.min, MSGS_PER_CHAT.max);
            const messages = [];
            const chatDate = randomDateInLast(30);

            for (let mi = 0; mi < numMsgs; mi++) {
                messages.push({
                    role: mi % 2 === 0 ? 'user' : 'assistant',
                    content: mi % 2 === 0
                        ? `Can you explain ${topic}? ${rand(1, 100) > 50 ? 'I need help understanding the core concepts.' : 'How does this work in practice?'}`
                        : `Great question about ${topic}! Here's a detailed explanation with examples and best practices for real-world usage. The key concept is understanding how ${topic} works in different scenarios.`,
                    timestamp: chatDate
                });
            }

            const chatId = Date.now().toString() + rand(1000, 9999).toString();
            await client.send(new PutItemCommand({
                TableName: 'CPIS_Chats',
                Item: {
                    id: { S: chatId },
                    userId: { S: user.email },
                    title: { S: `${topic} Discussion` },
                    messages: { S: JSON.stringify(messages) },
                    timestamp: { S: chatDate },
                    isPinned: { BOOL: rand(1, 10) <= 2 },
                    isArchived: { BOOL: false }
                }
            }));
            totalChats++;

            // Small delay to avoid throttling
            if (totalChats % 20 === 0) {
                await new Promise(r => setTimeout(r, 100));
            }
        }
        process.stdout.write(`\r  User ${ui + 1}/${users.length} — total chats: ${totalChats}`);
    }
    console.log(`\n  ✅ ${totalChats} chats created`);
}

async function seedPeerPosts(users) {
    console.log(`\n📝 Creating ${PEER_POSTS_TOTAL} peer posts...`);
    const postIds = [];

    for (let i = 0; i < PEER_POSTS_TOTAL; i++) {
        const author = pick(users);
        const postId = Date.now().toString() + rand(1000, 9999).toString() + Math.random().toString(36).substring(2, 6);
        const tags = pickN(topics.map(t => t.split(' ')[0]), rand(1, 4));

        await client.send(new PutItemCommand({
            TableName: 'CPIS_PeerPosts',
            Item: {
                id: { S: postId },
                userId: { S: author.email },
                userName: { S: author.name },
                title: { S: postTitles[i] || `Learning Insight #${i + 1}` },
                content: { S: pick(postContents) },
                tags: { S: JSON.stringify(tags) },
                ratings: { S: JSON.stringify([]) },
                comments: { S: JSON.stringify([]) },
                avgRating: { N: '0' },
                totalRatings: { N: '0' },
                createdAt: { S: randomDateInLast(60) }
            }
        }));

        postIds.push({ id: postId, authorEmail: author.email });
        process.stdout.write(`\r  Created post ${i + 1}/${PEER_POSTS_TOTAL}`);

        if (i % 10 === 0) await new Promise(r => setTimeout(r, 50));
    }
    console.log('\n  ✅ Peer posts created');
    return postIds;
}

async function seedRatingsAndComments(users, postIds) {
    console.log(`\n⭐ Adding ratings and comments to ${postIds.length} posts...`);

    for (let pi = 0; pi < postIds.length; pi++) {
        const post = postIds[pi];
        const numRatings = rand(RATINGS_PER_POST.min, RATINGS_PER_POST.max);
        const numComments = rand(COMMENTS_PER_POST.min, COMMENTS_PER_POST.max);

        // Generate ratings
        const ratings = [];
        const raters = pickN(users, numRatings);
        for (const rater of raters) {
            if (rater.email === post.authorEmail) continue; // Don't self-rate
            ratings.push({
                userId: rater.email,
                rating: rand(3, 5), // Slight positive bias (realistic)
                timestamp: randomDateInLast(30)
            });
        }

        // Generate comments
        const comments = [];
        const commenters = pickN(users, numComments);
        for (const commenter of commenters) {
            comments.push({
                id: Date.now().toString() + rand(100, 999).toString(),
                userId: commenter.email,
                userName: commenter.name,
                text: pick(commentTexts),
                timestamp: randomDateInLast(30)
            });
        }

        const avgRating = ratings.length > 0
            ? Math.round((ratings.reduce((s, r) => s + r.rating, 0) / ratings.length) * 10) / 10
            : 0;

        // Update the post with ratings and comments
        const { UpdateItemCommand } = require('@aws-sdk/client-dynamodb');
        await client.send(new UpdateItemCommand({
            TableName: 'CPIS_PeerPosts',
            Key: { id: { S: post.id } },
            UpdateExpression: 'SET ratings = :r, comments = :c, avgRating = :a, totalRatings = :t',
            ExpressionAttributeValues: {
                ':r': { S: JSON.stringify(ratings) },
                ':c': { S: JSON.stringify(comments) },
                ':a': { N: String(avgRating) },
                ':t': { N: String(ratings.length) }
            }
        }));

        process.stdout.write(`\r  Post ${pi + 1}/${postIds.length} — ${ratings.length} ratings, ${comments.length} comments`);

        if (pi % 10 === 0) await new Promise(r => setTimeout(r, 50));
    }
    console.log('\n  ✅ Ratings and comments added');
}

// ── Main ───────────────────────────────────────────────────────────
async function main() {
    console.log('╔════════════════════════════════════════════════════╗');
    console.log('║   CPIS Synthetic Data Generator — Peer Insights   ║');
    console.log('╚════════════════════════════════════════════════════╝');
    console.log(`\nTarget: ${NUM_USERS} users, ~${Math.round((CHATS_PER_USER.min + CHATS_PER_USER.max) / 2 * NUM_USERS)} chats, ${PEER_POSTS_TOTAL} posts\n`);

    const startTime = Date.now();

    try {
        const users = await seedUsers();
        await seedChats(users);
        const postIds = await seedPeerPosts(users);
        await seedRatingsAndComments(users, postIds);

        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`\n╔════════════════════════════════════════════════════╗`);
        console.log(`║  ✅ ALL DATA SEEDED SUCCESSFULLY in ${elapsed}s`);
        console.log(`║  • ${NUM_USERS} users`);
        console.log(`║  • ~${Math.round((CHATS_PER_USER.min + CHATS_PER_USER.max) / 2 * NUM_USERS)} chats with messages`);
        console.log(`║  • ${PEER_POSTS_TOTAL} peer posts with ratings & comments`);
        console.log(`╚════════════════════════════════════════════════════╝`);
    } catch (error) {
        console.error('\n❌ Seeding failed:', error);
        process.exit(1);
    }
}

main();
