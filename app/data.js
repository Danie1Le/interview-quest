// Single source of truth for the study plan. The app (index.html) and
// scripts/build-schedule.js both read this file.
//
// Problem list = NeetCode 150, pulled from neetcode.io on 2026-11-09.
// Line format: category|name|E/M/H|neetcode slug|solved on neetcode.io at snapshot (1/0)
// BLIND75 lists the slugs that are also in the Blind 75 list.

const PLAN = {
  start: "2026-11-09",   // Monday. System design week 1 day 1.
  target: "2026-12-14",  // interview-ready checkpoint
  // Phase 1: Blind 75, Easy + Medium only (no Hards).
  // Phase 2: NeetCode 150 from scratch, everything including Hards.
  // Daily NeetCode budget in points: Easy 1, Medium 2, Hard 3.
  // 4 = two mediums = about 60 minutes.
  budget: { weekday: 4, weekend: 3 },
};

const CATEGORY_ORDER = [
  "Arrays & Hashing", "Two Pointers", "Sliding Window", "Stack", "Binary Search",
  "Linked List", "Trees", "Tries", "Heap / Priority Queue", "Backtracking",
  "Graphs", "1-D Dynamic Programming", "Intervals", "Greedy", "Advanced Graphs",
  "2-D Dynamic Programming", "Bit Manipulation", "Math & Geometry",
];

