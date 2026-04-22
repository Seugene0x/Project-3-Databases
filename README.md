# Key-Value In-Memory Database (Project 3)

Start here
Restore the database (instructions below)

1. Open the UML diagram to understand the collections structure
2. Then, open `NodeScript.js` to run the Redis implementation

**What the script does ->** (sessions, recently viewed, trending, progress, bookmarks)

- **Functionality 1:** Creates a session hash for a logged-in user pulled from MongoDB, sets a 1 hour expiration, retrieves it, then deletes it on logout
- **Functionality 2:** Tracks recently viewed topics for a user using a list, new topics are pushed to the front and trimmed to the last 10
- **Functionality 3:** Increments view counts for topics using a sorted set and retrieves the top trending topics ranked by score
- **Functionality 4:** Stores and updates a student's study progress per topic using a hash
- **Functionality 5:** Lets users bookmark and remove resources using a set, no duplicates allowed

---

## Project Structure

```
project-3/
├── NodeScript.js        # Redis implementation script (5 functionalities)
├── package.json         # Project dependencies
├── account_data.json    # Account mock data (Mockaroo generated)
├── resource_data.json   # Resource mock data (Mockaroo generated)
└── topic_data.json      # Topic mock data (Mockaroo generated)
```

---

## Collections (3 main collections)

**Account** → root collection. Stores Students, Professors, and Researchers using a `role` field to determine which fields are present per document

**Resource** → stores Videos, Practice sets, and Text resources using a `type` field. Videos and Practices have embedded subdocuments

**Topic** → independent reference collection. Resources point to Topics using `topic_ID`

---

## Collections Structure

### Account
| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `first_name` | String | |
| `last_name` | String | |
| `email` | String | Unique |
| `password` | String | Always hashed |
| `role` | String | `"Student"` \| `"Professor"` \| `"Researcher"` |
| `study` | String | Student / Researcher only |
| `enrollment_date` | Date | Student only |
| `teaching` | String | Professor only |
| `college` | String | Professor only |
| `country` | String | Researcher only |
| `studied_topics` | Array | FK → Topic |
| `completed_practices` | Array | FK → Resource |
| `watched_videos` | Array | FK → Resource |
| `reviewed_resources` | Array | FK → Resource |
| `inputted_resources` | Array | FK → Resource (Professor / Researcher) |

### Resource
| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `title` | String | |
| `type` | String | `"Video"` \| `"Text"` \| `"Practice"` |
| `topic_ID` | ObjectId | FK → Topic |
| `account_ID` | ObjectId | FK → Account (creator) |
| `video` | Object | Embedded — present only when `type = "Video"` |
| `practice` | Object | Embedded — present only when `type = "Practice"` |

### Topic
| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `name` | String | |
| `level` | String | `"Beginner"` \| `"Intermediate"` \| `"Expert"` |
| `subject` | String | `"Math"` \| `"Biology"` \| `"Physics"` |

---

## Redis Functionalities

### 1. Current Logged-in Users — Hash
- **Key:** `session:userId`
- **Value:** Hash of `name`, `role`, `login_time`
- **Example:** `session:69e81ade248f7c95c9032b7c → { name: "Malchy Gobell", role: "Student", login_time: "2026-04-22T02:00:57Z" }`

### 2. Recently Viewed Topics — List
- **Key:** `recent:userId`
- **Value:** Ordered list of topic names, trimmed to last 10
- **Example:** `recent:acc_001 → ["probability", "linear algebra", "calculus"]`

### 3. Trending Topics — Sorted Set
- **Key:** `trending_topics`
- **Value:** Topic names scored by view count
- **Example:** `("calculus", 1523), ("genetics", 980)`

### 4. User Study Progress — Hash
- **Key:** `progress:userId`
- **Value:** Hash of topic → completion percentage
- **Example:** `progress:acc_001 → { calculus: "75", biology: "50" }`

### 5. Saved / Bookmarked Resources — Set
- **Key:** `bookmarks:userId`
- **Value:** Set of resource IDs, no duplicates
- **Example:** `bookmarks:acc_001 → { "res_002" }`

---

## Redis Commands

### Initialization
```
FLUSHALL
```

### 1. Current Logged-in Users (Hash)
```
# User logs in
HSET session:1 name "Malchy Gobell" role "Student" login_time "2026-04-22T02:00:57Z"

# Set session expiration (1 hour)
EXPIRE session:1 3600

# Get session data
HGETALL session:1

# User logs out
DEL session:1
```

### 2. Recently Viewed Topics (List)
```
# User views a topic (add to front)
LPUSH recent:1 "calculus"

# Keep only the last 10 viewed topics
LTRIM recent:1 0 9

# Get all recently viewed topics
LRANGE recent:1 0 -1

# Delete recently viewed list
DEL recent:1
```

### 3. Trending Topics (Sorted Set)
```
# Initialize a topic with 0 views
ZADD trending_topics 0 "calculus"

# User views a topic (increment score)
ZINCRBY trending_topics 1 "calculus"

# Get top 10 trending topics (highest first)
ZREVRANGE trending_topics 0 9 WITHSCORES

# Get all trending topics
ZREVRANGE trending_topics 0 -1 WITHSCORES

# Remove a topic
ZREM trending_topics "calculus"
```

### 4. User Study Progress (Hash)
```
# Set or update progress for a topic
HSET progress:1 "calculus" 75

# Get all progress for a user
HGETALL progress:1

# Get progress for a specific topic
HGET progress:1 "calculus"

# Delete progress for a specific topic
HDEL progress:1 "calculus"

# Delete all progress for a user
DEL progress:1
```

### 5. Bookmarked Resources (Set)
```
# Add a bookmark
SADD bookmarks:1 "res_001"

# Remove a bookmark
SREM bookmarks:1 "res_001"

# Get all bookmarks
SMEMBERS bookmarks:1

# Check if a resource is bookmarked
SISMEMBER bookmarks:1 "res_001"

# Delete all bookmarks
DEL bookmarks:1
```

---

## How to Run

### Prerequisites
- Node.js v18+
- MongoDB running on `127.0.0.1:27017`
- Redis running on `127.0.0.1:6379`

### Start Redis via Docker
```bash
docker run -d --name redis -p 6379:6379 redis:latest
```

### Import MongoDB Data
```bash
mongoimport --host 127.0.0.1 --port 27017 --db examguides --collection account --file account_data.json --jsonArray
mongoimport --host 127.0.0.1 --port 27017 --db examguides --collection resource --file resource_data.json --jsonArray
mongoimport --host 127.0.0.1 --port 27017 --db examguides --collection topic --file topic_data.json --jsonArray
```

### Run the Script
```bash
npm install
node NodeScript.js
```

---

## Tech Stack

- **Node.js** — runtime
- **MongoDB** — primary database
- **Redis** — in-memory key-value store
- **Docker** — Redis container
## AI Disclosure

- I used Claude Sonnet 4.6 in Adaptive

- I asked the chatbot to write my README for the project. This was my prompt.
- "write me a detailed read me for github for this project using this rubric and everything I've created. (exclude step4) (pasted rubric) & (pasted my materials)
