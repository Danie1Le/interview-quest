// NeetCode problem data (spec section 8): the NeetCode 250 of neetcode.io, and the three lists.
// NEETCODE_RAW is the NeetCode 150, ported unchanged from app/data.js; NEETCODE_250_RAW adds the other 100.
// Line format: category|name|E/M/H|neetcode slug
// BLIND75 lists the slugs that are also in the Blind 75 list.

export type Difficulty = "E" | "M" | "H";
export type PhaseId = "p1" | "p2";
/** A NeetCode list (GLOSSARY: Phase). */
export type ListId = "nc75" | "nc150" | "nc250";

export interface Problem {
  /** Position in the source list (NEETCODE_RAW, then NEETCODE_250_RAW). */
  index: number;
  category: string;
  name: string;
  difficulty: Difficulty;
  slug: string;
  /** Also in the Blind 75 list. */
  blind: boolean;
  /** Also in the NeetCode 150. */
  in150: boolean;
  url: string;
}

export interface NeetCodeList {
  id: ListId;
  name: string;
  problems: readonly Problem[];
}

export interface Phase {
  id: PhaseId;
  name: string;
  short: string;
  problems: readonly Problem[];
}

export const DIFFICULTY_NAME: Record<Difficulty, string> = { E: "Easy", M: "Medium", H: "Hard" };
/** Daily budget points (spec 6.4). */
export const POINTS: Record<Difficulty, number> = { E: 1, M: 2, H: 3 };