const NEETCODE_RAW = `
Arrays & Hashing|Contains Duplicate|E|duplicate-integer
Arrays & Hashing|Valid Anagram|E|is-anagram
Arrays & Hashing|Two Sum|E|two-integer-sum
Arrays & Hashing|Group Anagrams|M|anagram-groups
Arrays & Hashing|Top K Frequent Elements|M|top-k-elements-in-list
Arrays & Hashing|Encode and Decode Strings|M|string-encode-and-decode
Arrays & Hashing|Product of Array Except Self|M|products-of-array-discluding-self
Arrays & Hashing|Valid Sudoku|M|valid-sudoku
Arrays & Hashing|Longest Consecutive Sequence|M|longest-consecutive-sequence
Two Pointers|Valid Palindrome|E|is-palindrome
Two Pointers|Two Sum II Input Array Is Sorted|M|two-integer-sum-ii
Two Pointers|3Sum|M|three-integer-sum
Two Pointers|Container With Most Water|M|max-water-container
Two Pointers|Trapping Rain Water|H|trapping-rain-water
Sliding Window|Best Time to Buy And Sell Stock|E|buy-and-sell-crypto
Sliding Window|Longest Substring Without Repeating Characters|M|longest-substring-without-duplicates
Sliding Window|Longest Repeating Character Replacement|M|longest-repeating-substring-with-replacement
Sliding Window|Permutation In String|M|permutation-string
Sliding Window|Minimum Window Substring|H|minimum-window-with-characters
Sliding Window|Sliding Window Maximum|H|sliding-window-maximum
Stack|Valid Parentheses|E|validate-parentheses
Stack|Min Stack|M|minimum-stack
Stack|Evaluate Reverse Polish Notation|M|evaluate-reverse-polish-notation
Stack|Daily Temperatures|M|daily-temperatures
Stack|Car Fleet|M|car-fleet
Stack|Largest Rectangle In Histogram|H|largest-rectangle-in-histogram
Binary Search|Binary Search|E|binary-search
Binary Search|Search a 2D Matrix|M|search-2d-matrix
Binary Search|Koko Eating Bananas|M|eating-bananas
Binary Search|Find Minimum In Rotated Sorted Array|M|find-minimum-in-rotated-sorted-array
Binary Search|Search In Rotated Sorted Array|M|find-target-in-rotated-sorted-array
Binary Search|Time Based Key Value Store|M|time-based-key-value-store
Binary Search|Median of Two Sorted Arrays|H|median-of-two-sorted-arrays
Linked List|Reverse Linked List|E|reverse-a-linked-list
Linked List|Merge Two Sorted Lists|E|merge-two-sorted-linked-lists
Linked List|Linked List Cycle|E|linked-list-cycle-detection
Linked List|Reorder List|M|reorder-linked-list
Linked List|Remove Nth Node From End of List|M|remove-node-from-end-of-linked-list
Linked List|Copy List With Random Pointer|M|copy-linked-list-with-random-pointer
Linked List|Add Two Numbers|M|add-two-numbers
Linked List|Find The Duplicate Number|M|find-duplicate-integer
Linked List|LRU Cache|M|lru-cache
Linked List|Merge K Sorted Lists|H|merge-k-sorted-linked-lists
Linked List|Reverse Nodes In K Group|H|reverse-nodes-in-k-group
Trees|Invert Binary Tree|E|invert-a-binary-tree
Trees|Maximum Depth of Binary Tree|E|depth-of-binary-tree
Trees|Diameter of Binary Tree|E|binary-tree-diameter
Trees|Balanced Binary Tree|E|balanced-binary-tree
Trees|Same Tree|E|same-binary-tree
Trees|Subtree of Another Tree|E|subtree-of-a-binary-tree
Trees|Lowest Common Ancestor of a Binary Search Tree|M|lowest-common-ancestor-in-binary-search-tree
Trees|Binary Tree Level Order Traversal|M|level-order-traversal-of-binary-tree
Trees|Binary Tree Right Side View|M|binary-tree-right-side-view
Trees|Count Good Nodes In Binary Tree|M|count-good-nodes-in-binary-tree
Trees|Validate Binary Search Tree|M|valid-binary-search-tree
Trees|Kth Smallest Element In a BST|M|kth-smallest-integer-in-bst
Trees|Construct Binary Tree From Preorder And Inorder Traversal|M|binary-tree-from-preorder-and-inorder-traversal
Trees|Binary Tree Maximum Path Sum|H|binary-tree-maximum-path-sum
Trees|Serialize And Deserialize Binary Tree|H|serialize-and-deserialize-binary-tree
Tries|Implement Trie Prefix Tree|M|implement-prefix-tree
Tries|Design Add And Search Words Data Structure|M|design-word-search-data-structure
Tries|Word Search II|H|search-for-word-ii
Heap / Priority Queue|Kth Largest Element In a Stream|E|kth-largest-integer-in-a-stream
Heap / Priority Queue|Last Stone Weight|E|last-stone-weight
Heap / Priority Queue|K Closest Points to Origin|M|k-closest-points-to-origin
Heap / Priority Queue|Kth Largest Element In An Array|M|kth-largest-element-in-an-array
Heap / Priority Queue|Task Scheduler|M|task-scheduling
Heap / Priority Queue|Design Twitter|M|design-twitter-feed
Heap / Priority Queue|Find Median From Data Stream|H|find-median-in-a-data-stream
Backtracking|Subsets|M|subsets
Backtracking|Combination Sum|M|combination-target-sum
Backtracking|Combination Sum II|M|combination-target-sum-ii
Backtracking|Permutations|M|permutations
Backtracking|Subsets II|M|subsets-ii
Backtracking|Generate Parentheses|M|generate-parentheses
Backtracking|Word Search|M|search-for-word
Backtracking|Palindrome Partitioning|M|palindrome-partitioning
Backtracking|Letter Combinations of a Phone Number|M|combinations-of-a-phone-number
Backtracking|N Queens|H|n-queens
Graphs|Number of Islands|M|count-number-of-islands
Graphs|Max Area of Island|M|max-area-of-island
Graphs|Clone Graph|M|clone-graph
Graphs|Walls And Gates|M|islands-and-treasure
Graphs|Rotting Oranges|M|rotting-fruit
Graphs|Pacific Atlantic Water Flow|M|pacific-atlantic-water-flow
Graphs|Surrounded Regions|M|surrounded-regions
Graphs|Course Schedule|M|course-schedule
Graphs|Course Schedule II|M|course-schedule-ii
Graphs|Graph Valid Tree|M|valid-tree
Graphs|Number of Connected Components In An Undirected Graph|M|count-connected-components
Graphs|Redundant Connection|M|redundant-connection
Graphs|Word Ladder|H|word-ladder
Advanced Graphs|Network Delay Time|M|network-delay-time
Advanced Graphs|Reconstruct Itinerary|H|reconstruct-flight-path
Advanced Graphs|Min Cost to Connect All Points|M|min-cost-to-connect-points
Advanced Graphs|Swim In Rising Water|H|swim-in-rising-water
Advanced Graphs|Alien Dictionary|H|foreign-dictionary
Advanced Graphs|Cheapest Flights Within K Stops|M|cheapest-flight-path
1-D Dynamic Programming|Climbing Stairs|E|climbing-stairs
1-D Dynamic Programming|Min Cost Climbing Stairs|E|min-cost-climbing-stairs
1-D Dynamic Programming|House Robber|M|house-robber
1-D Dynamic Programming|House Robber II|M|house-robber-ii
1-D Dynamic Programming|Longest Palindromic Substring|M|longest-palindromic-substring
1-D Dynamic Programming|Palindromic Substrings|M|palindromic-substrings
1-D Dynamic Programming|Decode Ways|M|decode-ways
1-D Dynamic Programming|Coin Change|M|coin-change
1-D Dynamic Programming|Maximum Product Subarray|M|maximum-product-subarray
1-D Dynamic Programming|Word Break|M|word-break
1-D Dynamic Programming|Longest Increasing Subsequence|M|longest-increasing-subsequence
1-D Dynamic Programming|Partition Equal Subset Sum|M|partition-equal-subset-sum
2-D Dynamic Programming|Unique Paths|M|count-paths
2-D Dynamic Programming|Longest Common Subsequence|M|longest-common-subsequence
2-D Dynamic Programming|Best Time to Buy And Sell Stock With Cooldown|M|buy-and-sell-crypto-with-cooldown
2-D Dynamic Programming|Coin Change II|M|coin-change-ii
2-D Dynamic Programming|Target Sum|M|target-sum
2-D Dynamic Programming|Interleaving String|M|interleaving-string
2-D Dynamic Programming|Longest Increasing Path In a Matrix|H|longest-increasing-path-in-matrix
2-D Dynamic Programming|Distinct Subsequences|H|count-subsequences
2-D Dynamic Programming|Edit Distance|M|edit-distance
2-D Dynamic Programming|Burst Balloons|H|burst-balloons
2-D Dynamic Programming|Regular Expression Matching|H|regular-expression-matching
Greedy|Maximum Subarray|M|maximum-subarray
Greedy|Jump Game|M|jump-game
Greedy|Jump Game II|M|jump-game-ii
Greedy|Gas Station|M|gas-station
Greedy|Hand of Straights|M|hand-of-straights
Greedy|Merge Triplets to Form Target Triplet|M|merge-triplets-to-form-target
Greedy|Partition Labels|M|partition-labels
Greedy|Valid Parenthesis String|M|valid-parenthesis-string
Intervals|Insert Interval|M|insert-new-interval
Intervals|Merge Intervals|M|merge-intervals
Intervals|Non Overlapping Intervals|M|non-overlapping-intervals
Intervals|Meeting Rooms|E|meeting-schedule
Intervals|Meeting Rooms II|M|meeting-schedule-ii
Intervals|Minimum Interval to Include Each Query|H|minimum-interval-including-query
Bit Manipulation|Single Number|E|single-number
Bit Manipulation|Number of 1 Bits|E|number-of-one-bits
Bit Manipulation|Counting Bits|E|counting-bits
Bit Manipulation|Reverse Bits|E|reverse-bits
Bit Manipulation|Missing Number|E|missing-number
Bit Manipulation|Sum of Two Integers|M|sum-of-two-integers
Bit Manipulation|Reverse Integer|M|reverse-integer
Math & Geometry|Rotate Image|M|rotate-matrix
Math & Geometry|Spiral Matrix|M|spiral-matrix
Math & Geometry|Set Matrix Zeroes|M|set-zeroes-in-matrix
Math & Geometry|Happy Number|E|non-cyclical-number
Math & Geometry|Plus One|E|plus-one
Math & Geometry|Pow(x, n)|M|pow-x-n
Math & Geometry|Multiply Strings|M|multiply-strings
Math & Geometry|Detect Squares|M|count-squares
`;

