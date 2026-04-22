import { MongoClient, ObjectId } from "mongodb";
import { createClient } from "redis";

// Connecting to database clients
const mongoClient = new MongoClient("mongodb://127.0.0.1:27017");
const redisClient = createClient({ url: "redis://127.0.0.1:6379" });

redisClient.on("error", (err) => console.error("Redis Error:", err));

async function connect() {
  await mongoClient.connect();
  await redisClient.connect();
  console.log("Connected to MongoDB + Redis\n");
}

const db = () => mongoClient.db("examguides");
const accounts = () => db().collection("account");
const topics = () => db().collection("topic");
const resources = () => db().collection("resource");

// Functionality 1: Current Logged-in Users
async function login(userId) {
  const user = await accounts().findOne({ _id: new ObjectId(userId) });
  if (!user) return console.log(`User ${userId} not found`);

  await redisClient.hSet(`session:${userId}`, {
    name: `${user.first_name} ${user.last_name}`,
    role: user.role,
    login_time: new Date().toISOString(),
  });

  await redisClient.expire(`session:${userId}`, 3600); // expires in 1 hour
  console.log(`[Login] Session created for ${userId}`);
}

async function getSession(userId) {
  const session = await redisClient.hGetAll(`session:${userId}`);
  console.log(`[Session] ${userId}:`, session);
  return session;
}

async function logout(userId) {
  await redisClient.del(`session:${userId}`);
  console.log(`[Logout] Session deleted for ${userId}`);
}

// Functionality 2: Recently Viewed Topics (List)
async function viewTopic(userId, topicName) {
  await redisClient.lPush(`recent:${userId}`, topicName); // add to front
  await redisClient.lTrim(`recent:${userId}`, 0, 9);      // keep last 10
  console.log(`[Recently Viewed] ${userId} viewed "${topicName}"`);
}

async function getRecentTopics(userId) {
  const recent = await redisClient.lRange(`recent:${userId}`, 0, -1);
  console.log(`[Recently Viewed] ${userId}:`, recent);
  return recent;
}

// Functionality 3: Trending Topics (Sorted Set)
async function incrementTopicView(topicName) {
  await redisClient.zIncrBy("trending_topics", 1, topicName);
  console.log(`[Trending] Incremented view for "${topicName}"`);
}

async function getTrendingTopics() {
  const trending = await redisClient.zRangeWithScores(
    "trending_topics", 0, 9, { REV: true }
  );
  console.log("[Trending] Top topics:", trending);
  return trending;
}

// Functionality 4: User Study Progress (Hash)
async function updateProgress(userId, topicName, percent) {
  await redisClient.hSet(`progress:${userId}`, topicName, percent.toString());
  console.log(`[Progress] ${userId} - ${topicName}: ${percent}%`);
}

async function getProgress(userId) {
  const progress = await redisClient.hGetAll(`progress:${userId}`);
  console.log(`[Progress] ${userId}:`, progress);
  return progress;
}

// Functionality 5: Bookmarked Resources  
async function addBookmark(userId, resourceId) {
  await redisClient.sAdd(`bookmarks:${userId}`, resourceId);
  console.log(`[Bookmark] ${userId} bookmarked "${resourceId}"`);
}

async function removeBookmark(userId, resourceId) {
  await redisClient.sRem(`bookmarks:${userId}`, resourceId);
  console.log(`[Bookmark] ${userId} removed "${resourceId}"`);
}

async function getBookmarks(userId) {
  const bookmarks = await redisClient.sMembers(`bookmarks:${userId}`);
  console.log(`[Bookmarks] ${userId}:`, bookmarks);
  return bookmarks;
}

// Demo commands to see if each functionality is working
async function run() {
  await connect();

  // clear previous demo data
  await redisClient.flushAll();
  console.log("Redis flushed\n");

  // functionality 1 - sessions
  const userId = "69e81ade248f7c95c9032b7c";
  await login(userId);
  await getSession(userId);
  await logout(userId);
  console.log();

  // functionality 2 - recently viewed
  await viewTopic("acc_001", "calculus");
  await viewTopic("acc_001", "linear algebra");
  await viewTopic("acc_001", "probability");
  await getRecentTopics("acc_001");
  console.log();

  // functionality 3 - trending
  await incrementTopicView("calculus");
  await incrementTopicView("calculus");
  await incrementTopicView("linear algebra");
  await getTrendingTopics();
  console.log();

  // functionality 4 - progress
  await updateProgress("acc_001", "calculus", 75);
  await updateProgress("acc_001", "biology", 50);
  await getProgress("acc_001");
  console.log();

  // functionality 5 - bookmarks
  await addBookmark("acc_001", "res_001");
  await addBookmark("acc_001", "res_002");
  await removeBookmark("acc_001", "res_001");
  await getBookmarks("acc_001");

  await mongoClient.close();
  await redisClient.quit();
}

run().catch(console.error);