export const CATEGORY_ORDER: readonly string[] = [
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

// The 100 more problems of the NeetCode 250 (neetcode.io), not in the 150.
const NEETCODE_250_RAW = `
Arrays & Hashing|Concatenation of Array|E|concatenation-of-array
Arrays & Hashing|Longest Common Prefix|E|longest-common-prefix
Arrays & Hashing|Remove Element|E|remove-element
Arrays & Hashing|Majority Element|E|majority-element
Arrays & Hashing|Design HashSet|E|design-hashset
Arrays & Hashing|Design HashMap|E|design-hashmap
Arrays & Hashing|Sort an Array|M|sort-an-array
Arrays & Hashing|Sort Colors|M|sort-colors
Arrays & Hashing|Range Sum Query 2D Immutable|M|range-sum-query-2d-immutable
Arrays & Hashing|Best Time to Buy And Sell Stock II|M|best-time-to-buy-and-sell-stock-ii
Arrays & Hashing|Majority Element II|M|majority-element-ii
Arrays & Hashing|Subarray Sum Equals K|M|subarray-sum-equals-k
Arrays & Hashing|First Missing Positive|H|first-missing-positive
Two Pointers|Reverse String|E|reverse-string
Two Pointers|Valid Palindrome II|E|valid-palindrome-ii
Two Pointers|Merge Strings Alternately|E|merge-strings-alternately
Two Pointers|Merge Sorted Array|E|merge-sorted-array
Two Pointers|Remove Duplicates From Sorted Array|E|remove-duplicates-from-sorted-array
Two Pointers|4Sum|M|4sum
Two Pointers|Rotate Array|M|rotate-array
Two Pointers|Boats to Save People|M|boats-to-save-people
Sliding Window|Contains Duplicate II|E|contains-duplicate-ii
Sliding Window|Minimum Size Subarray Sum|M|minimum-size-subarray-sum
Sliding Window|Find K Closest Elements|M|find-k-closest-elements
Stack|Baseball Game|E|baseball-game
Stack|Implement Stack Using Queues|E|implement-stack-using-queues
Stack|Implement Queue Using Stacks|E|implement-queue-using-stacks
Stack|Asteroid Collision|M|asteroid-collision
Stack|Online Stock Span|M|online-stock-span
Stack|Simplify Path|M|simplify-path
Stack|Decode String|M|decode-string
Stack|Maximum Frequency Stack|H|maximum-frequency-stack
Binary Search|Search Insert Position|E|search-insert-position
Binary Search|Guess Number Higher or Lower|E|guess-number-higher-or-lower
Binary Search|Sqrt(x)|E|sqrtx
Binary Search|Capacity To Ship Packages Within D Days|M|capacity-to-ship-packages-within-d-days
Binary Search|Search In Rotated Sorted Array II|M|search-in-rotated-sorted-array-ii
Binary Search|Split Array Largest Sum|H|split-array-largest-sum
Binary Search|Find In Mountain Array|H|find-in-mountain-array
Linked List|Reverse Linked List II|M|reverse-linked-list-ii
Linked List|Design Circular Queue|M|design-circular-queue
Linked List|LFU Cache|H|lfu-cache
Trees|Binary Tree Inorder Traversal|E|binary-tree-inorder-traversal
Trees|Binary Tree Preorder Traversal|E|binary-tree-preorder-traversal
Trees|Binary Tree Postorder Traversal|E|binary-tree-postorder-traversal
Trees|Insert Into a Binary Search Tree|M|insert-into-a-binary-search-tree
Trees|Delete Node In a BST|M|delete-node-in-a-bst
Trees|Construct Quad Tree|M|construct-quad-tree
Trees|House Robber III|M|house-robber-iii
Trees|Delete Leaves With a Given Value|M|delete-leaves-with-a-given-value
Heap / Priority Queue|Single Threaded CPU|M|single-threaded-cpu
Heap / Priority Queue|Reorganize String|M|reorganize-string
Heap / Priority Queue|Longest Happy String|M|longest-happy-string
Heap / Priority Queue|Car Pooling|M|car-pooling
Heap / Priority Queue|IPO|H|ipo
Backtracking|Sum of All Subset XOR Totals|E|sum-of-all-subset-xor-totals
Backtracking|Combinations|M|combinations
Backtracking|Permutations II|M|permutations-ii
Backtracking|Matchsticks to Square|M|matchsticks-to-square
Backtracking|Partition to K Equal Sum Subsets|M|partition-to-k-equal-sum-subsets
Backtracking|N Queens II|H|n-queens-ii
Backtracking|Word Break II|H|word-break-ii
Tries|Extra Characters In a String|M|extra-characters-in-a-string
Graphs|Island Perimeter|E|island-perimeter
Graphs|Verifying An Alien Dictionary|E|verifying-an-alien-dictionary
Graphs|Find the Town Judge|E|find-the-town-judge
Graphs|Open The Lock|M|open-the-lock
Graphs|Course Schedule IV|M|course-schedule-iv
Graphs|Accounts Merge|M|accounts-merge
Graphs|Evaluate Division|M|evaluate-division
Graphs|Minimum Height Trees|M|minimum-height-trees
Advanced Graphs|Path With Minimum Effort|M|path-with-minimum-effort
Advanced Graphs|Find Critical and Pseudo Critical Edges In Minimum Spanning Tree|H|find-critical-and-pseudo-critical-edges-in-minimum-spanning-tree
Advanced Graphs|Build a Matrix With Conditions|H|build-a-matrix-with-conditions
Advanced Graphs|Greatest Common Divisor Traversal|H|greatest-common-divisor-traversal
1-D Dynamic Programming|N-th Tribonacci Number|E|n-th-tribonacci-number
1-D Dynamic Programming|Combination Sum IV|M|combination-sum-iv
1-D Dynamic Programming|Perfect Squares|M|perfect-squares
1-D Dynamic Programming|Integer Break|M|integer-break
1-D Dynamic Programming|Stone Game III|H|stone-game-iii
2-D Dynamic Programming|Unique Paths II|M|unique-paths-ii
2-D Dynamic Programming|Minimum Path Sum|M|minimum-path-sum
2-D Dynamic Programming|Last Stone Weight II|M|last-stone-weight-ii
2-D Dynamic Programming|Stone Game|M|stone-game
2-D Dynamic Programming|Stone Game II|M|stone-game-ii
Greedy|Lemonade Change|E|lemonade-change
Greedy|Maximum Sum Circular Subarray|M|maximum-sum-circular-subarray
Greedy|Longest Turbulent Subarray|M|longest-turbulent-subarray
Greedy|Jump Game VII|M|jump-game-vii
Greedy|Dota2 Senate|M|dota2-senate
Greedy|Candy|H|candy
Intervals|Meeting Rooms III|H|meeting-rooms-iii
Bit Manipulation|Add Binary|E|add-binary
Bit Manipulation|Bitwise AND of Numbers Range|M|bitwise-and-of-numbers-range
Bit Manipulation|Minimum Array End|M|minimum-array-end
Math & Geometry|Excel Sheet Column Title|E|excel-sheet-column-title
Math & Geometry|Greatest Common Divisor of Strings|E|greatest-common-divisor-of-strings
Math & Geometry|Transpose Matrix|E|transpose-matrix
Math & Geometry|Roman to Integer|E|roman-to-integer
Math & Geometry|Insert Greatest Common Divisors In Linked List|M|insert-greatest-common-divisors-in-linked-list
`;

export const BLIND75: ReadonlySet<string> = new Set(`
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

export function problemUrl(slug: string): string {
  return "https://neetcode.io/problems/" + slug + "/question";
}

/** All 250 problems, sorted by category order, keeping source order inside a category. */
export const PROBLEMS: readonly Problem[] = [NEETCODE_RAW, NEETCODE_250_RAW]
  .flatMap((raw, block) => raw.trim().split("\n").map((line) => [line, block === 0] as const))
  .map(([line, in150], index): Problem => {
    const [category, name, d, slug] = line.split("|");
    return {
      index,
      category,
      name,
      difficulty: d as Difficulty,
      slug,
      blind: BLIND75.has(slug),
      in150,
      url: problemUrl(slug),
    };
  })
  .sort(
    (a, b) =>
      CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.index - b.index,
  );

/** Every known slug. A Set, so keys like "constructor" never match by accident. */
export const SLUGS: ReadonlySet<string> = new Set(PROBLEMS.map((p) => p.slug));

export const PROBLEM_BY_SLUG: ReadonlyMap<string, Problem> = new Map(PROBLEMS.map((p) => [p.slug, p]));

/** The NeetCode lists, smallest first. One solve counts in every list that holds the problem. */
export const LISTS: readonly NeetCodeList[] = [
  { id: "nc75", name: "NeetCode 75", problems: PROBLEMS.filter((p) => p.blind) },
  { id: "nc150", name: "NeetCode 150", problems: PROBLEMS.filter((p) => p.in150) },
  { id: "nc250", name: "NeetCode 250", problems: PROBLEMS },
];

/** The list a new learner (and a save from before the lists) starts on. */
export const DEFAULT_LIST: ListId = "nc250";

export const listById = (id: ListId): NeetCodeList => LISTS.find((l) => l.id === id)!;

// Phase 1: Blind 75 without Hards. Phase 2: all 150.
export const PHASES: readonly [Phase, Phase] = [
  {
    id: "p1",
    name: "Phase 1 · Blind 75 (no Hards)",
    short: "Blind 75",
    problems: PROBLEMS.filter((p) => p.blind && p.difficulty !== "H"),
  },
  { id: "p2", name: "Phase 2 · NeetCode 150 from scratch", short: "NeetCode 150", problems: listById("nc150").problems },
];