const BLIND75 = new Set(`
duplicate-integer is-anagram two-integer-sum anagram-groups top-k-elements-in-list
string-encode-and-decode products-of-array-discluding-self longest-consecutive-sequence
is-palindrome three-integer-sum max-water-container
buy-and-sell-crypto longest-substring-without-duplicates longest-repeating-substring-with-replacement minimum-window-with-characters
find-minimum-in-rotated-sorted-array find-target-in-rotated-sorted-array
reverse-a-linked-list merge-two-sorted-linked-lists linked-list-cycle-detection reorder-linked-list
remove-node-from-end-of-linked-list merge-k-sorted-linked-lists
validate-parentheses
invert-a-binary-tree depth-of-binary-tree same-binary-tree subtree-of-a-binary-tree
lowest-common-ancestor-in-binary-search-tree level-order-traversal-of-binary-tree valid-binary-search-tree
kth-smallest-integer-in-bst binary-tree-from-preorder-and-inorder-traversal binary-tree-maximum-path-sum
serialize-and-deserialize-binary-tree
implement-prefix-tree design-word-search-data-structure search-for-word-ii
combination-target-sum search-for-word
find-median-in-a-data-stream
count-number-of-islands clone-graph pacific-atlantic-water-flow course-schedule valid-tree count-connected-components
foreign-dictionary
climbing-stairs house-robber house-robber-ii longest-palindromic-substring palindromic-substrings decode-ways
coin-change maximum-product-subarray word-break longest-increasing-subsequence
count-paths longest-common-subsequence
maximum-subarray jump-game
insert-new-interval merge-intervals non-overlapping-intervals meeting-schedule meeting-schedule-ii
number-of-one-bits counting-bits reverse-bits missing-number sum-of-two-integers
rotate-matrix spiral-matrix set-zeroes-in-matrix
`.trim().split(/\s+/));

const PROBLEMS = NEETCODE_RAW.trim().split("\n").map((line, i) => {
  const [cat, name, d, slug, solved] = line.split("|");
  return { i, cat, name, d, slug, blind: BLIND75.has(slug), solvedBefore: solved === "1",
           url: "https://neetcode.io/problems/" + slug + "/question" };
});
// Sort by roadmap category order, keeping NeetCode's order inside a category.
PROBLEMS.sort((a, b) => CATEGORY_ORDER.indexOf(a.cat) - CATEGORY_ORDER.indexOf(b.cat) || a.i - b.i);

// Phase 1 list: Blind 75 without Hards. Phase 2 list: all 150.
const PHASES = [
  { id: "p1", name: "Phase 1 · Blind 75 (no Hards)", short: "Blind 75",
    problems: PROBLEMS.filter((p) => p.blind && p.d !== "H") },
  { id: "p2", name: "Phase 2 · NeetCode 150 from scratch", short: "NeetCode 150",
    problems: PROBLEMS },
];

// System design: 5 weeks, one item per day (Mon..Sun).
// Weekdays ~30 min. Saturday is the big one (60-90 min). Sunday is light review.
// kind: read | design | ood | mock | review
const SDP = "https://github.com/donnemartin/system-design-primer";
const SOL = SDP + "/blob/master/solutions/system_design/";
const OOD = SDP + "/blob/master/solutions/object_oriented_design/";

const SD_WEEKS = [
  { id: "w1", title: "Week 1 · Foundations", items: [
    ["How to approach a system design interview (the 4 steps)", "read", SDP + "#how-to-approach-a-system-design-interview-question"],
    ["Harvard CS75 scalability lecture (first half)", "read", "https://www.youtube.com/watch?v=-W9F__D3oY4"],
    ["Finish the lecture + scalability article series", "read", SDP + "#step-2-review-the-scalability-article"],
    ["Performance vs scalability · Latency vs throughput", "read", SDP + "#performance-vs-scalability"],
    ["Availability vs consistency · CAP theorem", "read", SDP + "#availability-vs-consistency"],
    ["Consistency + availability patterns · powers of two · latency numbers", "read", SDP + "#consistency-patterns"],
    ["Review: Anki deck 15 min + write a week-1 summary from memory", "review", SDP + "#anki-flashcards"],
  ]},
  { id: "w2", title: "Week 2 · The edge & networking", items: [
    ["Domain name system (DNS)", "read", SDP + "#domain-name-system"],
    ["Content delivery network (push vs pull)", "read", SDP + "#content-delivery-network"],
    ["Load balancer (L4 vs L7, active-active vs active-passive)", "read", SDP + "#load-balancer"],
    ["Reverse proxy · application layer · microservices", "read", SDP + "#reverse-proxy-web-server"],
    ["Communication: TCP, UDP, HTTP, RPC vs REST", "read", SDP + "#communication"],
    ["DESIGN: Pastebin / Bit.ly (45 min attempt, then compare)", "design", SOL + "pastebin/README.md"],
    ["Review: Anki + redraw Pastebin from memory", "review", SDP + "#anki-flashcards"],
  ]},
  { id: "w3", title: "Week 3 · Data", items: [
    ["RDBMS + replication (leader-follower, leader-leader)", "read", SDP + "#relational-database-management-system-rdbms"],
    ["Federation + sharding", "read", SDP + "#federation"],
    ["Denormalization + SQL tuning", "read", SDP + "#denormalization"],
    ["NoSQL: key-value, document, wide column, graph", "read", SDP + "#nosql"],
    ["SQL or NoSQL? Write your own decision checklist", "read", SDP + "#sql-or-nosql"],
    ["DESIGN: Key-value cache for a search engine", "design", SOL + "query_cache/README.md"],
    ["Review (Thanksgiving weekend, keep it light)", "review", SDP + "#anki-flashcards"],
  ]},
  { id: "w4", title: "Week 4 · Cache, async, security", items: [
    ["Cache: client, CDN, web server, database, application", "read", SDP + "#cache"],
    ["Cache updates: cache-aside, write-through, write-behind, refresh-ahead", "read", SDP + "#when-to-update-the-cache"],
    ["Asynchronism: message queues, task queues, back pressure", "read", SDP + "#asynchronism"],
    ["Security basics + one real world architecture", "read", SDP + "#security"],
    ["OOD: LRU cache", "ood", OOD + "lru_cache/lru_cache.ipynb"],
    ["DESIGN: Twitter timeline + search", "design", SOL + "twitter/README.md"],
    ["Read: scaling to millions of users on AWS", "review", SOL + "scaling_aws/README.md"],
  ]},
  { id: "w5", title: "Week 5 · Practice like it's real", items: [
    ["OOD: Parking lot", "ood", OOD + "parking_lot/parking_lot.ipynb"],
    ["DESIGN: Web crawler, part 1 (requirements + high level)", "design", SOL + "web_crawler/README.md"],
    ["DESIGN: Web crawler, part 2 (deep dive + scaling)", "design", SOL + "web_crawler/README.md"],
    ["DESIGN: Social network data structures", "design", SOL + "social_graph/README.md"],
    ["OOD: Call center or deck of cards", "ood", OOD + "call_center/call_center.ipynb"],
    ["MOCK: URL shortener from scratch, 45 min, out loud", "mock", SOL + "pastebin/README.md"],
    ["Read a target company's engineering blog + patch weak spots", "review", SDP + "#company-engineering-blogs"],
  ]},
  { id: "w6", title: "Bonus · after Dec 14", items: [
    ["DESIGN: Mint.com", "design", SOL + "mint/README.md"],
    ["DESIGN: Amazon sales rank by category", "design", SOL + "sales_rank/README.md"],
    ["OOD: Chat server", "ood", OOD + "online_chat/online_chat.ipynb"],
    ["Pick 2 from the additional interview questions", "design", SDP + "#additional-system-design-interview-questions"],
  ]},
];
SD_WEEKS.forEach((w) => w.items = w.items.map(([title, kind, url], j) => ({ id: w.id + "-" + j, title, kind, url })));

if (typeof module !== "undefined") module.exports = { PLAN, PROBLEMS, PHASES, SD_WEEKS, CATEGORY_ORDER };
